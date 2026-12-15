"use client";

import { useState } from "react";
import {
  AUDIO_PRESETS,
  BORDER_SWATCHES,
  FONT_OPTIONS,
  SHAPE_OPTIONS,
  TEXT_SWATCHES,
  WHATSAPP_WEBP_LIMIT_BYTES,
  estimateWavSizeBytes,
  formatBytes,
  resolveFontFamily,
} from "@/lib/editor-constants";

export function EditorSidebar({
  sourceType,
  shape,
  setShape,
  borderWidth,
  setBorderWidth,
  borderColor,
  setBorderColor,
  textLayers,
  selectedTextId,
  onSelectText,
  onAddTextLayer,
  onUpdateTextLayer,
  onDeleteTextLayer,
  fps,
  setFps,
  quality,
  setQuality,
  autoFit500Kb,
  setAutoFit500Kb,
  audioSource,
  audioSampleRate,
  setAudioSampleRate,
  audioChannels,
  setAudioChannels,
  audioBitDepth,
  setAudioBitDepth,
  clipDuration,
  isExporting,
  exportProgress,
  exportStatus,
  exportError,
  exportResult,
  isResultStale,
  onRenderExport,
  onDownloadWebp,
  onDownloadWav,
  onOpenWhatsAppModal,
}) {
  const [activeTab, setActiveTab] = useState("shape"); // "shape" | "text" | "compress"

  const selectedLayer =
    textLayers.find((l) => l.id === selectedTextId) || textLayers[0] || null;

  const estimatedWavBytes =
    audioSource === "none"
      ? 0
      : estimateWavSizeBytes(
          clipDuration,
          audioSampleRate,
          audioChannels,
          audioBitDepth
        );

  const webpSizeBytes = exportResult?.webpBlob?.size || 0;
  const wavSizeBytes = exportResult?.wavBlob?.size || 0;
  const isOverLimit = webpSizeBytes > WHATSAPP_WEBP_LIMIT_BYTES;

  return (
    <div className="clay-card p-5 sm:p-6 space-y-5">
      {/* Studio Control Tabs */}
      <div className="grid grid-cols-3 gap-2 clay-inset p-1.5 rounded-2xl">
        {[
          { id: "shape", label: "🎨 Shape" },
          { id: "text", label: "🔤 Text" },
          { id: "compress", label: "⚙️ Quality" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`py-2.5 px-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              activeTab === tab.id
                ? "clay-btn-violet text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SHAPE & BORDER */}
      {activeTab === "shape" && (
        <div className="space-y-5">
          {/* 3 Sticker Shapes */}
          <div className="space-y-2.5">
            <label className="block text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              Sticker Crop Shape
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {SHAPE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setShape(opt.id)}
                  className={`py-3 px-2 rounded-2xl text-xs font-extrabold flex flex-col items-center gap-2 cursor-pointer ${
                    shape === opt.id
                      ? "clay-btn-emerald text-white"
                      : "clay-pill text-[var(--text-secondary)]"
                  }`}
                >
                  <span
                    className={`w-7 h-7 border-[3px] ${
                      shape === opt.id
                        ? "border-white bg-white/20"
                        : "border-current opacity-80"
                    } ${
                      opt.id === "circle"
                        ? "rounded-full"
                        : opt.id === "round"
                        ? "rounded-lg"
                        : "rounded-none"
                    }`}
                  />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Border Thickness */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="border-thickness-slider"
                className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]"
              >
                Border Thickness
              </label>
              <span className="clay-inset px-2.5 py-0.5 rounded-full text-xs font-mono font-bold text-[var(--text-primary)]">
                {borderWidth} px
              </span>
            </div>
            <input
              id="border-thickness-slider"
              type="range"
              min={0}
              max={20}
              step={1}
              value={borderWidth}
              onChange={(e) => setBorderWidth(parseInt(e.target.value, 10))}
              className="w-full accent-emerald-500 cursor-pointer"
            />
          </div>

          {/* Border Color Picker & Swatches */}
          <div className="space-y-2.5">
            <label className="block text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              Border Color
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              <label
                className="w-10 h-10 rounded-full border-2 border-white shadow-md cursor-pointer overflow-hidden shrink-0"
                style={{ backgroundColor: borderColor }}
                title="Custom border color"
              >
                <input
                  type="color"
                  value={borderColor}
                  onChange={(e) => setBorderColor(e.target.value)}
                  aria-label="Pick border color"
                  className="opacity-0 w-full h-full cursor-pointer"
                />
              </label>
              {BORDER_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setBorderColor(swatch)}
                  aria-label={`Set border color ${swatch}`}
                  className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${
                    borderColor.toLowerCase() === swatch.toLowerCase()
                      ? "scale-110 ring-2 ring-emerald-400 border-white"
                      : "border-white/70 hover:scale-105"
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TEXT OVERLAY LAYER */}
      {activeTab === "text" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              Text Layers ({textLayers.length})
            </span>
            <button
              type="button"
              onClick={onAddTextLayer}
              className="clay-btn-emerald px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer"
            >
              + Add Text
            </button>
          </div>

          {/* Layer Pills */}
          {textLayers.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {textLayers.map((layer, idx) => (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => onSelectText(layer.id)}
                  className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer truncate max-w-[140px] ${
                    selectedLayer?.id === layer.id
                      ? "clay-btn-violet text-white"
                      : "clay-pill text-[var(--text-secondary)]"
                  }`}
                >
                  #{idx + 1} {layer.text || "Text"}
                </button>
              ))}
            </div>
          )}

          {selectedLayer ? (
            <div className="space-y-4">
              {/* Text Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="text-overlay-input"
                    className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]"
                  >
                    Caption Text
                  </label>
                  <button
                    type="button"
                    onClick={() => onDeleteTextLayer(selectedLayer.id)}
                    className="text-xs font-extrabold text-rose-500 hover:text-rose-600 cursor-pointer"
                  >
                    🗑 Remove Layer
                  </button>
                </div>
                <textarea
                  id="text-overlay-input"
                  rows={2}
                  maxLength={48}
                  value={selectedLayer.text}
                  onChange={(e) =>
                    onUpdateTextLayer(selectedLayer.id, { text: e.target.value })
                  }
                  placeholder="Type sticker text..."
                  className="w-full clay-inset px-3.5 py-2.5 rounded-2xl text-sm font-bold text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-violet-400 resize-none"
                />
              </div>

              {/* Font Family Selector */}
              <div className="space-y-1.5">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                  Font Family
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {FONT_OPTIONS.map((font) => (
                    <button
                      key={font.id}
                      type="button"
                      onClick={() =>
                        onUpdateTextLayer(selectedLayer.id, { fontId: font.id })
                      }
                      className={`py-2 px-2 rounded-xl text-center cursor-pointer transition-all ${
                        selectedLayer.fontId === font.id
                          ? "clay-btn-violet text-white"
                          : "clay-pill text-[var(--text-primary)]"
                      }`}
                    >
                      <div
                        className="text-sm font-bold leading-tight"
                        style={{ fontFamily: resolveFontFamily(font.id) }}
                      >
                        {font.sample}
                      </div>
                      <div className="text-[10px] font-bold opacity-80">
                        {font.label}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Text Color & Stroke */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                    Text Color
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label
                      className="w-8 h-8 rounded-full border-2 border-white shadow cursor-pointer overflow-hidden"
                      style={{ backgroundColor: selectedLayer.color }}
                    >
                      <input
                        type="color"
                        value={selectedLayer.color}
                        onChange={(e) =>
                          onUpdateTextLayer(selectedLayer.id, {
                            color: e.target.value,
                          })
                        }
                        aria-label="Pick text color"
                        className="opacity-0 w-full h-full cursor-pointer"
                      />
                    </label>
                    {TEXT_SWATCHES.slice(0, 5).map((sw) => (
                      <button
                        key={sw}
                        type="button"
                        onClick={() =>
                          onUpdateTextLayer(selectedLayer.id, { color: sw })
                        }
                        className={`w-6 h-6 rounded-full border cursor-pointer ${
                          selectedLayer.color.toLowerCase() === sw.toLowerCase()
                            ? "ring-2 ring-emerald-400 border-white scale-110"
                            : "border-white/70"
                        }`}
                        style={{ backgroundColor: sw }}
                        aria-label={`Text color ${sw}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                    Outline Color
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label
                      className="w-8 h-8 rounded-full border-2 border-white shadow cursor-pointer overflow-hidden"
                      style={{ backgroundColor: selectedLayer.strokeColor }}
                    >
                      <input
                        type="color"
                        value={selectedLayer.strokeColor}
                        onChange={(e) =>
                          onUpdateTextLayer(selectedLayer.id, {
                            strokeColor: e.target.value,
                          })
                        }
                        aria-label="Pick text outline color"
                        className="opacity-0 w-full h-full cursor-pointer"
                      />
                    </label>
                    {["#000000", "#ffffff", "#7c3aed", "#e11d48"].map((sw) => (
                      <button
                        key={sw}
                        type="button"
                        onClick={() =>
                          onUpdateTextLayer(selectedLayer.id, { strokeColor: sw })
                        }
                        className={`w-6 h-6 rounded-full border cursor-pointer ${
                          selectedLayer.strokeColor.toLowerCase() === sw
                            ? "ring-2 ring-emerald-400 border-white scale-110"
                            : "border-white/70"
                        }`}
                        style={{ backgroundColor: sw }}
                        aria-label={`Outline color ${sw}`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Stroke Width, Scale & Rotate Sliders */}
              <div className="space-y-2.5 clay-inset p-3.5 rounded-2xl">
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-extrabold text-[var(--text-muted)] w-16">
                    Outline
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={0.5}
                    value={selectedLayer.strokeWidth}
                    onChange={(e) =>
                      onUpdateTextLayer(selectedLayer.id, {
                        strokeWidth: parseFloat(e.target.value),
                      })
                    }
                    aria-label="Text outline thickness"
                    className="flex-1 accent-violet-500 cursor-pointer"
                  />
                  <span className="text-[11px] font-mono font-bold w-10 text-right">
                    {selectedLayer.strokeWidth}px
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-extrabold text-[var(--text-muted)] w-16">
                    Size
                  </span>
                  <input
                    type="range"
                    min={0.35}
                    max={3}
                    step={0.05}
                    value={selectedLayer.scale}
                    onChange={(e) =>
                      onUpdateTextLayer(selectedLayer.id, {
                        scale: parseFloat(e.target.value),
                      })
                    }
                    aria-label="Text size"
                    className="flex-1 accent-emerald-500 cursor-pointer"
                  />
                  <span className="text-[11px] font-mono font-bold w-10 text-right">
                    {selectedLayer.scale.toFixed(1)}×
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-extrabold text-[var(--text-muted)] w-16">
                    Rotate
                  </span>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={1}
                    value={selectedLayer.rotation}
                    onChange={(e) =>
                      onUpdateTextLayer(selectedLayer.id, {
                        rotation: parseInt(e.target.value, 10),
                      })
                    }
                    aria-label="Text rotation"
                    className="flex-1 accent-sky-500 cursor-pointer"
                  />
                  <span className="text-[11px] font-mono font-bold w-10 text-right">
                    {selectedLayer.rotation}°
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="clay-inset p-5 rounded-2xl text-center space-y-2">
              <p className="text-xs font-bold text-[var(--text-secondary)]">
                No text layers yet. Add meme captions or labels and drag, rotate, or pinch-resize them directly on the canvas!
              </p>
              <button
                type="button"
                onClick={onAddTextLayer}
                className="clay-btn-violet px-4 py-2 rounded-full text-xs font-extrabold cursor-pointer"
              >
                + Insert Text Layer
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CLIENT-SIDE COMPRESSION & QUALITY */}
      {activeTab === "compress" && (
        <div className="space-y-4">
          {/* Video FPS */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="fps-slider"
                className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]"
              >
                Video Frame Rate (FPS)
              </label>
              <span className="clay-inset px-2.5 py-0.5 rounded-full text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {fps} FPS
              </span>
            </div>
            <input
              id="fps-slider"
              type="range"
              min={8}
              max={24}
              step={1}
              value={fps}
              onChange={(e) => setFps(parseInt(e.target.value, 10))}
              className="w-full accent-emerald-500 cursor-pointer"
            />
            <p className="text-[11px] font-bold text-[var(--text-muted)]">
              Default 12 FPS balances smooth motion and WhatsApp&apos;s 500 KB limit.
            </p>
          </div>

          {/* WebP Video Quality */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="quality-slider"
                className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]"
              >
                WebP Video Quality
              </label>
              <span className="clay-inset px-2.5 py-0.5 rounded-full text-xs font-mono font-bold text-violet-600 dark:text-violet-300">
                {quality}%
              </span>
            </div>
            <input
              id="quality-slider"
              type="range"
              min={10}
              max={95}
              step={1}
              value={quality}
              onChange={(e) => setQuality(parseInt(e.target.value, 10))}
              className="w-full accent-violet-500 cursor-pointer"
            />
          </div>

          {/* Auto-fit under 500 KB */}
          <label className="clay-inset px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <div className="text-xs font-extrabold text-[var(--text-primary)]">
                Auto-Fit Under 500 KB
              </div>
              <div className="text-[11px] font-bold text-[var(--text-muted)]">
                Automatically lowers quality if WebP exceeds WhatsApp limit
              </div>
            </div>
            <input
              type="checkbox"
              checked={autoFit500Kb}
              onChange={(e) => setAutoFit500Kb(e.target.checked)}
              className="w-5 h-5 accent-emerald-500 cursor-pointer"
            />
          </label>

          {/* Audio WAV Size Reduction */}
          <div className="clay-inset p-3.5 rounded-2xl space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
                WAV Audio Compression
              </span>
              <span className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {audioSource === "none"
                  ? "Muted"
                  : `Est. ~${formatBytes(estimatedWavBytes)}`}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {AUDIO_PRESETS.map((preset) => {
                const active =
                  audioSampleRate === preset.sampleRate &&
                  audioBitDepth === preset.bitDepth &&
                  audioChannels === preset.channels;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setAudioSampleRate(preset.sampleRate);
                      setAudioBitDepth(preset.bitDepth);
                      setAudioChannels(preset.channels);
                    }}
                    className={`px-2.5 py-2 rounded-xl text-[11px] font-extrabold text-left cursor-pointer ${
                      active
                        ? "clay-btn-sky text-white"
                        : "clay-card-soft text-[var(--text-secondary)]"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <label
                  htmlFor="wav-rate-select"
                  className="block text-[10px] font-extrabold uppercase text-[var(--text-muted)] mb-1"
                >
                  Sample Rate
                </label>
                <select
                  id="wav-rate-select"
                  value={audioSampleRate}
                  onChange={(e) => setAudioSampleRate(parseInt(e.target.value, 10))}
                  className="w-full clay-card-soft px-2.5 py-1.5 rounded-xl text-xs font-bold text-[var(--text-primary)] outline-none cursor-pointer"
                >
                  <option value={8000}>8,000 Hz (Smallest)</option>
                  <option value={11025}>11,025 Hz</option>
                  <option value={16000}>16,000 Hz</option>
                  <option value={22050}>22,050 Hz</option>
                  <option value={44100}>44,100 Hz (Max)</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="wav-depth-select"
                  className="block text-[10px] font-extrabold uppercase text-[var(--text-muted)] mb-1"
                >
                  PCM Format
                </label>
                <select
                  id="wav-depth-select"
                  value={`${audioBitDepth}-${audioChannels}`}
                  onChange={(e) => {
                    const [bits, ch] = e.target.value.split("-").map(Number);
                    setAudioBitDepth(bits);
                    setAudioChannels(ch);
                  }}
                  className="w-full clay-card-soft px-2.5 py-1.5 rounded-xl text-xs font-bold text-[var(--text-primary)] outline-none cursor-pointer"
                >
                  <option value="16-1">16-bit Mono</option>
                  <option value="8-1">8-bit Mono (50% Smaller)</option>
                  <option value="16-2">16-bit Stereo</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ALWAYS-VISIBLE EXPORT & ACTION BUTTONS */}
      <div className="pt-3 border-t border-[var(--clay-border)] space-y-3">
        {/* FFmpeg Progress / Status */}
        {isExporting && (
          <div className="clay-inset p-3 rounded-2xl space-y-1.5">
            <div className="flex items-center justify-between text-xs font-extrabold text-[var(--text-primary)]">
              <span className="truncate">{exportStatus || "Processing with FFmpeg WASM..."}</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">
                {Math.round(exportProgress * 100)}%
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-violet-500 transition-all duration-200"
                style={{ width: `${Math.max(5, Math.round(exportProgress * 100))}%` }}
              />
            </div>
          </div>
        )}

        {exportError && (
          <div className="px-3.5 py-2.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-xs font-bold text-rose-600 dark:text-rose-300">
            ⚠️ {exportError}
          </div>
        )}

        {/* Output Size Summary */}
        {exportResult && (
          <div className="clay-inset px-3.5 py-2.5 rounded-2xl flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded-full font-extrabold ${
                  isOverLimit
                    ? "bg-amber-500/20 text-amber-600 dark:text-amber-300"
                    : "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                }`}
              >
                WebP: {formatBytes(webpSizeBytes)} {isOverLimit ? "(>500KB)" : "✓ <500KB"}
              </span>
              {exportResult.wavBlob && (
                <span className="px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-600 dark:text-violet-300 font-extrabold">
                  WAV: {formatBytes(wavSizeBytes)}
                </span>
              )}
            </div>
            {isResultStale && (
              <button
                type="button"
                onClick={onRenderExport}
                disabled={isExporting || sourceType === "empty"}
                className="text-[11px] font-extrabold text-amber-600 dark:text-amber-300 underline cursor-pointer"
              >
                ↻ Re-render edits
              </button>
            )}
          </div>
        )}

        {exportResult?.audioWarning && (
          <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] font-bold text-amber-700 dark:text-amber-300">
            ℹ️ {exportResult.audioWarning}
          </div>
        )}

        {/* Render / Download Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={isExporting || sourceType === "empty"}
            onClick={onDownloadWebp}
            className="clay-btn-emerald px-4 py-3 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <span>🖼️</span>
            <span>Download WebP</span>
          </button>

          <button
            type="button"
            disabled={isExporting || sourceType === "empty" || audioSource === "none"}
            onClick={onDownloadWav}
            className="clay-btn-violet px-4 py-3 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <span>🎵</span>
            <span>Download WAV</span>
          </button>
        </div>

        {/* Optional Explicit Render Preview Trigger */}
        <button
          type="button"
          disabled={isExporting || sourceType === "empty"}
          onClick={onRenderExport}
          className="w-full clay-pill py-2.5 px-4 text-xs font-extrabold text-[var(--text-secondary)] cursor-pointer disabled:opacity-50"
        >
          {isExporting
            ? "⏳ Encoding via FFmpeg WASM..."
            : exportResult && !isResultStale
            ? "✅ Rendered & Ready — Click to Re-encode"
            : "⚡ Build 512×512 WebP + WAV Preview"}
        </button>

        {/* Prominent WhatsApp Send Button */}
        <button
          type="button"
          disabled={isExporting || sourceType === "empty"}
          onClick={onOpenWhatsAppModal}
          className="w-full clay-btn-whatsapp px-5 py-3.5 rounded-full text-sm sm:text-base font-extrabold flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
        >
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            className="w-5 h-5 shrink-0"
            aria-hidden="true"
          >
            <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.01c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.26-4.8-4.2-4.95-4.4-.14-.2-1.18-1.57-1.18-2.99 0-1.42.74-2.12 1.01-2.41.26-.29.57-.36.76-.36.19 0 .38 0 .55.01.18.01.42-.07.66.5.24.58.82 2 .89 2.15.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.29.76 1.25 1.63 2.02 1.12 1 2.06 1.31 2.36 1.46.3.15.47.12.64-.08.17-.2.74-.86.94-1.15.2-.29.4-.24.67-.15.27.1 1.72.81 2.01.96.3.15.49.22.56.34.08.12.08.7-.16 1.38z" />
          </svg>
          <span>Send to WhatsApp</span>
        </button>
      </div>
    </div>
  );
}
