"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  setPresetEditorSession,
  setUploadedEditorSession,
} from "@/lib/local-editor-session";

export function MediaUploader() {
  const router = useRouter();
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState("");
  const [busyMode, setBusyMode] = useState(""); // "" | "upload" | "demo" | "blank"

  const handleFile = async (file) => {
    if (!file) return;
    setError("");
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
      setError("Only image or video files are supported (MP4, WebM, PNG, JPG, GIF, WebP).");
      return;
    }

    setBusyMode("upload");
    try {
      await setUploadedEditorSession(file);
      router.push("/edit");
    } catch (err) {
      setError(err?.message || "Could not load file locally in browser.");
      setBusyMode("");
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const handleTryDemo = async () => {
    setError("");
    setBusyMode("demo");
    await setPresetEditorSession("demo");
    router.push("/edit");
  };

  const handleOpenBlankEditor = async () => {
    setError("");
    setBusyMode("blank");
    await setPresetEditorSession("blank");
    router.push("/edit");
  };

  return (
    <div id="uploader-box" className="w-full max-w-4xl mx-auto space-y-5">
      {/* Main Clay Uploader Card */}
      <div className="clay-card p-6 sm:p-8 relative overflow-hidden">
        {/* Decorative Floating Badges */}
        <div className="hidden sm:flex absolute -top-3 right-10 w-12 h-12 rounded-2xl clay-btn-coral items-center justify-center text-2xl animate-float-slow pointer-events-none opacity-90">
          🎬
        </div>
        <div className="hidden sm:flex absolute bottom-5 left-6 w-11 h-11 rounded-2xl clay-btn-sky items-center justify-center text-xl animate-float-reverse pointer-events-none opacity-90">
          🖼️
        </div>

        {/* Uploader Top Copy */}
        <p className="text-center text-sm sm:text-base font-bold text-[var(--text-secondary)] max-w-2xl mx-auto leading-relaxed mb-6">
          Upload any video from your device (or try a live demo), trim up to 10
          seconds, add meme captions or record your voice, and get an animated
          WhatsApp sticker (WebP 512×512) under 500 KB plus a separate WAV audio
          clip — <span className="text-emerald-600 dark:text-emerald-400 font-extrabold">100% private in your browser</span>.
        </p>

        {/* Animated Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          aria-label="Upload an image or video from your device"
          className={`clay-inset rounded-[28px] p-7 sm:p-10 border-2 border-dashed transition-all duration-300 cursor-pointer flex flex-col items-center justify-center text-center gap-4 ${
            isDragging
              ? "border-emerald-500 scale-[1.02] bg-emerald-500/10"
              : "border-indigo-300/60 dark:border-indigo-400/30 hover:border-emerald-400/80"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />

          {/* Bouncing Upload Icon */}
          <div
            className={`w-20 h-20 rounded-[28px] clay-btn-emerald flex items-center justify-center text-4xl transition-transform duration-300 ${
              isDragging ? "scale-110 animate-squish" : "animate-float-slow"
            }`}
          >
            {busyMode === "upload" ? "⚡" : "☁️"}
          </div>

          <div className="space-y-1.5">
            <h3 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
              {busyMode === "upload"
                ? "Opening Local Studio..."
                : isDragging
                ? "Drop Your Image or Video Here!"
                : "Drop Image or Video Here"}
            </h3>
            <p className="text-xs sm:text-sm font-bold text-[var(--text-muted)]">
              Supports MP4, WebM, MOV, GIF, PNG, JPG, WebP • Processed locally on your device
            </p>
          </div>

          {/* Upload & Live Demo Action Row */}
          <div
            className="flex flex-wrap items-center justify-center gap-3 pt-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={busyMode !== ""}
              onClick={() => inputRef.current?.click()}
              className="clay-btn-emerald px-6 py-3 rounded-full text-sm font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <span>📁</span>
              <span>Choose Image / Video</span>
            </button>

            <button
              type="button"
              disabled={busyMode !== ""}
              onClick={handleTryDemo}
              className="clay-btn-violet px-6 py-3 rounded-full text-sm font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <span>{busyMode === "demo" ? "⏳" : "✨"}</span>
              <span>{busyMode === "demo" ? "Loading Demo..." : "Try a Live Demo"}</span>
            </button>
          </div>

          {/* Format Feature Chips */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {["512×512 WebP", "Separate WAV Clip", "≤ 10s Trim", "Zero Uploads 🔒"].map(
              (chip) => (
                <span
                  key={chip}
                  className="clay-pill px-3 py-1 text-[11px] font-extrabold text-[var(--text-secondary)]"
                >
                  {chip}
                </span>
              )
            )}
          </div>
        </div>

        {error && (
          <div className="mt-4 px-4 py-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-center text-xs sm:text-sm font-bold text-rose-600 dark:text-rose-300">
            ⚠️ {error}
          </div>
        )}
      </div>

      {/* Button BELOW the uploader to enter Editor Interface without uploading */}
      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          disabled={busyMode !== ""}
          onClick={handleOpenBlankEditor}
          className="clay-pill px-6 py-3.5 text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2.5 cursor-pointer hover:text-emerald-600 dark:hover:text-emerald-400 disabled:opacity-60"
        >
          <span>🎛️</span>
          <span>
            {busyMode === "blank"
              ? "Opening Editor Studio..."
              : "Go to Editor Interface Without Uploading"}
          </span>
          <span>→</span>
        </button>
        <span className="text-[11px] font-bold text-[var(--text-muted)]">
          Jump straight into the local studio canvas with no file selected
        </span>
      </div>
    </div>
  );
}
