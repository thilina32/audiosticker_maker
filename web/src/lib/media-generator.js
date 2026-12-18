"use client";

import { getFFmpeg } from "./ffmpeg-client";

let activeAudio = null;
let activeOnEnd = null;

export function getMediaProxyUrl(url) {
  if (!url) return "";
  return `/api/media?url=${encodeURIComponent(url)}`;
}

export function stopStickerAudio() {
  if (activeAudio) {
    try {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.pause();
      activeAudio.src = "";
    } catch {
      // Ignore cleanup errors
    }
    activeAudio = null;
  }
  if (activeOnEnd) {
    const cb = activeOnEnd;
    activeOnEnd = null;
    cb();
  }
}

function startAudioElement(src, onEnd, fallbackSrc = null) {
  const audio = new Audio(src);
  audio.preload = "auto";
  activeAudio = audio;
  activeOnEnd = onEnd || null;

  let retriedFallback = false;

  audio.onended = () => {
    if (activeAudio === audio) {
      stopStickerAudio();
    }
  };

  audio.onerror = () => {
    if (activeAudio !== audio) return;
    if (!retriedFallback && fallbackSrc) {
      retriedFallback = true;
      audio.src = fallbackSrc;
      audio.play().catch(() => {
        if (activeAudio === audio) stopStickerAudio();
      });
      return;
    }
    stopStickerAudio();
  };

  audio.play().catch(() => {
    if (activeAudio !== audio) return;
    if (!retriedFallback && fallbackSrc) {
      retriedFallback = true;
      audio.src = fallbackSrc;
      audio.play().catch(() => {
        if (activeAudio === audio) stopStickerAudio();
      });
      return;
    }
    stopStickerAudio();
  });
}

/**
 * Plays the sticker's OGG audioUrl in the UI, falling back to /api/media proxy if needed.
 */
export function playStickerAudio(sticker, onEnd) {
  stopStickerAudio();
  if (!sticker?.hasSound || !sticker?.audioUrl || typeof window === "undefined") {
    onEnd?.();
    return;
  }

  const proxyUrl = getMediaProxyUrl(sticker.audioUrl);
  startAudioElement(sticker.audioUrl, onEnd, proxyUrl);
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

function encodeAudioBufferToWavBlob(audioBuffer) {
  const numChannels = Math.min(2, audioBuffer.numberOfChannels || 1);
  const sampleRate = audioBuffer.sampleRate || 48000;
  const length = audioBuffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataLength = length * blockAlign;

  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataLength, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataLength, true);

  const channels = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(audioBuffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(
        offset,
        sample < 0 ? sample * 0x8000 : sample * 0x7fff,
        true
      );
      offset += 2;
    }
  }

  return new Blob([buffer], { type: "audio/wav" });
}

async function decodeOggBufferWithWebAudio(arrayBuffer) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    throw new Error("Web Audio API is unavailable in this browser.");
  }

  const ctx = new AudioCtx();
  try {
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    return encodeAudioBufferToWavBlob(audioBuffer);
  } finally {
    ctx.close().catch(() => {});
  }
}

async function convertOggBufferWithFFmpeg(arrayBuffer) {
  const ffmpeg = await getFFmpeg();
  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const inName = `sticker_${suffix}.ogg`;
  const outName = `sticker_${suffix}.wav`;

  try {
    await ffmpeg.writeFile(inName, new Uint8Array(arrayBuffer));
    const exitCode = await ffmpeg.exec([
      "-y",
      "-i",
      inName,
      "-vn",
      "-ac",
      "1",
      "-ar",
      "22050",
      "-c:a",
      "pcm_s16le",
      outName,
    ]);
    if (exitCode !== 0) {
      throw new Error(`FFmpeg conversion failed (code ${exitCode}).`);
    }
    const wavBytes = await ffmpeg.readFile(outName);
    return new Blob([wavBytes.buffer], { type: "audio/wav" });
  } finally {
    await Promise.allSettled([
      ffmpeg.deleteFile(inName),
      ffmpeg.deleteFile(outName),
    ]);
  }
}

/**
 * Downloads the sticker's WebP file via the media proxy.
 */
export async function downloadStickerWebp(sticker) {
  if (!sticker?.stickerUrl) {
    throw new Error("Sticker WebP URL is missing.");
  }
  const res = await fetch(getMediaProxyUrl(sticker.stickerUrl));
  if (!res.ok) {
    throw new Error(`Failed to fetch sticker WebP (${res.status}).`);
  }
  const blob = await res.blob();
  const webpBlob =
    blob.type === "image/webp"
      ? blob
      : new Blob([blob], { type: "image/webp" });
  triggerDownload(webpBlob, `audiosticker-${sticker.id}.webp`);
  return true;
}

/**
 * Fetches the sticker's OGG audio, converts it to WAV in-browser, and triggers download.
 */
export async function downloadStickerWav(sticker) {
  if (!sticker?.hasSound || !sticker?.audioUrl) {
    throw new Error("Sticker audio URL is missing.");
  }

  const res = await fetch(getMediaProxyUrl(sticker.audioUrl));
  if (!res.ok) {
    throw new Error(`Failed to fetch sticker audio (${res.status}).`);
  }

  const arrayBuffer = await res.arrayBuffer();
  let wavBlob;
  try {
    wavBlob = await decodeOggBufferWithWebAudio(arrayBuffer);
  } catch {
    wavBlob = await convertOggBufferWithFFmpeg(arrayBuffer);
  }

  triggerDownload(wavBlob, `audiosticker-${sticker.id}.wav`);
  return true;
}
