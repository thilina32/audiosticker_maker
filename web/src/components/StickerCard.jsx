"use client";

import Link from "next/link";
import { useState } from "react";
import { getMediaProxyUrl } from "@/lib/media-generator";

export function StickerCard({
  sticker,
  isPlaying = false,
  onToggleSound,
  onOpenDownload,
  isHighlighted = false,
}) {
  const [copied, setCopied] = useState(false);
  const [imgStage, setImgStage] = useState("direct"); // "direct" | "proxy" | "error"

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
  const resolvedImgSrc =
    imgStage === "direct"
      ? sticker.stickerUrl
      : imgStage === "proxy"
      ? getMediaProxyUrl(sticker.stickerUrl)
      : null;

  const handleImgError = () => {
    if (imgStage === "direct" && sticker.stickerUrl) {
      setImgStage("proxy");
    } else {
      setImgStage("error");
    }
  };

  return (
    <article
      id={`sticker-card-${sticker.id}`}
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
          onClick={() => canPlaySound && onToggleSound?.(sticker)}
          role={canPlaySound ? "button" : undefined}
          tabIndex={canPlaySound ? 0 : undefined}
          onKeyDown={(e) => {
            if (canPlaySound && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              onToggleSound?.(sticker);
            }
          }}
          className={`mt-7 relative w-36 h-36 rounded-[28px] sticker-checkerboard p-1.5 shadow-lg flex items-center justify-center select-none overflow-hidden transition-transform ${
            canPlaySound ? "cursor-pointer hover:scale-[1.03]" : ""
          } ${isPlaying ? "animate-squish ring-4 ring-emerald-400/60" : ""}`}
        >
          {resolvedImgSrc ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={resolvedImgSrc}
              alt={sticker.title || `Sticker #${sticker.id}`}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={handleImgError}
              className="w-full h-full object-contain drop-shadow-md"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-center gap-1 text-[var(--text-muted)]">
              <span className="text-4xl">🖼️</span>
              <span className="text-[10px] font-extrabold">WebP</span>
            </div>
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
