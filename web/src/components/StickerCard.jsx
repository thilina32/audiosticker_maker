"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getMediaProxyUrl } from "@/lib/media-generator";

// Cache captured first-frame PNG data URLs so animated WebP cards never re-decode
const STATIC_FRAME_CACHE = new Map();
const MAX_FRAME_CACHE = 80;

// Limit simultaneous detached image decodes to prevent scroll/load jank
const MAX_CONCURRENT_CAPTURES = 2;
let activeCaptures = 0;
const captureQueue = [];

function pumpCaptureQueue() {
  while (activeCaptures < MAX_CONCURRENT_CAPTURES && captureQueue.length > 0) {
    const job = captureQueue.shift();
    if (job.cancelled) continue;
    activeCaptures += 1;
    job.run(() => {
      activeCaptures = Math.max(0, activeCaptures - 1);
      pumpCaptureQueue();
    });
  }
}

function enqueueStaticFrameCapture(url, onSuccess, onError) {
  const cached = STATIC_FRAME_CACHE.get(url);
  if (cached) {
    onSuccess(cached);
    return () => {};
  }

  const job = {
    cancelled: false,
    run(done) {
      if (job.cancelled) {
        done();
        return;
      }

      const img = new Image();
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";

      let settled = false;
      const finish = (fn) => {
        if (settled) return;
        settled = true;
        img.onload = null;
        img.onerror = null;
        try {
          img.src = "";
        } catch {
          // Ignore cleanup errors
        }
        fn();
        done();
      };

      img.onload = () => {
        if (job.cancelled) {
          finish(() => {});
          return;
        }
        try {
          const maxDim = 256;
          const nw = img.naturalWidth || maxDim;
          const nh = img.naturalHeight || maxDim;
          const scale = Math.min(1, maxDim / Math.max(nw, nh));
          const w = Math.max(1, Math.round(nw * scale));
          const h = Math.max(1, Math.round(nh * scale));

          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL("image/png");

          if (STATIC_FRAME_CACHE.size >= MAX_FRAME_CACHE) {
            const oldestKey = STATIC_FRAME_CACHE.keys().next().value;
            STATIC_FRAME_CACHE.delete(oldestKey);
          }
          STATIC_FRAME_CACHE.set(url, dataUrl);
          finish(() => onSuccess(dataUrl));
        } catch {
          finish(() => onError());
        }
      };

      img.onerror = () => {
        finish(() => onError());
      };

      img.src = url;
    },
  };

  captureQueue.push(job);
  pumpCaptureQueue();

  return () => {
    job.cancelled = true;
  };
}

// Coordinate at most one manually-tapped animated card playing on touch devices
let activeTouchStickerId = null;
const touchListeners = new Set();

function setActiveTouchSticker(id) {
  activeTouchStickerId = id;
  touchListeners.forEach((listener) => listener(id));
}

function isFinePointerDevice() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

