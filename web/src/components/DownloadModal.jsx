"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import {
  downloadStickerWav,
  downloadStickerWebp,
  getMediaProxyUrl,
} from "@/lib/media-generator";

export function DownloadModal({ sticker, onClose, onDownloaded }) {
  const [webpBusy, setWebpBusy] = useState(false);
  const [wavBusy, setWavBusy] = useState(false);
  const [webpDone, setWebpDone] = useState(false);
  const [wavDone, setWavDone] = useState(false);
  const [error, setError] = useState("");
  const [imgStage, setImgStage] = useState("direct");

  if (!sticker || typeof document === "undefined") return null;

  const canDownloadAudio = Boolean(sticker.hasSound && sticker.audioUrl);

  const trackDownload = () => {
    onDownloaded?.(sticker.id);
    fetch(`/api/stickers/${encodeURIComponent(sticker.id)}/download`, {
      method: "POST",
    }).catch(() => {});
  };

  const handleDownloadWebp = async () => {
    setError("");
    setWebpBusy(true);
    try {
      await downloadStickerWebp(sticker);
      setWebpDone(true);
      trackDownload();
      setTimeout(() => setWebpDone(false), 2500);
    } catch (err) {
      setError(err?.message || "Failed to download WebP sticker.");
    } finally {
      setWebpBusy(false);
    }
  };

  const handleDownloadWav = async () => {
    setError("");
    setWavBusy(true);
    try {
      await downloadStickerWav(sticker);
      setWavDone(true);
      trackDownload();
      setTimeout(() => setWavDone(false), 2500);
    } catch (err) {
      setError(err?.message || "Failed to convert OGG audio to WAV.");
    } finally {
      setWavBusy(false);
    }
  };

  const resolvedImgSrc =
    imgStage === "direct"
      ? sticker.stickerUrl
      : imgStage === "proxy"
      ? getMediaProxyUrl(sticker.stickerUrl)
      : null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-modal-title"
    >
      <div
        className="clay-card max-w-md w-full p-6 sm:p-7 space-y-5 animate-modal-pop my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-16 h-16 rounded-2xl sticker-checkerboard p-1 flex items-center justify-center shadow-md shrink-0 overflow-hidden">
              {resolvedImgSrc ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={resolvedImgSrc}
                  alt={sticker.title}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setImgStage((prev) =>
                      prev === "direct" ? "proxy" : "error"
                    )
                  }
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="text-2xl">🖼️</span>
              )}
            </div>
            <div>
              <h3
                id="download-modal-title"
                className="font-display text-xl font-bold text-[var(--text-primary)]"
              >
                Download Sticker #{sticker.id}
              </h3>
              <p className="text-xs font-bold text-[var(--text-secondary)]">
                {sticker.title} • {sticker.fileSizeKb} KB • {sticker.downloads}{" "}
                downloads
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
            disabled={webpBusy || !sticker.stickerUrl}
            onClick={handleDownloadWebp}
            className="w-full clay-btn-emerald px-5 py-3.5 rounded-2xl font-extrabold text-sm flex items-center justify-between cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <span className="flex items-center gap-2.5">
              <span className="text-lg">🖼️</span>
              <span>
                {webpBusy ? "Downloading WebP..." : "Download Sticker (WebP)"}
              </span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/25 text-xs">
              {webpDone ? "Downloaded ✓" : `${sticker.fileSizeKb} KB`}
            </span>
          </button>

          {canDownloadAudio ? (
            <button
              type="button"
              disabled={wavBusy}
              onClick={handleDownloadWav}
              className="w-full clay-btn-violet px-5 py-3.5 rounded-2xl font-extrabold text-sm flex items-center justify-between cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <span className="flex items-center gap-2.5">
                <span className="text-lg">🎵</span>
                <span>
                  {wavBusy
                    ? "Converting OGG → WAV..."
                    : "Download Audio (WAV)"}
                </span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/25 text-xs">
                {wavDone
                  ? "Downloaded ✓"
                  : sticker.durationSec > 0
                  ? `${sticker.durationSec}s WAV`
                  : "WAV"}
              </span>
            </button>
          ) : (
            <div className="clay-inset px-4 py-3 rounded-2xl text-xs font-bold text-[var(--text-muted)] flex items-center justify-between">
              <span>🔇 Silent Sticker — No separate audio clip</span>
              <span>WebP Only</span>
            </div>
          )}

          {sticker.shareUrl && (
            <a
              href={sticker.shareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full clay-btn-whatsapp px-5 py-3.5 rounded-2xl font-extrabold text-sm flex items-center justify-between"
            >
              <span className="flex items-center gap-2.5">
                <span className="text-lg">📲</span>
                <span>Add to WhatsApp</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/25 text-xs">
                Open Link ↗
              </span>
            </a>
          )}
        </div>

        {error && (
          <div className="px-4 py-2.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-xs font-bold text-rose-600 dark:text-rose-300">
            ⚠️ {error}
          </div>
        )}

        {/* WhatsApp Create Sticker Instructions */}
        <div className="clay-inset p-4 rounded-2xl space-y-2 border border-emerald-500/25">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <span>📲</span>
            <span>Add to WhatsApp Stickers</span>
          </div>
          <p className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)] leading-relaxed">
            Click{" "}
            <strong className="text-[var(--text-primary)]">
              Add to WhatsApp
            </strong>{" "}
            to open it directly in the WhatsApp channel, or import the
            downloaded{" "}
            <strong className="text-[var(--text-primary)]">.webp</strong>
            {canDownloadAudio
              ? " and converted .wav audio clip!"
              : " sticker!"}
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
}
