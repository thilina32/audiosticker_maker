"use client";

import { useEffect, useRef, useState } from "react";
import {
  BORDER_SWATCHES,
  STICKER_SIZE,
  getShapeBorderRadius,
  resolveFontFamily,
} from "@/lib/editor-constants";
import { TimelineTrimmer } from "@/components/editor/TimelineTrimmer";

export function StickerCanvas({
  sourceType,
  videoUrl,
  imageUrl,
  customAudioUrl,
  videoRef,
  audioRef,
  videoDims,
  onVideoMetadata,
  videoPan,
  setVideoPan,
  videoZoom,
  setVideoZoom,
  trimStart,
  trimEnd,
  customAudioStart,
  audioSource,
  isPlaying,
  setIsPlaying,
  isMuted,
  setIsMuted,
  onCurrentTimeChange,
  shape,
  borderWidth,
  borderColor,
  textLayers,
  selectedTextId,
  onSelectText,
  onUpdateTextLayer,
  onUploadFile,
  onLoadDemo,
  children
}) {
  const viewportRef = useRef(null);
  const fileInputRef = useRef(null);
  const [boxSize, setBoxSize] = useState(360);
  const [demoTick, setDemoTick] = useState(0);

  // Track active pointers on the background video layer for pan & pinch-to-zoom
  const videoPointersRef = useRef(new Map());
  const pinchStartRef = useRef(null);

  // Track active interaction for text layers (move, resize, rotate, pinch)
  const textGestureRef = useRef(null);
  const textPointersRef = useRef(new Map());
  const textPinchRef = useRef(null);

  // Measure live canvas square size so all coordinates map 1:1 to 512x512 output
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) setBoxSize(rect.width);
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const previewScale = boxSize / STICKER_SIZE;

  // Non-passive wheel listener for smooth desktop scroll-to-zoom without page scroll
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const handleWheel = (e) => {
      if (sourceType === "empty") return;
      e.preventDefault();
      const delta = -e.deltaY * 0.0018;
      setVideoZoom((z) => Math.max(1, Math.min(4, +(z + delta).toFixed(3))));
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [setVideoZoom, sourceType]);

  // Playback loop: auto-loops video strictly inside [trimStart, trimEnd] & syncs custom audio
  useEffect(() => {
    if (sourceType !== "video") return;
    const video = videoRef.current;
    if (!video) return;

    let rafId = 0;
    const syncLoop = () => {
      if (video && video.readyState >= 1) {
        const t = video.currentTime;
        if (t < trimStart - 0.04 || t >= trimEnd) {
          video.currentTime = trimStart;
          if (audioSource === "custom" && audioRef.current) {
            audioRef.current.currentTime = customAudioStart;
            if (isPlaying && !isMuted) {
              audioRef.current.play().catch(() => {});
            }
          }
        }
        onCurrentTimeChange?.(video.currentTime);
      }
      rafId = requestAnimationFrame(syncLoop);
    };

    rafId = requestAnimationFrame(syncLoop);
    return () => cancelAnimationFrame(rafId);
  }, [
    sourceType,
    videoRef,
    audioRef,
    trimStart,
    trimEnd,
    customAudioStart,
    audioSource,
    isPlaying,
    isMuted,
    onCurrentTimeChange,
  ]);

  // Demo / Blank animated playback clock
  useEffect(() => {
    if (sourceType !== "demo" && sourceType !== "blank") return;
    if (!isPlaying) return;
    let rafId = 0;
    let last = performance.now();
    let localTime = trimStart;

    const tick = (now) => {
      const dt = (now - last) / 1000;
      last = now;
      localTime += dt;
      const dur = Math.max(0.5, trimEnd - trimStart);
      if (localTime >= trimEnd || localTime < trimStart) {
        localTime = trimStart + ((localTime - trimStart) % dur);
      }
      onCurrentTimeChange?.(localTime);
      setDemoTick(now / 1000);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [sourceType, isPlaying, trimStart, trimEnd, onCurrentTimeChange]);

  // Sync play/pause & mute state on <video> and custom <audio>
  useEffect(() => {
    const video = videoRef.current;
    const audio = audioRef.current;

    if (video) {
      video.muted = isMuted || audioSource !== "video";
      if (isPlaying) {
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    }

    if (audio) {
      audio.muted = isMuted || audioSource !== "custom";
      if (isPlaying && audioSource === "custom") {
        const videoTime = video?.currentTime ?? trimStart;
        const offset = Math.max(0, videoTime - trimStart);
        if (Math.abs(audio.currentTime - (customAudioStart + offset)) > 0.35) {
          audio.currentTime = customAudioStart + offset;
        }
        audio.play().catch(() => {});
      } else {
        audio.pause();
      }
    }
  }, [
    isPlaying,
    isMuted,
    audioSource,
    customAudioStart,
    trimStart,
    videoRef,
    audioRef,
    videoUrl,
    sourceType,
    customAudioUrl,
  ]);

  // Video background pointer handlers (pan & 2-finger pinch zoom)
  const handleBgPointerDown = (e) => {
    if (sourceType === "empty") return;
    // Deselect active text when tapping canvas background
    onSelectText?.(null);

    e.currentTarget.setPointerCapture(e.pointerId);
    videoPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (videoPointersRef.current.size === 2) {
      const pts = Array.from(videoPointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = {
        dist: Math.max(1, dist),
        zoom: videoZoom,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        pan: { ...videoPan },
      };
    } else {
      pinchStartRef.current = null;
    }
  };

  const handleBgPointerMove = (e) => {
    if (!videoPointersRef.current.has(e.pointerId)) return;
    const prev = videoPointersRef.current.get(e.pointerId);
    videoPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (videoPointersRef.current.size === 1) {
      const dx = (e.clientX - prev.x) / previewScale;
      const dy = (e.clientY - prev.y) / previewScale;
      setVideoPan((p) => ({
        x: Math.max(-420, Math.min(420, p.x + dx)),
        y: Math.max(-420, Math.min(420, p.y + dy)),
      }));
    } else if (videoPointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(videoPointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;

      const ratio = dist / pinchStartRef.current.dist;
      const nextZoom = Math.max(1, Math.min(4, pinchStartRef.current.zoom * ratio));
      setVideoZoom(+nextZoom.toFixed(3));

      const panDx = (midX - pinchStartRef.current.midX) / previewScale;
      const panDy = (midY - pinchStartRef.current.midY) / previewScale;
      setVideoPan({
        x: Math.max(-420, Math.min(420, pinchStartRef.current.pan.x + panDx)),
        y: Math.max(-420, Math.min(420, pinchStartRef.current.pan.y + panDy)),
      });
    }
  };

  const handleBgPointerUp = (e) => {
    videoPointersRef.current.delete(e.pointerId);
    if (videoPointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
  };

  // Text layer pointer gestures (1-finger drag, 2-finger pinch+rotate, corner resize, top rotate)
  const getCanvasCenter = () => {
    const rect = viewportRef.current?.getBoundingClientRect();
    return rect || { left: 0, top: 0, width: boxSize, height: boxSize };
  };

  const startTextBodyGesture = (e, layer) => {
    e.stopPropagation();
    onSelectText?.(layer.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    textPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (textPointersRef.current.size === 2) {
      const pts = Array.from(textPointersRef.current.values());
      const dist = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const angle = (Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) * 180) / Math.PI;
      textPinchRef.current = {
        layerId: layer.id,
        dist,
        angle,
        scale: layer.scale,
        rotation: layer.rotation,
      };
      textGestureRef.current = null;
    } else {
      textPinchRef.current = null;
      textGestureRef.current = {
        type: "move",
        layerId: layer.id,
        startX: e.clientX,
        startY: e.clientY,
        origX: layer.x,
        origY: layer.y,
      };
    }
  };

  const moveTextBodyGesture = (e, layer) => {
    e.stopPropagation();
    if (textPointersRef.current.has(e.pointerId)) {
      textPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (textPointersRef.current.size === 2 && textPinchRef.current?.layerId === layer.id) {
      const pts = Array.from(textPointersRef.current.values());
      const dist = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const angle = (Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) * 180) / Math.PI;
      const nextScale = Math.max(
        0.35,
        Math.min(3.5, textPinchRef.current.scale * (dist / textPinchRef.current.dist))
      );
      const nextRot = textPinchRef.current.rotation + (angle - textPinchRef.current.angle);
      onUpdateTextLayer(layer.id, {
        scale: +nextScale.toFixed(2),
        rotation: Math.round(nextRot),
      });
      return;
    }

    const g = textGestureRef.current;
    if (!g || g.layerId !== layer.id || g.type !== "move") return;
    const dx = (e.clientX - g.startX) / previewScale;
    const dy = (e.clientY - g.startY) / previewScale;
    onUpdateTextLayer(layer.id, {
      x: Math.max(10, Math.min(STICKER_SIZE - 10, Math.round(g.origX + dx))),
      y: Math.max(10, Math.min(STICKER_SIZE - 10, Math.round(g.origY + dy))),
    });
  };

  const endTextBodyGesture = (e) => {
    e.stopPropagation();
    textPointersRef.current.delete(e.pointerId);
    if (textPointersRef.current.size < 2) {
      textPinchRef.current = null;
    }
    textGestureRef.current = null;
  };

  const startHandleGesture = (e, layer, mode) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = getCanvasCenter();
    const centerClientX = rect.left + layer.x * previewScale;
    const centerClientY = rect.top + layer.y * previewScale;
    const startDist = Math.max(
      10,
      Math.hypot(e.clientX - centerClientX, e.clientY - centerClientY)
    );
    const startAngle =
      (Math.atan2(e.clientY - centerClientY, e.clientX - centerClientX) * 180) / Math.PI;

    textGestureRef.current = {
      type: mode,
      layerId: layer.id,
      centerClientX,
      centerClientY,
      startDist,
      startAngle,
      origScale: layer.scale,
      origRotation: layer.rotation,
    };
  };

  const moveHandleGesture = (e, layer) => {
    e.stopPropagation();
    const g = textGestureRef.current;
    if (!g || g.layerId !== layer.id) return;

    if (g.type === "resize") {
      const dist = Math.max(
        10,
        Math.hypot(e.clientX - g.centerClientX, e.clientY - g.centerClientY)
      );
      const nextScale = Math.max(0.35, Math.min(3.5, g.origScale * (dist / g.startDist)));
      onUpdateTextLayer(layer.id, { scale: +nextScale.toFixed(2) });
    } else if (g.type === "rotate") {
      const angle =
        (Math.atan2(e.clientY - g.centerClientY, e.clientX - g.centerClientX) * 180) /
        Math.PI;
      let nextRot = Math.round(g.origRotation + (angle - g.startAngle));
      while (nextRot > 180) nextRot -= 360;
      while (nextRot < -180) nextRot += 360;
      onUpdateTextLayer(layer.id, { rotation: nextRot });
    }
  };

  // Compute video/image layout matching FFmpeg 512x512 compositor
  const vw = Math.max(1, videoDims?.width || STICKER_SIZE);
  const vh = Math.max(1, videoDims?.height || STICKER_SIZE);
  const baseScale = Math.max(STICKER_SIZE / vw, STICKER_SIZE / vh);
  const mediaWidth = vw * baseScale * videoZoom * previewScale;
  const mediaHeight = vh * baseScale * videoZoom * previewScale;
  const mediaLeft = (boxSize - mediaWidth) / 2 + videoPan.x * previewScale;
  const mediaTop = (boxSize - mediaHeight) / 2 + videoPan.y * previewScale;

  const borderRadiusPx = getShapeBorderRadius(shape, boxSize);
  const scaledBorderPx = borderWidth * previewScale;
  const demoBounce = Math.sin(demoTick * Math.PI * 1.4) * 14 * previewScale;
  const demoTilt = Math.sin(demoTick * Math.PI * 1.4) * 5;

  return (
    <div className="clay-card p-4 sm:p-6 flex flex-col items-center gap-4">
      {/* Top Canvas Header */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-[var(--text-muted)]">
        <div className="flex items-center gap-2">
          <span className="uppercase tracking-wider">512 × 512 Sticker Canvas</span>
          <span className="clay-inset px-2.5 py-0.5 rounded-full text-[11px] text-emerald-600 dark:text-emerald-400">
            {Math.round(videoZoom * 100)}% Zoom
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            disabled={sourceType === "empty"}
            className="clay-pill px-3 py-1 text-xs font-extrabold text-[var(--text-primary)] cursor-pointer disabled:opacity-40"
          >
            {isPlaying ? "⏸ Pause" : "▶ Play"}
          </button>
          <button
            type="button"
            onClick={() => setIsMuted((m) => !m)}
            disabled={sourceType === "empty" || audioSource === "none"}
            className="clay-pill px-3 py-1 text-xs font-extrabold text-[var(--text-primary)] cursor-pointer disabled:opacity-40"
          >
            {isMuted || audioSource === "none" ? "🔇 Muted" : "🔊 Sound"}
          </button>
        </div>
      </div>

      {/* Central Interactive 1:1 Viewport with Transparency Checkerboard */}
      <div className="clay-inset p-4 sm:p-6 rounded-[28px] w-full flex items-center justify-center relative">
        <div
          ref={viewportRef}
          onPointerDown={handleBgPointerDown}
          onPointerMove={handleBgPointerMove}
          onPointerUp={handleBgPointerUp}
          onPointerCancel={handleBgPointerUp}
          className="sticker-checkerboard relative w-full max-w-[320px] sm:max-w-[400px] aspect-square rounded-2xl overflow-visible select-none touch-none shadow-inner cursor-grab active:cursor-grabbing"
        >
          {sourceType === "empty" ? (
            <div
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center rounded-2xl border-2 border-dashed border-indigo-400/50 bg-[var(--clay-surface)]/85 cursor-pointer hover:border-emerald-400 transition-colors"
            >
              <div className="w-16 h-16 rounded-3xl clay-btn-emerald flex items-center justify-center text-3xl animate-float-slow">
                🎬
              </div>
              <div className="space-y-1">
                <p className="font-display text-lg font-bold text-[var(--text-primary)]">
                  Drop or Upload a Video
                </p>
                <p className="text-xs font-bold text-[var(--text-muted)]">
                  MP4, WebM, MOV, or Image • Loops automatically
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <span className="clay-btn-emerald px-4 py-2 rounded-full text-xs font-extrabold">
                  📁 Choose Video
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onLoadDemo?.();
                  }}
                  className="clay-btn-violet px-4 py-2 rounded-full text-xs font-extrabold cursor-pointer"
                >
                  ✨ Try Demo
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*,image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadFile?.(file);
                }}
              />
            </div>
          ) : (
            <>
              {/* Masked Sticker Area */}
              <div
                className="absolute inset-0 overflow-hidden bg-slate-900"
                style={{
                  borderRadius: `${borderRadiusPx}px`,
                }}
              >
                {/* Video Layer */}
                {sourceType === "video" && videoUrl && (
                  <video
                    ref={videoRef}
                    src={videoUrl}
                    loop
                    playsInline
                    muted={isMuted || audioSource !== "video"}
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      onVideoMetadata?.({
                        width: v.videoWidth || STICKER_SIZE,
                        height: v.videoHeight || STICKER_SIZE,
                        duration: v.duration || 5,
                      });
                    }}
                    className="pointer-events-none max-w-none absolute"
                    style={{
                      width: `${mediaWidth}px`,
                      height: `${mediaHeight}px`,
                      left: `${mediaLeft}px`,
                      top: `${mediaTop}px`,
                    }}
                  />
                )}

                {/* Image Layer */}
                {sourceType === "image" && imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imageUrl}
                    alt="Sticker media"
                    onLoad={(e) => {
                      const img = e.currentTarget;
                      onVideoMetadata?.({
                        width: img.naturalWidth || STICKER_SIZE,
                        height: img.naturalHeight || STICKER_SIZE,
                        duration: 3,
                      });
                    }}
                    className="pointer-events-none max-w-none absolute"
                    style={{
                      width: `${mediaWidth}px`,
                      height: `${mediaHeight}px`,
                      left: `${mediaLeft}px`,
                      top: `${mediaTop}px`,
                    }}
                  />
                )}

                {/* Live Demo / Blank Animated Layer */}
                {(sourceType === "demo" || sourceType === "blank") && (
                  <div
                    className="pointer-events-none absolute flex items-center justify-center"
                    style={{
                      width: `${boxSize * videoZoom}px`,
                      height: `${boxSize * videoZoom}px`,
                      left: `${(boxSize - boxSize * videoZoom) / 2 + videoPan.x * previewScale}px`,
                      top: `${(boxSize - boxSize * videoZoom) / 2 + videoPan.y * previewScale}px`,
                      background:
                        sourceType === "blank"
                          ? "linear-gradient(135deg, #6366f1, #8b5cf6, #ec4899)"
                          : "linear-gradient(135deg, #34d399, #38bdf8, #8b5cf6)",
                    }}
                  >
                    <div
                      className="flex flex-col items-center justify-center"
                      style={{
                        transform: `translateY(${demoBounce}px) rotate(${demoTilt}deg) scale(${videoZoom})`,
                      }}
                    >
                      <span
                        className="leading-none drop-shadow-xl"
                        style={{ fontSize: `${Math.round(boxSize * 0.42)}px` }}
                      >
                        {sourceType === "blank" ? "🎨" : "🐱"}
                      </span>
                    </div>
                  </div>
                )}

                {/* Clipped Text Layers inside Sticker Mask */}
                {textLayers.map((layer) => {
                  const isSelected = selectedTextId === layer.id;
                  const fontSizePx = Math.max(10, 48 * layer.scale * previewScale);
                  const strokePx = (layer.strokeWidth ?? 0) * 2 * layer.scale * previewScale;

                  return (
                    <div
                      key={layer.id}
                      onPointerDown={(e) => startTextBodyGesture(e, layer)}
                      onPointerMove={(e) => moveTextBodyGesture(e, layer)}
                      onPointerUp={endTextBodyGesture}
                      onPointerCancel={endTextBodyGesture}
                      className={`absolute touch-none select-none cursor-move ${
                        isSelected
                          ? "z-20 ring-2 ring-emerald-400 ring-offset-2 ring-offset-transparent rounded-xl bg-slate-950/15"
                          : "z-10"
                      }`}
                      style={{
                        left: `${layer.x * previewScale}px`,
                        top: `${layer.y * previewScale}px`,
                        transform: `translate(-50%, -50%) rotate(${layer.rotation}deg)`,
                        padding: "4px 10px",
                      }}
                    >
                      <div
                        className="whitespace-pre text-center font-bold leading-[1.15]"
                        style={{
                          fontFamily: resolveFontFamily(layer.fontId),
                          fontSize: `${fontSizePx}px`,
                          color: layer.color,
                          WebkitTextStroke:
                            strokePx > 0
                              ? `${strokePx}px ${layer.strokeColor}`
                              : "0px transparent",
                          paintOrder: "stroke fill",
                        }}
                      >
                        {layer.text || "TEXT"}
                      </div>

                      {isSelected && (
                        <>
                          {/* Top Rotate Handle */}
                          <button
                            type="button"
                            aria-label="Rotate text"
                            onPointerDown={(e) => startHandleGesture(e, layer, "rotate")}
                            onPointerMove={(e) => moveHandleGesture(e, layer)}
                            onPointerUp={endTextBodyGesture}
                            className="absolute -top-8 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-violet-600 text-white border-2 border-white shadow-md flex items-center justify-center text-[11px] cursor-grab active:cursor-grabbing"
                          >
                            ↻
                          </button>
                          <div className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-0.5 h-2.5 bg-emerald-400" />

                          {/* Bottom-right Resize/Zoom Handle */}
                          <button
                            type="button"
                            aria-label="Resize text"
                            onPointerDown={(e) => startHandleGesture(e, layer, "resize")}
                            onPointerMove={(e) => moveHandleGesture(e, layer)}
                            onPointerUp={endTextBodyGesture}
                            className="absolute -bottom-3 -right-3 w-6 h-6 rounded-full bg-emerald-500 text-white border-2 border-white shadow-md flex items-center justify-center text-[11px] cursor-nwse-resize"
                          >
                            ⤢
                          </button>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Crisp Sticker Border Overlay matching exact shape & 0-20px width */}
              {scaledBorderPx > 0 && (
                <div
                  className="pointer-events-none absolute inset-0 z-30"
                  style={{
                    borderRadius: `${borderRadiusPx}px`,
                    boxShadow: `inset 0 0 0 ${scaledBorderPx}px ${
                      borderColor || BORDER_SWATCHES[0]
                    }`,
                  }}
                />
              )}
            </>
          )}
        </div>

        {/* Hidden Audio Element for Custom Replaced Audio Preview */}
        {customAudioUrl && (
          <audio
            ref={audioRef}
            src={customAudioUrl}
            loop
            muted={isMuted || audioSource !== "custom"}
            className="hidden"
          />
        )}
      </div>

      {/* Pan & Zoom Quick Bar below Canvas */}
      <div className="w-full flex flex-wrap items-center justify-between gap-3 clay-inset px-4 py-2.5 rounded-2xl">
        <div className="flex items-center gap-2.5 flex-1 min-w-[180px]">
          <span className="text-xs font-extrabold text-[var(--text-muted)] shrink-0">
            🔍 Zoom
          </span>
          <input
            type="range"
            min={1}
            max={4}
            step={0.05}
            value={videoZoom}
            onChange={(e) => setVideoZoom(parseFloat(e.target.value))}
            disabled={sourceType === "empty"}
            aria-label="Video zoom level"
            className="w-full accent-emerald-500 cursor-pointer"
          />
          <span className="text-xs font-mono font-bold text-[var(--text-primary)] w-11 text-right">
            {videoZoom.toFixed(1)}×
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setVideoZoom(1);
              setVideoPan({ x: 0, y: 0 });
            }}
            disabled={sourceType === "empty"}
            className="clay-pill px-3 py-1.5 text-xs font-extrabold text-[var(--text-secondary)] cursor-pointer disabled:opacity-40"
          >
            ↺ Reset Frame
          </button>
        </div>
      </div>

<div className="w-full clay-inset px-4 py-2.5 rounded-2xl ">{children}</div>
      
    </div>
  );
}
