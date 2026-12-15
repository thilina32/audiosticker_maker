"use client";

import { fetchFile, toBlobURL } from "@ffmpeg/util";
import {
  STICKER_SIZE,
  WHATSAPP_WEBP_LIMIT_BYTES,
  drawStickerShapePath,
  getShapeBorderRadius,
  resolveFontFamily,
} from "./editor-constants";

let ffmpegInstance = null;
let ffmpegLoadPromise = null;

async function createFFmpegInstance() {
  const mod = await import(
    /* webpackIgnore: true */
    /* turbopackIgnore: true */
    "/ffmpeg/esm/index.js"
  );
  return new mod.FFmpeg();
}

async function tryLoadCore(ffmpeg, baseUrl) {
  const coreURL = await toBlobURL(`${baseUrl}/ffmpeg-core.js`, "text/javascript");
  const wasmURL = await toBlobURL(`${baseUrl}/ffmpeg-core.wasm`, "application/wasm");
  await ffmpeg.load({ coreURL, wasmURL });
}

export async function getFFmpeg({ onLog, onProgress } = {}) {
  if (ffmpegInstance && ffmpegInstance.loaded) {
    return ffmpegInstance;
  }

  if (!ffmpegLoadPromise) {
    ffmpegLoadPromise = (async () => {
      const ffmpeg = await createFFmpegInstance();
      if (onLog) {
        ffmpeg.on("log", ({ message }) => onLog(message));
      }
      if (onProgress) {
        ffmpeg.on("progress", ({ progress }) => {
          if (Number.isFinite(progress)) {
            onProgress(Math.max(0, Math.min(1, progress)));
          }
        });
      }

      try {
        await tryLoadCore(ffmpeg, "/ffmpeg");
      } catch {
        // Fallback to unpkg ESM core if local assets are unavailable
        await tryLoadCore(
          ffmpeg,
          "https://unpkg.com/@ffmpeg/core@0.12.9/dist/esm"
        );
      }

      ffmpegInstance = ffmpeg;
      return ffmpeg;
    })().catch((err) => {
      ffmpegLoadPromise = null;
      throw err;
    });
  }

  return ffmpegLoadPromise;
}

async function canvasToUint8Array(canvas) {
  const blob = await new Promise((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png")
  );
  const buf = await blob.arrayBuffer();
  return new Uint8Array(buf);
}

/**
 * Generates a 512x512 grayscale alpha mask PNG (white inside sticker shape, black outside).
 */
export async function generateMaskPng(shape) {
  const canvas = document.createElement("canvas");
  canvas.width = STICKER_SIZE;
  canvas.height = STICKER_SIZE;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, STICKER_SIZE, STICKER_SIZE);

  const radius = getShapeBorderRadius(shape, STICKER_SIZE);
  drawStickerShapePath(ctx, 0, 0, STICKER_SIZE, STICKER_SIZE, radius);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  return canvasToUint8Array(canvas);
}

