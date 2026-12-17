import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { writeFile, readFile, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';

const execFileAsync = promisify(execFile);

/**
 * Resolves a Buffer, HTTP(S) URL, Data URI, or raw Base64 string into a Buffer
 */
export async function resolveToBuffer(input) {
  if (!input) return null;
  if (Buffer.isBuffer(input)) {
    return input.length > 0 ? input : null;
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return null;

    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const res = await fetch(trimmed);
      if (!res.ok) throw new Error(`Failed to download media: ${res.status} ${res.statusText}`);
      return Buffer.from(await res.arrayBuffer());
    }

    const base64Match = trimmed.match(/^data:[^;]+;base64,(.+)$/);
    if (base64Match) {
      return Buffer.from(base64Match[1], 'base64');
    }

    return Buffer.from(trimmed, 'base64');
  }

  throw new Error('Unsupported media input format');
}

/**
 * Injects WhatsApp Sticker Pack EXIF metadata (title & author) into a WebP buffer
 */
export function addStickerExif(webpBuffer, title = 'Sticker', author = 'Bot') {
  const json = JSON.stringify({
    'sticker-pack-id': `com.bot.sticker.${randomBytes(6).toString('hex')}`,
    'sticker-pack-name': title || 'Sticker',
    'sticker-pack-publisher': author || 'Bot',
    emojis: ['✨'],
  });

  const exifAttr = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
  ]);
  const jsonBuf = Buffer.from(json, 'utf8');
  exifAttr.writeUInt32LE(jsonBuf.length, 14);
  const exifPayload = Buffer.concat([exifAttr, jsonBuf]);

  const exifChunkHeader = Buffer.alloc(8);
  exifChunkHeader.write('EXIF', 0, 4, 'ascii');
  exifChunkHeader.writeUInt32LE(exifPayload.length, 4);
  const exifPad = exifPayload.length % 2 === 1 ? Buffer.from([0x00]) : Buffer.alloc(0);
  const exifChunk = Buffer.concat([exifChunkHeader, exifPayload, exifPad]);

  if (webpBuffer.toString('ascii', 0, 4) !== 'RIFF' || webpBuffer.toString('ascii', 8, 12) !== 'WEBP') {
    return webpBuffer;
  }

  const chunks = [];
  let offset = 12;
  let hasVp8x = false;

  while (offset + 8 <= webpBuffer.length) {
    const fourCC = webpBuffer.toString('ascii', offset, offset + 4);
    const chunkSize = webpBuffer.readUInt32LE(offset + 4);
    const paddedSize = chunkSize + (chunkSize % 2);
    const chunkEnd = Math.min(offset + 8 + paddedSize, webpBuffer.length);
    const fullChunk = webpBuffer.subarray(offset, chunkEnd);

    if (fourCC === 'VP8X') hasVp8x = true;
    if (fourCC !== 'EXIF') {
      chunks.push(fullChunk);
    }
    offset += 8 + paddedSize;
  }

  if (hasVp8x && chunks[0]?.toString('ascii', 0, 4) === 'VP8X') {
    const vp8xCopy = Buffer.from(chunks[0]);
    vp8xCopy[8] = vp8xCopy[8] | 0x08;
    chunks[0] = vp8xCopy;
  } else {
    const vp8x = Buffer.alloc(18);
    vp8x.write('VP8X', 0, 4, 'ascii');
    vp8x.writeUInt32LE(10, 4);
    vp8x[8] = 0x08;
    vp8x.writeUIntLE(511, 12, 3);
    vp8x.writeUIntLE(511, 15, 3);
    chunks.unshift(vp8x);
  }

  chunks.push(exifChunk);

  const body = Buffer.concat(chunks);
  const riffHeader = Buffer.alloc(12);
  riffHeader.write('RIFF', 0, 4, 'ascii');
  riffHeader.writeUInt32LE(4 + body.length, 4);
  riffHeader.write('WEBP', 8, 4, 'ascii');

  return Buffer.concat([riffHeader, body]);
}

/**
 * Converts WebP to a 512x512 full-bleed WebP (with EXIF) and WAV to a 25s Opus OGG
 */
export async function prepareStickerMedia({ webpBuffer, wavBuffer, title, author }) {
  const id = randomBytes(8).toString('hex');
  const inWebp = join(tmpdir(), `in-${id}.webp`);
  const outWebp = join(tmpdir(), `out-${id}.webp`);
  const inWav = join(tmpdir(), `in-${id}.wav`);
  const outOgg = join(tmpdir(), `out-${id}.ogg`);

  const isAnimated = webpBuffer.includes(Buffer.from('ANIM'));

  try {
    let scaledWebp;

    if (isAnimated) {
      // Animated WebP නම් FFmpeg වෙනුවට sharp පාවිච්චි කරන්න
      scaledWebp = await sharp(webpBuffer, { animated: true })
        .resize(512, 512, { fit: 'cover' })
        .webp({ quality: 60, loop: 0 })
        .toBuffer();
    } else {
      // Static WebP නම් කලින් වගේම FFmpeg (හෝ sharp) පාවිච්චි කරන්න පුළුවන්
      await writeFile(inWebp, webpBuffer);
      await execFileAsync('ffmpeg', [
        '-y', '-i', inWebp,
        '-frames:v', '1',
        '-vf', 'scale=512:512:force_original_aspect_ratio=increase,crop=512:512',
        '-c:v', 'libwebp',
        '-f', 'webp', outWebp,
      ]);
      scaledWebp = await readFile(outWebp);
    }

    const finalWebp = addStickerExif(scaledWebp, title, author);

    let opusAudio = null;
    if (wavBuffer) {
      await writeFile(inWav, wavBuffer);
      await execFileAsync('ffmpeg', [
        '-y', '-i', inWav,
        '-t', '25',
        '-vn', '-c:a', 'libopus',
        '-b:a', '64k', '-ar', '48000', '-ac', '1',
        '-f', 'ogg', outOgg,
      ]);
      opusAudio = await readFile(outOgg);
    }

    return { finalWebp, opusAudio, isAnimated };
  } finally {
    await Promise.allSettled([
      unlink(inWebp),
      unlink(outWebp),
      unlink(inWav),
      unlink(outOgg),
    ]);
  }
}
