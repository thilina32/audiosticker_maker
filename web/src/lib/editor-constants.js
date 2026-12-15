"use client";

export const STICKER_SIZE = 512;
export const MAX_CLIP_DURATION = 10;
export const MIN_CLIP_DURATION = 0.5;
export const WHATSAPP_WEBP_LIMIT_BYTES = 500 * 1024;

export const SHAPE_OPTIONS = [
  { id: "square", label: "Square", borderRadiusPct: 0 },
  { id: "round", label: "Rounded", borderRadiusPct: 0.14 },
  { id: "circle", label: "Circle", borderRadiusPct: 0.5 },
];

export const BORDER_SWATCHES = [
  "#ffffff",
  "#0f172a",
  "#25D366",
  "#7c3aed",
  "#fb7185",
  "#facc15",
  "#38bdf8",
];

export const TEXT_SWATCHES = [
  "#ffffff",
  "#0f172a",
  "#facc15",
  "#25D366",
  "#fb7185",
  "#38bdf8",
  "#a78bfa",
];

export const FONT_OPTIONS = [
  {
    id: "bangers",
    label: "Bangers",
    cssVar: "--font-bangers",
    fallback: "Impact, Arial Black, sans-serif",
    sample: "BOOM!",
  },
  {
    id: "anton",
    label: "Anton",
    cssVar: "--font-anton",
    fallback: "Impact, Arial Black, sans-serif",
    sample: "MEME",
  },
  {
    id: "fredoka",
    label: "Fredoka",
    cssVar: "--font-fredoka",
    fallback: "Nunito, sans-serif",
    sample: "Cute!",
  },
  {
    id: "marker",
    label: "Marker",
    cssVar: "--font-permanent-marker",
    fallback: "Comic Sans MS, cursive",
    sample: "Vibe",
  },
  {
    id: "pacifico",
    label: "Pacifico",
    cssVar: "--font-pacifico",
    fallback: "Brush Script MT, cursive",
    sample: "Chill",
  },
  {
    id: "mono",
    label: "Mono",
    cssVar: "--font-jetbrains-mono",
    fallback: "monospace",
    sample: "0xFF",
  },
];

export const AUDIO_PRESETS = [
  {
    id: "hq",
    label: "Clear (22 kHz • 16-bit)",
    sampleRate: 22050,
    channels: 1,
    bitDepth: 16,
  },
  {
    id: "balanced",
    label: "Balanced (16 kHz • 16-bit)",
    sampleRate: 16000,
    channels: 1,
    bitDepth: 16,
  },
  {
    id: "compact",
    label: "Compact (11 kHz • 16-bit)",
    sampleRate: 11025,
    channels: 1,
    bitDepth: 16,
  },
  {
    id: "tiny",
    label: "Ultra Small (8 kHz • 8-bit)",
    sampleRate: 8000,
    channels: 1,
    bitDepth: 8,
  },
];

export function getShapeBorderRadius(shapeId, size = STICKER_SIZE) {
  if (shapeId === "circle") return size / 2;
  if (shapeId === "round") return Math.round(size * 0.14);
  return 0;
}

export function drawStickerShapePath(ctx, x, y, width, height, radius) {
  const r = Math.max(0, Math.min(radius, Math.min(width, height) / 2));
  ctx.beginPath();
  if (r === 0) {
    ctx.rect(x, y, width, height);
    ctx.closePath();
    return;
  }
  if (r >= Math.min(width, height) / 2) {
    ctx.ellipse(
      x + width / 2,
      y + height / 2,
      width / 2,
      height / 2,
      0,
      0,
      Math.PI * 2
    );
    ctx.closePath();
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function resolveFontFamily(fontId) {
  const opt = FONT_OPTIONS.find((f) => f.id === fontId) || FONT_OPTIONS[0];
  if (typeof window !== "undefined") {
    const computed = getComputedStyle(document.documentElement)
      .getPropertyValue(opt.cssVar)
      .trim();
    if (computed) {
      return `${computed}, ${opt.fallback}`;
    }
  }
  return opt.fallback;
}

export function formatTimeSec(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return mins > 0 ? `${mins}:${rem.toFixed(1).padStart(4, "0")}` : `${rem.toFixed(1)}s`;
}

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function estimateWavSizeBytes(durationSec, sampleRate, channels, bitDepth) {
  const safeDur = Math.max(0.5, Math.min(MAX_CLIP_DURATION, durationSec || 1));
  return 44 + Math.round(safeDur * sampleRate * channels * (bitDepth / 8));
}
