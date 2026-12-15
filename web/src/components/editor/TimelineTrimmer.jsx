"use client";

import { useEffect, useRef, useState } from "react";
import {
  MAX_CLIP_DURATION,
  MIN_CLIP_DURATION,
  formatTimeSec,
} from "@/lib/editor-constants";

const WAVEFORM_BARS = [
  32, 56, 78, 44, 88, 64, 38, 92, 70, 50, 82, 60, 42, 95, 76, 48, 66, 86, 54,
  36, 74, 90, 58, 40, 80, 62, 46, 84, 68, 52, 72, 45,
];

export function TimelineTrimmer({
  videoUrl,
  sourceType,
  duration,
  trimStart,
  trimEnd,
  currentTime,
  onTrimChange,
  onSeek,
  isPlaying,
  onTogglePlay,
  audioSource,
  onAudioSourceChange,
  customAudioFile,
  customAudioDuration,
  customAudioStart,
  onCustomAudioStartChange,
  onCustomAudioUpload,
}) {
  const trackRef = useRef(null);
  const audioInputRef = useRef(null);
  const dragStateRef = useRef(null);
  const [thumbState, setThumbState] = useState({ videoUrl: "", frames: [] });

  const thumbnails =
    sourceType === "video" && videoUrl && thumbState.videoUrl === videoUrl
      ? thumbState.frames
      : [];

  const safeDuration = Math.max(MIN_CLIP_DURATION, duration || 5);
  const clipDuration = Math.max(0.1, trimEnd - trimStart);

  // Extract lightweight video thumbnail frames for the timeline strip
  useEffect(() => {
    if (sourceType !== "video" || !videoUrl) {
      return;
    }

    let cancelled = false;
    const tempVideo = document.createElement("video");
    tempVideo.src = videoUrl;
    tempVideo.muted = true;
    tempVideo.playsInline = true;
    tempVideo.preload = "auto";

    const captureFrames = async () => {
      try {
        await new Promise((resolve, reject) => {
          tempVideo.onloadedmetadata = resolve;
          tempVideo.onerror = reject;
        });
        const vidDur = Math.max(0.5, tempVideo.duration || 5);
        const count = 8;
        const canvas = document.createElement("canvas");
        canvas.width = 96;
        canvas.height = 64;
        const ctx = canvas.getContext("2d");
        const frames = [];

        for (let i = 0; i < count; i++) {
          if (cancelled) return;
          const targetTime = Math.min(vidDur - 0.05, (i / count) * vidDur);
          tempVideo.currentTime = Math.max(0, targetTime);
          await new Promise((resolve) => {
            tempVideo.onseeked = resolve;
            setTimeout(resolve, 450);
          });
          if (cancelled) return;
          ctx.drawImage(tempVideo, 0, 0, canvas.width, canvas.height);
          frames.push(canvas.toDataURL("image/jpeg", 0.55));
        }

        if (!cancelled) {
          setThumbState({ videoUrl, frames });
        }
      } catch {
        // Fallback silently to waveform gradient if browser blocks frame capture
      }
    };

    captureFrames();
    return () => {
      cancelled = true;
      tempVideo.src = "";
    };
  }, [sourceType, videoUrl]);

  const timeFromClientX = (clientX) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return ratio * safeDuration;
  };

  const handleTrackPointerDown = (e, mode) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const clickTime = timeFromClientX(e.clientX);
    dragStateRef.current = {
      mode, // "start" | "end" | "range" | "scrub"
      startClientX: e.clientX,
      origStart: trimStart,
      origEnd: trimEnd,
      origWindow: trimEnd - trimStart,
    };

    if (mode === "scrub") {
      onSeek?.(Math.max(trimStart, Math.min(trimEnd, clickTime)));
    }
  };

  const handleTrackPointerMove = (e) => {
    const d = dragStateRef.current;
    if (!d) return;
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;

    const deltaSec = ((e.clientX - d.startClientX) / rect.width) * safeDuration;

    if (d.mode === "start") {
      let nextStart = Math.max(
        0,
        Math.min(d.origEnd - MIN_CLIP_DURATION, d.origStart + deltaSec)
      );
      let nextEnd = d.origEnd;
      if (nextEnd - nextStart > MAX_CLIP_DURATION) {
        nextEnd = Math.min(safeDuration, nextStart + MAX_CLIP_DURATION);
        nextStart = Math.max(0, nextEnd - MAX_CLIP_DURATION);
      }
      onTrimChange(+nextStart.toFixed(2), +nextEnd.toFixed(2));
    } else if (d.mode === "end") {
      let nextEnd = Math.min(
        safeDuration,
        Math.max(d.origStart + MIN_CLIP_DURATION, d.origEnd + deltaSec)
      );
      let nextStart = d.origStart;
      if (nextEnd - nextStart > MAX_CLIP_DURATION) {
        nextStart = Math.max(0, nextEnd - MAX_CLIP_DURATION);
        nextEnd = Math.min(safeDuration, nextStart + MAX_CLIP_DURATION);
      }
      onTrimChange(+nextStart.toFixed(2), +nextEnd.toFixed(2));
    } else if (d.mode === "range") {
      const win = Math.min(MAX_CLIP_DURATION, d.origWindow);
      let nextStart = d.origStart + deltaSec;
      nextStart = Math.max(0, Math.min(safeDuration - win, nextStart));
      const nextEnd = Math.min(safeDuration, nextStart + win);
      onTrimChange(+nextStart.toFixed(2), +nextEnd.toFixed(2));
    } else if (d.mode === "scrub") {
      const t = timeFromClientX(e.clientX);
      onSeek?.(Math.max(trimStart, Math.min(trimEnd, t)));
    }
  };

  const handleTrackPointerUp = () => {
    dragStateRef.current = null;
  };

  const applyDurationPreset = (presetSec) => {
    const targetDur = Math.min(MAX_CLIP_DURATION, Math.min(safeDuration, presetSec));
    let nextStart = trimStart;
    let nextEnd = nextStart + targetDur;
    if (nextEnd > safeDuration) {
      nextEnd = safeDuration;
      nextStart = Math.max(0, nextEnd - targetDur);
    }
    onTrimChange(+nextStart.toFixed(2), +nextEnd.toFixed(2));
  };

  const leftPct = (trimStart / safeDuration) * 100;
  const widthPct = ((trimEnd - trimStart) / safeDuration) * 100;
  const playheadPct = Math.max(
    0,
    Math.min(100, (currentTime / safeDuration) * 100)
  );
  const maxCustomAudioStart = Math.max(
    0,
    (customAudioDuration || 0) - clipDuration
  );

  return (
    <section
      aria-label="Video and Audio Timeline Trimmer"
      className="w-full"
    >
      {/* Timeline Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="clay-btn-emerald w-9 h-9 rounded-full flex items-center justify-center text-sm font-black cursor-pointer shrink-0"
            aria-label={isPlaying ? "Pause clip" : "Play clip"}
          >
            {isPlaying ? "⏸" : "▶"}
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)]">
                Timeline Trimmer
              </span>
              <span className="clay-inset px-2.5 py-0.5 rounded-full text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400">
                {clipDuration.toFixed(1)}s / {MAX_CLIP_DURATION}s MAX
              </span>
            </div>
            <p className="text-[11px] font-bold text-[var(--text-muted)]">
              Range: {formatTimeSec(trimStart)} → {formatTimeSec(trimEnd)} (Video + Audio locked in sync)
            </p>
          </div>
        </div>

        {/* Quick Clip Length Presets */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] mr-1">
            Length:
          </span>
          {[1, 2, 3, 5].map((sec) => {
            const disabled = safeDuration < sec && sec !== 5;
            const isClose = Math.abs(clipDuration - Math.min(safeDuration, sec)) < 0.15;
            return (
              <button
                key={sec}
                type="button"
                disabled={disabled}
                onClick={() => applyDurationPreset(sec)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold cursor-pointer disabled:opacity-40 ${
                  isClose
                    ? "clay-btn-violet text-white"
                    : "clay-pill text-[var(--text-secondary)]"
                }`}
              >
                {sec}s
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Scrub & Trim Track */}
      <div
        ref={trackRef}
        onPointerDown={(e) => handleTrackPointerDown(e, "scrub")}
        onPointerMove={handleTrackPointerMove}
        onPointerUp={handleTrackPointerUp}
        onPointerCancel={handleTrackPointerUp}
        className="relative h-12 clay-inset select-none touch-none cursor-pointer"
      >
        {/* Video Thumbnail Strip + Audio Waveform Visual */}
        <div className="rounded-2xl overflow-hidden absolute inset-0 flex flex-col">
          {/* Top Video Strip */}
          <div className="flex-1 flex overflow-hidden bg-slate-900/40">
            {thumbnails.length > 0 ? (
              thumbnails.map((src, idx) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={idx}
                  src={src}
                  alt=""
                  draggable={false}
                  className="h-full flex-1 object-cover opacity-85"
                />
              ))
            ) : (
              <div className="w-full h-full bg-gradient-to-r from-emerald-500/25 via-sky-500/25 to-violet-500/25 flex items-center justify-center text-[11px] font-extrabold text-[var(--text-muted)]">
                {sourceType === "video"
                  ? "Video Timeline Track"
                  : sourceType === "image"
                  ? "Static Image Sticker (Adjust Loop Length)"
                  : "Animated Studio Track"}
              </div>
            )}
          </div>

          {/* Bottom Audio Sync Waveform Strip */}
          <div className="h-4 sm:h-4 px-2 bg-slate-950/35 flex items-center justify-between gap-1">
            {WAVEFORM_BARS.map((heightPct, idx) => (
              <span
                key={idx}
                className={`flex-1 rounded-full transition-opacity ${
                  audioSource === "none"
                    ? "bg-slate-400/30"
                    : audioSource === "custom"
                    ? "bg-violet-400/80"
                    : "bg-emerald-400/80"
                }`}
                style={{
                  height: `${audioSource === "none" ? 18 : heightPct}%`,
                }}
              />
            ))}
          </div>
        </div>

        {/* Dimmed Out-of-Range Masks */}
        <div
          className="rounded-2xl overflow-hidden pointer-events-none absolute top-0 bottom-0 left-0 bg-slate-950/60"
          style={{ width: `${leftPct}%` }}
        />
        <div
          className="rounded-2xl overflow-hidden pointer-events-none absolute top-0 bottom-0 right-0 bg-slate-950/60"
          style={{ width: `${Math.max(0, 100 - leftPct - widthPct)}%` }}
        />

        {/* Selected Active Window (Draggable Body + Left/Right Trim Handles) */}
        <div
          onPointerDown={(e) => handleTrackPointerDown(e, "range")}
          className="absolute top-0 bottom-0 border-y-[3px] border-emerald-400 bg-emerald-400/10 cursor-grab active:cursor-grabbing"
          style={{
            left: `${leftPct}%`,
            width: `${Math.max(2, widthPct)}%`,
          }}
        >
          {/* Left Handle */}
          <div
            role="slider"
            aria-label="Trim start time"
            aria-valuemin={0}
            aria-valuemax={safeDuration}
            aria-valuenow={trimStart}
            tabIndex={0}
            onPointerDown={(e) => handleTrackPointerDown(e, "start")}
            className="absolute -left-2 top-0 bottom-0 w-4 sm:w-5 bg-emerald-400 rounded-l-xl flex items-center justify-center cursor-ew-resize shadow-md touch-none"
          >
            <div className="w-1 h-7 rounded-full bg-slate-950/60" />
          </div>

          {/* Right Handle */}
          <div
            role="slider"
            aria-label="Trim end time"
            aria-valuemin={0}
            aria-valuemax={safeDuration}
            aria-valuenow={trimEnd}
            tabIndex={0}
            onPointerDown={(e) => handleTrackPointerDown(e, "end")}
            className="absolute -right-2 top-0 bottom-0 w-4 sm:w-5 bg-emerald-400 rounded-r-xl flex items-center justify-center cursor-ew-resize shadow-md touch-none"
          >
            <div className="w-1 h-7 rounded-full bg-slate-950/60" />
          </div>
        </div>

        {/* Live Playhead */}
        <div
          className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)] z-20"
          style={{ left: `${playheadPct}%` }}
        >
          <div className="w-3 h-3 -ml-[5px] rounded-full bg-white shadow" />
        </div>
      </div>

      {/* Audio Sync & Replacement Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
            Audio Track:
          </span>

          <button
            type="button"
            onClick={() => onAudioSourceChange("video")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
              audioSource === "video"
                ? "clay-btn-emerald text-white"
                : "clay-pill text-[var(--text-secondary)]"
            }`}
          >
            🎬 Video Original Audio
          </button>

          <button
            type="button"
            onClick={() => audioInputRef.current?.click()}
            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
              audioSource === "custom"
                ? "clay-btn-violet text-white"
                : "clay-pill text-[var(--text-secondary)]"
            }`}
          >
            🎵 {customAudioFile ? "Change Audio" : "Add / Replace Audio"}
          </button>

          <button
            type="button"
            onClick={() => onAudioSourceChange("none")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
              audioSource === "none"
                ? "clay-btn-coral text-white"
                : "clay-pill text-[var(--text-secondary)]"
            }`}
          >
            🔇 Mute
          </button>

          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onCustomAudioUpload?.(file);
              e.target.value = "";
            }}
          />
        </div>

        {/* Custom Audio Offset Slider when custom audio is active */}
        {audioSource === "custom" && customAudioFile && (
          <div className="clay-inset px-3.5 py-2 rounded-2xl flex flex-wrap items-center gap-3 flex-1 lg:max-w-md">
            <span className="text-xs font-extrabold text-violet-600 dark:text-violet-300 truncate max-w-[140px]">
              🎵 {customAudioFile.name}
            </span>
            {maxCustomAudioStart > 0.1 ? (
              <div className="flex items-center gap-2 flex-1 min-w-[140px]">
                <span className="text-[11px] font-bold text-[var(--text-muted)] shrink-0">
                  Start @{customAudioStart.toFixed(1)}s
                </span>
                <input
                  type="range"
                  min={0}
                  max={maxCustomAudioStart}
                  step={0.1}
                  value={Math.min(customAudioStart, maxCustomAudioStart)}
                  onChange={(e) =>
                    onCustomAudioStartChange(parseFloat(e.target.value))
                  }
                  aria-label="Custom audio trim start offset"
                  className="w-full accent-violet-500 cursor-pointer"
                />
              </div>
            ) : (
              <span className="text-[11px] font-bold text-[var(--text-muted)]">
                Trimmed to {clipDuration.toFixed(1)}s clip
              </span>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
