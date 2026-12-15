export function buildSampleBuffer(preset, sampleRate = 22050, durationSec = 1.6) {
  const length = Math.floor(sampleRate * durationSec);
  const samples = new Float32Array(length);

  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const progress = t / durationSec;
    const env = Math.min(1, t / 0.025) * Math.pow(1 - progress, 1.35);
    let val = 0;

    switch (preset) {
      case "airhorn": {
        const f1 = 440 + Math.sin(t * 24) * 8;
        const f2 = 554.37;
        const f3 = 659.25;
        const pulse = t < 0.22 ? 1 : t < 0.34 ? 0.15 : 1;
        val =
          (Math.sin(2 * Math.PI * f1 * t) * 0.4 +
            Math.sin(2 * Math.PI * f2 * t) * 0.35 +
            Math.sin(2 * Math.PI * f3 * t) * 0.3 +
            Math.sin(2 * Math.PI * f1 * 2 * t) * 0.15) *
          pulse *
          0.55;
        break;
      }
      case "boing": {
        const freq = 190 + Math.sin(t * 18) * 90 + progress * 340;
        val = Math.sin(2 * Math.PI * freq * t) * env * 0.7;
        break;
      }
      case "meow": {
        const freq = 520 + Math.sin(progress * Math.PI) * 280 - progress * 140;
        val =
          (Math.sin(2 * Math.PI * freq * t) * 0.65 +
            Math.sin(2 * Math.PI * freq * 2 * t) * 0.25) *
          env *
          0.6;
        break;
      }
      case "bruh": {
        const freq = 135 - progress * 52;
        val =
          (Math.sin(2 * Math.PI * freq * t) * 0.75 +
            Math.sin(2 * Math.PI * freq * 1.5 * t) * 0.25) *
          env *
          0.7;
        break;
      }
      case "dramatic": {
        const step = t < 0.35 ? 196 : t < 0.7 ? 185 : 146.83;
        val =
          (Math.sin(2 * Math.PI * step * t) * 0.5 +
            Math.sin(2 * Math.PI * step * 1.5 * t) * 0.35 +
            Math.sin(2 * Math.PI * step * 2 * t) * 0.2) *
          env *
          0.65;
        break;
      }
      case "levelup": {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        const idx = Math.min(notes.length - 1, Math.floor(progress * notes.length));
        const freq = notes[idx];
        val =
          (Math.sin(2 * Math.PI * freq * t) * 0.6 +
            (Math.sin(2 * Math.PI * freq * 2 * t) > 0 ? 0.18 : -0.18)) *
          env *
          0.55;
        break;
      }
      case "giggle": {
        const hop = Math.floor(t * 7) % 2 === 0 ? 640 : 820;
        const freq = hop + Math.sin(t * 35) * 45;
        val = Math.sin(2 * Math.PI * freq * t) * env * 0.55;
        break;
      }
      case "laser": {
        const freq = 1280 * Math.pow(0.18, progress);
        val = Math.sin(2 * Math.PI * freq * t) * env * 0.6;
        break;
      }
      case "ding": {
        const freq = 1046.5;
        const bellEnv = Math.exp(-t * 3.5);
        val =
          (Math.sin(2 * Math.PI * freq * t) * 0.65 +
            Math.sin(2 * Math.PI * freq * 2.02 * t) * 0.25) *
          bellEnv *
          0.7;
        break;
      }
      case "chime": {
        const chord = [523.25, 659.25, 783.99, 987.77];
        const idx = Math.min(chord.length - 1, Math.floor(progress * 4));
        val =
          (Math.sin(2 * Math.PI * chord[idx] * t) * 0.5 +
            Math.sin(2 * Math.PI * chord[0] * t) * 0.25) *
          env *
          0.6;
        break;
      }
      case "wow": {
        const freq = 280 + Math.sin(progress * Math.PI) * 460;
        val =
          (Math.sin(2 * Math.PI * freq * t) * 0.6 +
            Math.sin(2 * Math.PI * freq * 1.5 * t) * 0.25) *
          env *
          0.6;
        break;
      }
      case "applause":
      default: {
        const clapBurst = Math.sin(t * 38) > 0.25 ? 1 : 0.25;
        const pseudoNoise = Math.sin(i * 12.9898) * 43758.5453;
        const white = (pseudoNoise - Math.floor(pseudoNoise)) * 2 - 1;
        val =
          (white * 0.45 * clapBurst + Math.sin(2 * Math.PI * 587.33 * t) * 0.3) *
          env *
          0.6;
        break;
      }
    }

    samples[i] = Math.max(-0.95, Math.min(0.95, val));
  }

  return samples;
}

export function encodeWavArrayBuffer(samples, sampleRate = 22050) {
  const dataLength = samples.length * 2;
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
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return buffer;
}

export function generateStickerWavArrayBuffer(sticker) {
  if (!sticker?.hasSound) return null;
  const durationSec = Math.max(1.0, Math.min(3.5, sticker.durationSec || 1.6));
  const sampleRate = 22050;
  const samples = buildSampleBuffer(sticker.soundPreset || "chime", sampleRate, durationSec);
  return encodeWavArrayBuffer(samples, sampleRate);
}