function drawTextLayers(ctx, textLayers) {
  for (const layer of textLayers) {
    if (!layer?.text || !layer.text.trim()) continue;
    const x = layer.x ?? STICKER_SIZE / 2;
    const y = layer.y ?? STICKER_SIZE / 2;
    const scale = layer.scale ?? 1;
    const rotation = ((layer.rotation ?? 0) * Math.PI) / 180;
    const fontFamily = resolveFontFamily(layer.fontId);
    const fontSize = Math.round(48 * scale);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.font = `700 ${fontSize}px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.miterLimit = 2;

    const lines = String(layer.text).split("\n");
    const lineHeight = fontSize * 1.15;
    const totalHeight = lineHeight * lines.length;
    const startY = -totalHeight / 2 + lineHeight / 2;

    lines.forEach((line, idx) => {
      const ly = startY + idx * lineHeight;
      if ((layer.strokeWidth ?? 0) > 0) {
        ctx.strokeStyle = layer.strokeColor || "#000000";
        ctx.lineWidth = Math.max(1, (layer.strokeWidth ?? 4) * 2 * scale);
        ctx.strokeText(line, 0, ly);
      }
      ctx.fillStyle = layer.color || "#ffffff";
      ctx.fillText(line, 0, ly);
    });

    ctx.restore();
  }
}

function drawBorderStroke(ctx, shape, borderWidth, borderColor) {
  if (!borderWidth || borderWidth <= 0) return;
  const radius = getShapeBorderRadius(shape, STICKER_SIZE);
  const inset = borderWidth / 2;
  const innerRadius = Math.max(0, radius - inset);

  ctx.save();
  drawStickerShapePath(
    ctx,
    inset,
    inset,
    STICKER_SIZE - borderWidth,
    STICKER_SIZE - borderWidth,
    shape === "circle" ? (STICKER_SIZE - borderWidth) / 2 : innerRadius
  );
  ctx.lineWidth = borderWidth;
  ctx.strokeStyle = borderColor || "#ffffff";
  ctx.stroke();
  ctx.restore();
}

/**
 * Generates a 512x512 RGBA transparent PNG containing clipped text overlays and the sticker border.
 */
export async function generateOverlayPng({
  shape,
  borderWidth,
  borderColor,
  textLayers,
}) {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement("canvas");
  canvas.width = STICKER_SIZE;
  canvas.height = STICKER_SIZE;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, STICKER_SIZE, STICKER_SIZE);

  // Clip text layers inside the sticker shape so nothing bleeds into transparent corners
  const radius = getShapeBorderRadius(shape, STICKER_SIZE);
  ctx.save();
  drawStickerShapePath(ctx, 0, 0, STICKER_SIZE, STICKER_SIZE, radius);
  ctx.clip();
  drawTextLayers(ctx, textLayers || []);
  ctx.restore();

  // Draw crisp border on top along the sticker perimeter
  drawBorderStroke(ctx, shape, borderWidth, borderColor);

  return canvasToUint8Array(canvas);
}

/**
 * Synthesizes an animated demo sequence as PNG frames or renders static image onto 512x512 canvas.
 */
function renderDemoFrame(ctx, tNorm, videoPan, videoZoom, mode = "demo") {
  ctx.save();
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, STICKER_SIZE, STICKER_SIZE);

  // Apply user pan & zoom to demo scene too
  ctx.translate(STICKER_SIZE / 2 + videoPan.x, STICKER_SIZE / 2 + videoPan.y);
  ctx.scale(videoZoom, videoZoom);
  ctx.translate(-STICKER_SIZE / 2, -STICKER_SIZE / 2);

  const grad = ctx.createLinearGradient(0, 0, STICKER_SIZE, STICKER_SIZE);
  if (mode === "blank") {
    grad.addColorStop(0, "#6366f1");
    grad.addColorStop(0.5, "#8b5cf6");
    grad.addColorStop(1, "#ec4899");
  } else {
    grad.addColorStop(0, "#34d399");
    grad.addColorStop(0.5, "#38bdf8");
    grad.addColorStop(1, "#8b5cf6");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, STICKER_SIZE, STICKER_SIZE);

  const bounce = Math.sin(tNorm * Math.PI * 2) * 18;
  const tilt = Math.sin(tNorm * Math.PI * 2) * 0.08;

  // Glossy circle highlight
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.arc(256, 256 + bounce * 0.3, 175, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  // Centerpiece emoji
  ctx.save();
  ctx.translate(256, 245 + bounce);
  ctx.rotate(tilt);
  ctx.font = "210px Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(mode === "blank" ? "🎨" : "🐱", 0, 0);
  ctx.restore();

  ctx.restore();
}

function buildDemoWavBytes(durationSec = 2.0, sampleRate = 16000) {
  const length = Math.floor(sampleRate * durationSec);
  const dataLength = length * 2;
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
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataLength, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const progress = t / durationSec;
    const env = Math.min(1, t / 0.03) * Math.pow(1 - progress, 1.15);
    const freq = 520 + Math.sin(progress * Math.PI) * 280 - progress * 120;
    const val =
      (Math.sin(2 * Math.PI * freq * t) * 0.65 +
        Math.sin(2 * Math.PI * freq * 2 * t) * 0.25) *
      env *
      0.6;
    const clamped = Math.max(-1, Math.min(1, val));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

function getFileExtension(file, fallback = "bin") {
  const name = file?.name || "";
  const idx = name.lastIndexOf(".");
  if (idx !== -1 && idx < name.length - 1) {
    return name.slice(idx + 1).toLowerCase().replace(/[^a-z0-9]/g, "") || fallback;
  }
  if (file?.type?.includes("webm")) return "webm";
  if (file?.type?.includes("mp4")) return "mp4";
  if (file?.type?.includes("quicktime")) return "mov";
  if (file?.type?.includes("mpeg")) return "mp3";
  if (file?.type?.includes("wav")) return "wav";
  if (file?.type?.includes("png")) return "png";
  if (file?.type?.includes("jpeg") || file?.type?.includes("jpg")) return "jpg";
  if (file?.type?.includes("webp")) return "webp";
  return fallback;
}

async function encodeWebpWithQuality(ffmpeg, argsWithoutOutput, quality, outputName) {
  const fullArgs = [
    ...argsWithoutOutput,
    "-c:v",
    "libwebp",
    "-lossless",
    "0",
    "-compression_level",
    "4",
    "-q:v",
    String(quality),
    "-loop",
    "0",
    "-preset",
    "default",
    "-an",
    outputName,
  ];
  const exitCode = await ffmpeg.exec(fullArgs);
  if (exitCode !== 0) {
    throw new Error(`FFmpeg WebP encoding failed (code ${exitCode}).`);
  }
  const data = await ffmpeg.readFile(outputName);
  return new Blob([data.buffer], { type: "image/webp" });
}

async function safeDelete(ffmpeg, name) {
  try {
    await ffmpeg.deleteFile(name);
  } catch {
    // ignore missing file
  }
}

/**
 * Processes video/image + audio completely client-side via FFmpeg WASM.
 * Produces a 512x512 transparent/masked animated .webp sticker and a trimmed compressed .wav audio clip.
 */
export async function processStickerExport({
  sourceType, // "video" | "image" | "demo" | "blank"
  videoFile,
  imageFile,
  videoDims, // { width, height }
  videoPan, // { x, y } in 512 space
  videoZoom,
  trimStart,
  trimEnd,
  shape,
  borderWidth,
  borderColor,
  textLayers,
  fps,
  quality,
  autoFit500Kb,
  audioSource, // "video" | "custom" | "none"
  customAudioFile,
  customAudioStart,
  audioSampleRate,
  audioChannels,
  audioBitDepth,
  onStatus,
  onProgress,
}) {
  const logs = [];
  onStatus?.("Loading FFmpeg WASM engine...");
  onProgress?.(0.05);

  const ffmpeg = await getFFmpeg({
    onLog: (msg) => {
      logs.push(msg);
      if (logs.length > 80) logs.shift();
    },
    onProgress: (p) => {
      onProgress?.(0.15 + p * 0.75);
    },
  });

  const clipDuration = Math.max(0.5, Math.min(5, trimEnd - trimStart));
  const safeFps = Math.max(8, Math.min(24, Math.round(fps || 12)));
  const initialQuality = Math.max(10, Math.min(95, Math.round(quality || 65)));

  const cleanupFiles = ["mask.png", "overlay.png", "output.webp", "output.wav"];

  try {
    onStatus?.("Rendering shape mask & text layers...");
    const maskBytes = await generateMaskPng(shape);
    const overlayBytes = await generateOverlayPng({
      shape,
      borderWidth,
      borderColor,
      textLayers,
    });

    await ffmpeg.writeFile("mask.png", maskBytes);
    await ffmpeg.writeFile("overlay.png", overlayBytes);

    let webpInputArgs = [];
    let inputVideoName = "";

    if (sourceType === "video" && videoFile) {
      onStatus?.("Preparing video in browser memory...");
      const ext = getFileExtension(videoFile, "mp4");
      inputVideoName = `input.${ext}`;
      cleanupFiles.push(inputVideoName);
      await ffmpeg.writeFile(inputVideoName, await fetchFile(videoFile));

      const vw = Math.max(1, videoDims?.width || 512);
      const vh = Math.max(1, videoDims?.height || 512);
      const baseScale = Math.max(STICKER_SIZE / vw, STICKER_SIZE / vh);
      const scaledW = Math.max(
        2,
        Math.round((vw * baseScale * videoZoom) / 2) * 2
      );
      const scaledH = Math.max(
        2,
        Math.round((vh * baseScale * videoZoom) / 2) * 2
      );
      const offsetX = Math.round((STICKER_SIZE - scaledW) / 2 + videoPan.x);
      const offsetY = Math.round((STICKER_SIZE - scaledH) / 2 + videoPan.y);

      const filterComplex = [
        `color=c=0x0f172aff:s=${STICKER_SIZE}x${STICKER_SIZE}:r=${safeFps}:d=${clipDuration.toFixed(
          3
        )},format=rgba[bg]`,
        `[0:v]fps=${safeFps},scale=${scaledW}:${scaledH}:flags=lanczos,format=rgba[vid]`,
        `[bg][vid]overlay=x=${offsetX}:y=${offsetY}:shortest=1:format=rgb[comp]`,
        `[1:v]format=gray[mask]`,
        `[comp][mask]alphamerge[masked]`,
        `[masked][2:v]overlay=0:0:shortest=1:format=rgb[out]`,
      ].join(";");

      webpInputArgs = [
        "-ss",
        trimStart.toFixed(3),
        "-t",
        clipDuration.toFixed(3),
        "-i",
        inputVideoName,
        "-loop",
        "1",
        "-framerate",
        String(safeFps),
        "-t",
        clipDuration.toFixed(3),
        "-i",
        "mask.png",
        "-loop",
        "1",
        "-framerate",
        String(safeFps),
        "-t",
        clipDuration.toFixed(3),
        "-i",
        "overlay.png",
        "-filter_complex",
        filterComplex,
        "-map",
        "[out]",
        "-t",
        clipDuration.toFixed(3),
      ];
    } else if (sourceType === "image" && imageFile) {
      onStatus?.("Preparing image sticker...");
      const imgUrl = URL.createObjectURL(imageFile);
      try {
        const img = await new Promise((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = imgUrl;
        });
        const canvas = document.createElement("canvas");
        canvas.width = STICKER_SIZE;
        canvas.height = STICKER_SIZE;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(0, 0, STICKER_SIZE, STICKER_SIZE);
        const baseScale = Math.max(
          STICKER_SIZE / img.naturalWidth,
          STICKER_SIZE / img.naturalHeight
        );
        const w = img.naturalWidth * baseScale * videoZoom;
        const h = img.naturalHeight * baseScale * videoZoom;
        const x = (STICKER_SIZE - w) / 2 + videoPan.x;
        const y = (STICKER_SIZE - h) / 2 + videoPan.y;
        ctx.drawImage(img, x, y, w, h);
        const imgBytes = await canvasToUint8Array(canvas);
        cleanupFiles.push("still.png");
        await ffmpeg.writeFile("still.png", imgBytes);

        webpInputArgs = [
          "-i",
          "still.png",
          "-i",
          "mask.png",
          "-i",
          "overlay.png",
          "-filter_complex",
          "[0:v]format=rgba[base];[1:v]format=gray[mask];[base][mask]alphamerge[masked];[masked][2:v]overlay=0:0:format=rgb[out]",
          "-map",
          "[out]",
        ];
      } finally {
        URL.revokeObjectURL(imgUrl);
      }
    } else {
      // Demo or blank animated canvas frames
      onStatus?.("Rendering animated studio frames...");
      const totalFrames = Math.max(6, Math.round(clipDuration * safeFps));
      const frameCanvas = document.createElement("canvas");
      frameCanvas.width = STICKER_SIZE;
      frameCanvas.height = STICKER_SIZE;
      const frameCtx = frameCanvas.getContext("2d");

      for (let i = 0; i < totalFrames; i++) {
        const frameName = `demo_${String(i).padStart(3, "0")}.png`;
        cleanupFiles.push(frameName);
        renderDemoFrame(
          frameCtx,
          i / totalFrames,
          videoPan,
          videoZoom,
          sourceType === "blank" ? "blank" : "demo"
        );
        await ffmpeg.writeFile(frameName, await canvasToUint8Array(frameCanvas));
      }

      webpInputArgs = [
        "-framerate",
        String(safeFps),
        "-i",
        "demo_%03d.png",
        "-loop",
        "1",
        "-framerate",
        String(safeFps),
        "-t",
        clipDuration.toFixed(3),
        "-i",
        "mask.png",
        "-loop",
        "1",
        "-framerate",
        String(safeFps),
        "-t",
        clipDuration.toFixed(3),
        "-i",
        "overlay.png",
        "-filter_complex",
        "[0:v]format=rgba[base];[1:v]format=gray[mask];[base][mask]alphamerge[masked];[masked][2:v]overlay=0:0:shortest=1:format=rgb[out]",
        "-map",
        "[out]",
        "-t",
        clipDuration.toFixed(3),
      ];
    }

    onStatus?.(`Encoding 512×512 WebP (${safeFps} FPS, Q=${initialQuality})...`);
    let usedQuality = initialQuality;
    let webpBlob = await encodeWebpWithQuality(
      ffmpeg,
      webpInputArgs,
      usedQuality,
      "output.webp"
    );

    // Auto-fit under WhatsApp 500 KB limit if requested
    if (autoFit500Kb && webpBlob.size > WHATSAPP_WEBP_LIMIT_BYTES) {
      const fallbackQualities = [45, 32, 22, 14].filter((q) => q < usedQuality);
      for (const nextQ of fallbackQualities) {
        onStatus?.(
          `Optimizing WebP size (${Math.round(
            webpBlob.size / 1024
          )} KB → <500 KB) at Q=${nextQ}...`
        );
        usedQuality = nextQ;
        webpBlob = await encodeWebpWithQuality(
          ffmpeg,
          webpInputArgs,
          usedQuality,
          "output.webp"
        );
        if (webpBlob.size <= WHATSAPP_WEBP_LIMIT_BYTES) {
          break;
        }
      }
    }

    // Audio Export (trimmed & compressed WAV)
    let wavBlob = null;
    let audioWarning = "";

    if (audioSource !== "none") {
      onStatus?.("Trimming & compressing WAV audio...");
      const codec = audioBitDepth === 8 ? "pcm_u8" : "pcm_s16le";
      const safeRate = audioSampleRate || 16000;
      const safeCh = audioChannels || 1;

      if (audioSource === "custom" && customAudioFile) {
        const ext = getFileExtension(customAudioFile, "mp3");
        const audioName = `custom_audio.${ext}`;
        cleanupFiles.push(audioName);
        await ffmpeg.writeFile(audioName, await fetchFile(customAudioFile));

        const audioStart = Math.max(0, customAudioStart || 0);
        const exitCode = await ffmpeg.exec([
          "-ss",
          audioStart.toFixed(3),
          "-t",
          clipDuration.toFixed(3),
          "-i",
          audioName,
          "-vn",
          "-ac",
          String(safeCh),
          "-ar",
          String(safeRate),
          "-c:a",
          codec,
          "output.wav",
        ]);
        if (exitCode === 0) {
          const wavData = await ffmpeg.readFile("output.wav");
          wavBlob = new Blob([wavData.buffer], { type: "audio/wav" });
        } else {
          audioWarning = "Could not decode custom audio file.";
        }
      } else if (sourceType === "video" && inputVideoName) {
        const exitCode = await ffmpeg.exec([
          "-ss",
          trimStart.toFixed(3),
          "-t",
          clipDuration.toFixed(3),
          "-i",
          inputVideoName,
          "-vn",
          "-ac",
          String(safeCh),
          "-ar",
          String(safeRate),
          "-c:a",
          codec,
          "output.wav",
        ]);
        if (exitCode === 0) {
          const wavData = await ffmpeg.readFile("output.wav");
          if (wavData.byteLength > 44) {
            wavBlob = new Blob([wavData.buffer], { type: "audio/wav" });
          } else {
            audioWarning = "This video has no audio track.";
          }
        } else {
          audioWarning =
            "Video has no audio stream — upload custom audio if you want sound.";
        }
      } else if (sourceType === "demo") {
        const rawDemo = buildDemoWavBytes(5.0, 22050);
        cleanupFiles.push("demo_audio.wav");
        await ffmpeg.writeFile("demo_audio.wav", rawDemo);
        const exitCode = await ffmpeg.exec([
          "-ss",
          trimStart.toFixed(3),
          "-t",
          clipDuration.toFixed(3),
          "-i",
          "demo_audio.wav",
          "-vn",
          "-ac",
          String(safeCh),
          "-ar",
          String(safeRate),
          "-c:a",
          codec,
          "output.wav",
        ]);
        if (exitCode === 0) {
          const wavData = await ffmpeg.readFile("output.wav");
          wavBlob = new Blob([wavData.buffer], { type: "audio/wav" });
        }
      }
    }

    onProgress?.(1);
    onStatus?.("Export ready!");

    return {
      webpBlob,
      wavBlob,
      usedQuality,
      clipDuration,
      audioWarning,
    };
  } catch (err) {
    const tail = logs.slice(-5).join(" | ");
    throw new Error(
      `${err?.message || "FFmpeg processing error"}${tail ? ` (${tail})` : ""}`
    );
  } finally {
    for (const file of cleanupFiles) {
      await safeDelete(ffmpeg, file);
    }
  }
}
