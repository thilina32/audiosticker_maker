"use client";

import { buildSampleBuffer, generateStickerWavArrayBuffer } from "./sticker-audio";

let activeCtx = null;
let activeTimer = null;
let activeOnEnd = null;

export function stopStickerAudio() {
  if (activeTimer) {
    clearTimeout(activeTimer);
    activeTimer = null;
  }
  if (activeCtx) {
    try {
      activeCtx.close();
    } catch {
      // Ignore already closed AudioContext
    }
    activeCtx = null;
  }
  if (activeOnEnd) {
    const cb = activeOnEnd;
    activeOnEnd = null;
    cb();
  }
}

export async function playStickerAudio(sticker, onEnd) {
  stopStickerAudio();
  if (!sticker?.hasSound || typeof window === "undefined") {
    onEnd?.();
    return;
  }

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    onEnd?.();
    return;
  }

  const ctx = new AudioCtx();
  activeCtx = ctx;
  activeOnEnd = onEnd || null;

  const durationSec = Math.max(0.9, Math.min(3.5, sticker.durationSec || 1.6));
  const sampleRate = 22050;
  const samples = buildSampleBuffer(sticker.soundPreset || "chime", sampleRate, durationSec);
  const buffer = ctx.createBuffer(1, samples.length, sampleRate);
  buffer.copyToChannel(samples, 0);

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();

  activeTimer = setTimeout(() => {
    stopStickerAudio();
  }, durationSec * 1000 + 80);
}

export function createStickerWavBlob(sticker) {
  const buffer = generateStickerWavArrayBuffer(sticker);
  if (!buffer) return null;
  return new Blob([buffer], { type: "audio/wav" });
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

export function downloadStickerWav(sticker) {
  const wavBlob = createStickerWavBlob(sticker);
  if (!wavBlob) return false;
  triggerDownload(wavBlob, `audiosticker-${sticker.id}.wav`);
  return true;
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export async function createStickerWebpBlob(sticker) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, 512, 512);

  // Outer sticker white border (WhatsApp sticker style)
  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.25)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  drawRoundedRect(ctx, 36, 36, 440, 440, 128);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  // Inner clay gradient fill
  drawRoundedRect(ctx, 54, 54, 404, 404, 112);
  const grad = ctx.createLinearGradient(54, 54, 458, 458);
  grad.addColorStop(0, sticker.bgFrom || "#60a5fa");
  grad.addColorStop(1, sticker.bgTo || "#8b5cf6");
  ctx.fillStyle = grad;
  ctx.fill();

  // Soft glossy highlight
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.ellipse(256, 128, 150, 52, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  // Emoji centerpiece
  ctx.font = "190px Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(sticker.emoji || "🎵", 256, 224);

  // Meme caption pill
  drawRoundedRect(ctx, 84, 344, 344, 78, 36);
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();

  ctx.font = "900 38px Arial, sans-serif";
  ctx.fillStyle = sticker.accent || "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(sticker.caption || sticker.title.toUpperCase(), 256, 385, 310);

  return new Promise((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/webp", 0.92)
  );
}

export async function downloadStickerWebp(sticker) {
  const blob = await createStickerWebpBlob(sticker);
  if (!blob) return false;
  triggerDownload(blob, `audiosticker-${sticker.id}.webp`);
  return true;
}
