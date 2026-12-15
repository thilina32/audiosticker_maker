"use client";

import Link from "next/link";
import { useState } from "react";

export function StickerCard({
  sticker,
  isPlaying = false,
  onToggleSound,
  onOpenDownload,
  onOpenSend,
  isHighlighted = false,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyLink = async () => {
    const sharePath = `/sticker?stid=${sticker.id}`;
    const fullUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${sharePath}`
        : sharePath;
    try {
      await navigator.clipboard.writeText(fullUrl);
    } catch {
      // Fallback copy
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

  const animClass = !sticker.isAnimated
    ? ""
    : isPlaying
    ? "animate-squish"
    : sticker.animType === "hop"
    ? "animate-sticker-hop"
    : sticker.animType === "wobble"
    ? "animate-sticker-wobble"
    : sticker.animType === "shake"
    ? "animate-float-reverse"
    : "animate-float-slow";

  return (
    <article
      id={`sticker-card-${sticker.id}`}
      className={`clay-card p-4 sm:p-5 flex flex-col justify-between gap-4 relative group hover:-translate-y-1.5 ${
        isHighlighted ? "featured-sticker-highlight" : ""
      }`}
    >
      {/* Featured Shared Ribbon */}
      {isHighlighted && (
        <div className=" -top-3 left-1/2 -translate-x-1/2 absolute z-20 px-3.5 py-1 rounded-full clay-btn-emerald text-[11px] font-extrabold tracking-wide whitespace-nowrap shadow-lg flex items-center gap-1.5">
          <span>✨</span>
          <span>Shared Sticker #{sticker.id}</span>
        </div>
      )}

      {/* Top Media Preview Box */}
      <div className="relative clay-inset p-3.5 rounded-[24px] flex flex-col items-center justify-center min-h-[210px] overflow-hidden">
        {/* Top Action Overlay: Voice On/Off + Copy Link */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between z-10 gap-2">
          {sticker.hasSound ? (
            <button
              type="button"
              onClick={() => onToggleSound?.(sticker)}
              aria-label={isPlaying ? "Turn sound off" : "Turn sound on"}
              title={isPlaying ? "Sound ON (Click to stop)" : "Play sticker sound"}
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
                  <span>ON</span>
                </>
              ) : (
                <>
                  <span>🔊</span>
                  <span>Sound</span>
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

        {/* Sticker Artwork */}
        <div
          onClick={() => sticker.hasSound && onToggleSound?.(sticker)}
          className={`mt-5 relative w-36 h-36 rounded-[36px] p-1.5 bg-white shadow-xl flex flex-col items-center justify-center select-none ${
            sticker.hasSound ? "cursor-pointer" : ""
          } ${animClass}`}
        >
          <div
            className="w-full h-full rounded-[30px] flex flex-col items-center justify-center relative overflow-hidden p-2"
            style={{
              background: `linear-gradient(145deg, ${sticker.bgFrom}, ${sticker.bgTo})`,
            }}
          >
            {/* Glossy clay shine */}
            <div className="absolute top-1.5 left-4 right-4 h-5 rounded-full bg-white/30 blur-[1px]" />
            <span className="text-5xl drop-shadow-md leading-none mb-1.5">
              {sticker.emoji}
            </span>
            <span
              className="px-2 py-0.5 rounded-full bg-slate-900/75 border border-white/80 text-[10px] font-black tracking-wide text-center max-w-full truncate"
              style={{ color: sticker.accent }}
            >
              {sticker.caption}
            </span>
          </div>
        </div>

        {/* Bottom Metadata Pill inside Preview */}
        <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-muted)]">
          <span className="px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10">
            #{sticker.id}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10">
            {sticker.isAnimated ? "🎞️ Animated" : "🖼️ Static"}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10">
            {sticker.fileSizeKb} KB
          </span>
        </div>
      </div>

      {/* Title & Tags */}
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-base sm:text-lg font-bold text-[var(--text-primary)] leading-snug line-clamp-1">
            {sticker.title}
          </h3>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {sticker.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold clay-inset text-[var(--text-secondary)]"
            >
              #{tag}
            </span>
          ))}
        </div>
      </div>

      {/* Action Buttons: Download + Send to WhatsApp + More */}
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

          <button
            type="button"
            onClick={() => onOpenSend?.(sticker)}
            className="clay-btn-emerald px-3 py-2.5 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>💬</span>
            <span>Send WA</span>
          </button>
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