export function StickerCard({
  sticker,
  isPlaying = false,
  onToggleSound,
  onOpenDownload,
  isHighlighted = false,
}) {
  const cardRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const [imgStage, setImgStage] = useState("direct"); // "direct" | "proxy" | "error"
  const [isNearViewport, setIsNearViewport] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isTouchActive, setIsTouchActive] = useState(false);

  const proxyImgUrl = sticker.stickerUrl
    ? getMediaProxyUrl(sticker.stickerUrl)
    : null;
  const shouldFreezeWebp = Boolean(sticker.isAnimated && sticker.stickerUrl);

  const [staticFrameUrl, setStaticFrameUrl] = useState(() =>
    shouldFreezeWebp && proxyImgUrl
      ? STATIC_FRAME_CACHE.get(proxyImgUrl) || null
      : null
  );
  const [frameCaptureFailed, setFrameCaptureFailed] = useState(false);
  const [liveStage, setLiveStage] = useState("proxy"); // "proxy" | "direct" | "error"

  // Observe viewport visibility for lazy frame capture & stopping off-screen animation
  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      const id = setTimeout(() => setIsNearViewport(true), 0);
      return () => clearTimeout(id);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsNearViewport(true);
        } else {
          setIsHovered(false);
          setIsTouchActive(false);
          if (activeTouchStickerId === sticker.id) {
            setActiveTouchSticker(null);
          }
        }
      },
      { rootMargin: "200px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [sticker.id]);

  // Listen to shared touch-active coordinator so only one silent WebP animates on mobile
  useEffect(() => {
    const onActiveChange = (id) => {
      if (id !== sticker.id) {
        setIsTouchActive(false);
      }
    };
    touchListeners.add(onActiveChange);
    return () => {
      touchListeners.delete(onActiveChange);
      if (activeTouchStickerId === sticker.id) {
        activeTouchStickerId = null;
      }
    };
  }, [sticker.id]);

  // Pause hover/touch animation whenever the browser tab loses visibility
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        setIsHovered(false);
        setIsTouchActive(false);
        if (activeTouchStickerId === sticker.id) {
          setActiveTouchSticker(null);
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [sticker.id]);

  // Capture a static first frame once via same-origin proxy so idle cards never animate
  useEffect(() => {
    if (!shouldFreezeWebp || !proxyImgUrl || !isNearViewport) return;
    if (staticFrameUrl || frameCaptureFailed) return;

    let active = true;
    const cancel = enqueueStaticFrameCapture(
      proxyImgUrl,
      (dataUrl) => {
        if (active) setStaticFrameUrl(dataUrl);
      },
      () => {
        if (active) setFrameCaptureFailed(true);
      }
    );

    return () => {
      active = false;
      cancel();
    };
  }, [
    shouldFreezeWebp,
    proxyImgUrl,
    isNearViewport,
    staticFrameUrl,
    frameCaptureFailed,
  ]);

  const handleCopyLink = async () => {
    const sharePath = `/sticker?stid=${sticker.id}`;
    const fullUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${sharePath}`
        : sharePath;
    try {
      await navigator.clipboard.writeText(fullUrl);
    } catch {
      const input = document.createElement("input");
      input.value = fullUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const canPlaySound = Boolean(sticker.hasSound && sticker.audioUrl);
  const shouldAnimateNow =
    shouldFreezeWebp && (isHovered || isPlaying || isTouchActive);

  const staticResolvedSrc =
    imgStage === "direct"
      ? sticker.stickerUrl
      : imgStage === "proxy"
      ? proxyImgUrl
      : null;

  const liveResolvedSrc =
    liveStage === "proxy"
      ? proxyImgUrl
      : liveStage === "direct"
      ? sticker.stickerUrl
      : null;

  const displayedImgSrc = shouldFreezeWebp
    ? shouldAnimateNow
      ? liveResolvedSrc
      : staticFrameUrl || (frameCaptureFailed ? staticResolvedSrc : null)
    : staticResolvedSrc;

  const handleImgError = () => {
    if (shouldFreezeWebp && shouldAnimateNow) {
      if (liveStage === "proxy" && sticker.stickerUrl) {
        setLiveStage("direct");
      } else {
        setLiveStage("error");
      }
      return;
    }

    if (staticFrameUrl) {
      return;
    }

    if (imgStage === "direct" && sticker.stickerUrl) {
      setImgStage("proxy");
    } else {
      setImgStage("error");
    }
  };

  const handleCardMouseEnter = () => {
    if (shouldFreezeWebp && isFinePointerDevice()) {
      setIsHovered(true);
    }
  };

  const handleCardMouseLeave = () => {
    if (isHovered) {
      setIsHovered(false);
    }
  };

  const handleStickerClick = () => {
    if (canPlaySound) {
      onToggleSound?.(sticker);
      return;
    }
    if (shouldFreezeWebp) {
      const next = !isTouchActive;
      setIsTouchActive(next);
      setActiveTouchSticker(next ? sticker.id : null);
    }
  };

  const isStickerInteractive = canPlaySound || shouldFreezeWebp;

  return (
    <article
      ref={cardRef}
      id={`sticker-card-${sticker.id}`}
      onMouseEnter={handleCardMouseEnter}
      onMouseLeave={handleCardMouseLeave}
      className={`clay-card p-4 sm:p-5 flex flex-col justify-between gap-4 relative group hover:-translate-y-1.5 ${
        isHighlighted ? "featured-sticker-highlight" : ""
      }`}
    >
      {/* Featured Shared Ribbon */}
      {isHighlighted && (
        <div className="-top-3 left-1/2 -translate-x-1/2 absolute z-20 px-3.5 py-1 rounded-full clay-btn-emerald text-[11px] font-extrabold tracking-wide whitespace-nowrap shadow-lg flex items-center gap-1.5">
          <span>✨</span>
          <span>Shared Sticker #{sticker.id}</span>
        </div>
      )}

      {/* Top Media Preview Box */}
      <div className="relative clay-inset p-3.5 rounded-[24px] flex flex-col items-center justify-center min-h-[224px] overflow-hidden">
        {/* Top Action Overlay: Audio Play + Copy Link */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between z-10 gap-2">
          {canPlaySound ? (
            <button
              type="button"
              onClick={() => onToggleSound?.(sticker)}
              aria-label={isPlaying ? "Stop sticker audio" : "Play sticker audio"}
              title={
                isPlaying
                  ? "Playing audio (Click to stop)"
                  : sticker.soundLabel || "Play sticker sound"
              }
              className={`px-2.5 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-all ${
                isPlaying
                  ? "clay-btn-emerald text-white scale-105"
                  : "clay-pill text-[var(--text-primary)]"
              }`}
            >
              {isPlaying ? (
                <>
                  <span className="flex items-end gap-0.5 h-3">
                    <span className="w-1 h-3 rounded-full bg-white eq-bar-1" />
                    <span className="w-1 h-2.5 rounded-full bg-white eq-bar-2" />
                    <span className="w-1 h-3 rounded-full bg-white eq-bar-3" />
                  </span>
                  <span>Playing</span>
                </>
              ) : (
                <>
                  <span>🔊</span>
                  <span>{sticker.soundLabel || "Sound"}</span>
                </>
              )}
            </button>
          ) : (
            <span
              title="Silent sticker (no sound)"
              className="clay-pill px-2.5 py-1 text-[11px] font-bold text-[var(--text-muted)] flex items-center gap-1 opacity-85"
            >
              <span>🔇</span>
              <span>Silent</span>
            </span>
          )}

          {/* Copy Link Icon */}
          <button
            type="button"
            onClick={handleCopyLink}
            aria-label={`Copy link for sticker ${sticker.id}`}
            title={`Copy /sticker?stid=${sticker.id}`}
            className={`px-2.5 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-1 cursor-pointer transition-all ${
              copied
                ? "clay-btn-sky text-white"
                : "clay-pill text-[var(--text-primary)]"
            }`}
          >
            <span>{copied ? "✅" : "🔗"}</span>
            <span className="hidden sm:inline">{copied ? "Copied!" : "Copy"}</span>
          </button>
        </div>

        {/* Real WebP Sticker Artwork */}
        <div
          onClick={isStickerInteractive ? handleStickerClick : undefined}
          role={isStickerInteractive ? "button" : undefined}
          tabIndex={isStickerInteractive ? 0 : undefined}
          aria-label={
            canPlaySound
              ? isPlaying
                ? `Stop audio for ${sticker.title || `Sticker #${sticker.id}`}`
                : `Play audio for ${sticker.title || `Sticker #${sticker.id}`}`
              : shouldFreezeWebp
              ? shouldAnimateNow
                ? `Pause animation for ${sticker.title || `Sticker #${sticker.id}`}`
                : `Play animation for ${sticker.title || `Sticker #${sticker.id}`}`
              : undefined
          }
          onKeyDown={(e) => {
            if (isStickerInteractive && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              handleStickerClick();
            }
          }}
          className={`mt-7 relative w-36 h-36 rounded-[28px] p-1 flex items-center justify-center select-none overflow-hidden transition-transform ${
            isStickerInteractive ? "cursor-pointer hover:scale-[1.03]" : ""
          } ${isPlaying ? "animate-squish ring-4 ring-emerald-400/60" : ""}`}
        >
          {displayedImgSrc ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              key={shouldAnimateNow ? "live" : "static"}
              src={displayedImgSrc}
              alt={sticker.title || `Sticker #${sticker.id}`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={handleImgError}
              className="w-full h-full object-contain drop-shadow-md"
            />
          ) : shouldFreezeWebp && !frameCaptureFailed ? (
            <div
              aria-hidden="true"
              className="w-24 h-24 rounded-3xl bg-black/5 dark:bg-white/10 animate-pulse"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-center gap-1 text-[var(--text-muted)]">
              <span className="text-4xl">🖼️</span>
              <span className="text-[10px] font-extrabold">WebP</span>
            </div>
          )}

          {shouldFreezeWebp && !shouldAnimateNow && displayedImgSrc && (
            <span
              aria-hidden="true"
              title="Hover or tap to animate"
              className="pointer-events-none absolute bottom-1 right-1 w-6 h-6 rounded-full bg-slate-900/65 text-white text-[10px] flex items-center justify-center shadow"
            >
              ▶
            </span>
          )}
        </div>

        {/* Caption Pill (if present) */}
        {sticker.caption && (
          <div className="mt-2 max-w-full px-3 py-0.5 rounded-full bg-slate-900/75 text-white text-[11px] font-extrabold truncate">
            {sticker.caption}
          </div>
        )}

        {/* Bottom Metadata Pills inside Preview */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold text-[var(--text-muted)]">
          <span className="px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10">
            #{sticker.id}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10">
            {sticker.isAnimated ? "🎞️ Animated" : "🖼️ Static"}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10">
            {sticker.fileSizeKb} KB
          </span>
          <span
            title="Downloads"
            className="px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10"
          >
            ⬇️ {sticker.downloads}
          </span>
        </div>
      </div>

      {/* Title & Tags */}
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-base sm:text-lg font-bold text-[var(--text-primary)] leading-snug line-clamp-1">
            {sticker.title || `Sticker #${sticker.id}`}
          </h3>
        </div>

        <div className="flex flex-wrap gap-1.5 min-h-[24px]">
          {sticker.tags?.length > 0 ? (
            sticker.tags.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold clay-inset text-[var(--text-secondary)]"
              >
                #{tag}
              </span>
            ))
          ) : (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold text-[var(--text-muted)] opacity-75">
              #sticker
            </span>
          )}
        </div>
      </div>

      {/* Action Buttons: Download + Add to WhatsApp + More Details */}
      <div className="flex flex-col gap-2 pt-1">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onOpenDownload?.(sticker)}
            className="clay-btn-sky px-3 py-2.5 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>⬇️</span>
            <span>Download</span>
          </button>

          {sticker.shareUrl ? (
            <a
              href={sticker.shareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="clay-btn-whatsapp px-3 py-2.5 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 text-center"
            >
              <span>📲</span>
              <span>Add to WA</span>
            </a>
          ) : (
            <span className="clay-pill px-3 py-2.5 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 opacity-50">
              <span>📲</span>
              <span>Add to WA</span>
            </span>
          )}
        </div>

        <Link
          href={`/sticker?stid=${sticker.id}`}
          className="clay-pill py-2 px-3 text-center text-xs font-extrabold text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center gap-1.5"
        >
          <span>More Details</span>
          <span>→</span>
        </Link>
      </div>
    </article>
  );
}
