"use client";

import { useState } from "react";
import { downloadStickerWav, downloadStickerWebp } from "@/lib/media-generator";

export function DownloadModal({ sticker, onClose }) {
  const [webpDone, setWebpDone] = useState(false);
  const [wavDone, setWavDone] = useState(false);

  if (!sticker) return null;

  const handleDownloadWebp = async () => {
    const ok = await downloadStickerWebp(sticker);
    if (ok) {
      setWebpDone(true);
      setTimeout(() => setWebpDone(false), 2500);
    }
  };

  const handleDownloadWav = () => {
    const ok = downloadStickerWav(sticker);
    if (ok) {
      setWavDone(true);
      setTimeout(() => setWavDone(false), 2500);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-modal-title"
    >
      <div
        className="clay-card max-w-md w-full p-6 sm:p-7 space-y-5 animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shadow-md shrink-0"
              style={{
                background: `linear-gradient(145deg, ${sticker.bgFrom}, ${sticker.bgTo})`,
              }}
            >
              {sticker.emoji}
            </div>
            <div>
              <h3
                id="download-modal-title"
                className="font-display text-xl font-bold text-[var(--text-primary)]"
              >
                Download Sticker #{sticker.id}
              </h3>
              <p className="text-xs font-bold text-[var(--text-secondary)]">
                {sticker.title} • 512×512 ({sticker.fileSizeKb} KB)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close download modal"
            className="clay-pill w-9 h-9 flex items-center justify-center text-sm font-bold cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Download Buttons */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleDownloadWebp}
            className="w-full clay-btn-emerald px-5 py-3.5 rounded-2xl font-extrabold text-sm flex items-center justify-between cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <span className="text-lg">🖼️</span>
              <span>Download WebP (512×512)</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/25 text-xs">
              {webpDone ? "Downloaded ✓" : `${sticker.fileSizeKb} KB`}
            </span>
          </button>

          {sticker.hasSound ? (
            <button
              type="button"
              onClick={handleDownloadWav}
              className="w-full clay-btn-violet px-5 py-3.5 rounded-2xl font-extrabold text-sm flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <span className="text-lg">🎵</span>
                <span>Download Audio (WAV)</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/25 text-xs">
                {wavDone ? "Downloaded ✓" : `${sticker.durationSec}s WAV`}
              </span>
            </button>
          ) : (
            <div className="clay-inset px-4 py-3 rounded-2xl text-xs font-bold text-[var(--text-muted)] flex items-center justify-between">
              <span>🔇 Silent Sticker — No separate audio clip</span>
              <span>WebP Only</span>
            </div>
          )}
        </div>

        {/* WhatsApp Create Sticker Instructions */}
        <div className="clay-inset p-4 rounded-2xl space-y-2 border border-emerald-500/25">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <span>📲</span>
            <span>Add to WhatsApp Stickers</span>
          </div>
          <p className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)] leading-relaxed">
            Open <strong className="text-[var(--text-primary)]">WhatsApp → Stickers → Create Sticker (+)</strong>,
            select the downloaded <strong className="text-[var(--text-primary)]">.webp</strong> file to add it to
            your sticker tray{sticker.hasSound ? ", and send the matching .wav audio clip right with it for full sound reaction!" : "!"}
          </p>
        </div>
      </div>
    </div>
  );
}
