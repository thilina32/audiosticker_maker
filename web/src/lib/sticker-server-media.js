import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFile, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { generateStickerWavArrayBuffer } from "./sticker-audio";

const execFileAsync = promisify(execFile);

function parseHexColor(hex, fallback) {
  const clean = String(hex || "").trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * Generates a fallback 512x512 WebP data URI from sticker gradient colors via ffmpeg
 * when a JSON caller sends only `stickerId` without a pre-rendered `webp` payload.
 */
export async function generateFallbackGalleryStickerDataUrls(sticker) {
  const size = 512;
  const fromRgb = parseHexColor(sticker?.bgFrom, [96, 165, 250]);
  const toRgb = parseHexColor(sticker?.bgTo, [139, 92, 246]);

  const header = Buffer.from(`P6\n${size} ${size}\n255\n`, "ascii");
  const pixels = Buffer.allocUnsafe(size * size * 3);

  let idx = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const t = (x + y) / ((size - 1) * 2);
      pixels[idx++] = Math.round(fromRgb[0] + (toRgb[0] - fromRgb[0]) * t);
      pixels[idx++] = Math.round(fromRgb[1] + (toRgb[1] - fromRgb[1]) * t);
      pixels[idx++] = Math.round(fromRgb[2] + (toRgb[2] - fromRgb[2]) * t);
    }
  }

  const id = randomBytes(6).toString("hex");
  const ppmPath = join(tmpdir(), `gallery-${id}.ppm`);
  const webpPath = join(tmpdir(), `gallery-${id}.webp`);

  let webpDataUrl;
  try {
    await writeFile(ppmPath, Buffer.concat([header, pixels]));
    await execFileAsync("ffmpeg", [
      "-y",
      "-i",
      ppmPath,
      "-frames:v",
      "1",
      "-c:v",
      "libwebp",
      "-f",
      "webp",
      webpPath,
    ]);
    const webpBuf = await readFile(webpPath);
    webpDataUrl = `data:image/webp;base64,${webpBuf.toString("base64")}`;
  } finally {
    await Promise.allSettled([unlink(ppmPath), unlink(webpPath)]);
  }

  let wavDataUrl;
  if (sticker?.hasSound) {
    const wavArrayBuf = generateStickerWavArrayBuffer(sticker);
    if (wavArrayBuf) {
      wavDataUrl = `data:audio/wav;base64,${Buffer.from(wavArrayBuf).toString("base64")}`;
    }
  }

  return { webpDataUrl, wavDataUrl };
}
