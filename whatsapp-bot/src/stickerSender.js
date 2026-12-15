import { proto } from 'baileys';
import { randomBytes, createCipheriv, createHmac, createHash, hkdfSync } from 'node:crypto';
import { writeFile, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getSocket } from './bot.js';
import { resolveToBuffer, prepareStickerMedia } from './mediaHelper.js';

const HKDF = { audio: 'WhatsApp Audio Keys', sticker: 'WhatsApp Image Keys' };

const varint = (n) => {
  const o = [];
  while (n > 127) {
    o.push((n % 128) | 128);
    n = Math.floor(n / 128);
  }
  o.push(n);
  return Buffer.from(o);
};

const ld = (f, body) => Buffer.concat([varint(f * 8 + 2), varint(body.length), body]);

async function upload(sock, plain, kind) {
  const mediaKey = randomBytes(32);
  const k = Buffer.from(hkdfSync('sha256', mediaKey, Buffer.alloc(32), HKDF[kind], 112));
  const iv = k.subarray(0, 16);
  const cipher = createCipheriv('aes-256-cbc', k.subarray(16, 48), iv);
  const enc = Buffer.concat([cipher.update(plain), cipher.final()]);
  const mac = createHmac('sha256', k.subarray(48, 80)).update(iv).update(enc).digest().subarray(0, 10);
  const file = Buffer.concat([enc, mac]);
  const tmp = join(tmpdir(), `as-${kind}-${randomBytes(8).toString('hex')}.enc`);
  await writeFile(tmp, file);

  try {
    const res = await sock.waUploadToServer(tmp, {
      fileEncSha256B64: createHash('sha256').update(file).digest('base64'),
      mediaType: kind,
    });
    return {
      url: res.mediaUrl || `https://mmg.whatsapp.net${res.directPath}`,
      directPath: res.directPath,
      mediaKey,
      fileEncSha256: createHash('sha256').update(file).digest(),
      fileSha256: createHash('sha256').update(plain).digest(),
      fileLength: plain.length,
      mediaKeyTimestamp: Math.floor(Date.now() / 1000),
    };
  } finally {
    unlink(tmp).catch(() => {});
  }
}

async function sendAudioSticker(sock, jid, stickerWebp, opusAudio, { width = 512, height = 512, isAnimated = false } = {}) {
  const [a, s] = await Promise.all([
    upload(sock, opusAudio, 'audio'),
    upload(sock, stickerWebp, 'sticker'),
  ]);
  const mediaDomainInfo = (key) => ld(74, Buffer.concat([Buffer.from([0x08, 0x01]), ld(2, key)]));

  const audioBytes = Buffer.concat([
    Buffer.from(
      proto.Message.AudioMessage.encode(
        proto.Message.AudioMessage.create({
          url: a.url,
          mimetype: 'audio/ogg; codecs=opus',
          fileSha256: a.fileSha256,
          fileEncSha256: a.fileEncSha256,
          fileLength: a.fileLength,
          mediaKey: a.mediaKey,
          directPath: a.directPath,
          mediaKeyTimestamp: a.mediaKeyTimestamp,
        })
      ).finish()
    ),
    ld(17, mediaDomainInfo(a.mediaKey)),
  ]);

  const stickerBase = Buffer.concat([
    Buffer.from(
      proto.Message.StickerMessage.encode(
        proto.Message.StickerMessage.create({
          url: s.url,
          fileSha256: s.fileSha256,
          fileEncSha256: s.fileEncSha256,
          mediaKey: s.mediaKey,
          mimetype: 'image/webp',
          height,
          width,
          directPath: s.directPath,
          fileLength: s.fileLength,
          mediaKeyTimestamp: s.mediaKeyTimestamp,
          isAnimated,
          stickerSentTs: Date.now(),
        })
      ).finish()
    ),
    ld(17, Buffer.concat([mediaDomainInfo(s.mediaKey), ld(82, varint(13001))])),
  ]);

  const futureProofBody = ld(1, ld(26, Buffer.concat([stickerBase, ld(26, audioBytes)])));
  const payload = proto.Message.create({ messageContextInfo: { messageSecret: randomBytes(32) } });
  const RAW = Symbol('rawFields');
  payload[RAW] = [[134, futureProofBody]];

  const originalEncode = proto.Message.encode;
  proto.Message.encode = function (msg, w) {
    const out = originalEncode.call(this, msg, w);
    if (msg && msg[RAW]) {
      for (const [f, body] of msg[RAW]) out.uint32(f * 8 + 2).bytes(body);
    }
    return out;
  };

  try {
    const messageId = await sock.relayMessage(jid, payload, {});
    return { remoteJid: jid, fromMe: true, id: messageId };
  } finally {
    proto.Message.encode = originalEncode;
  }
}

export async function processAndSendSticker({ countryCode, phoneNumber, title, author, webp, wav }) {
  const sock = getSocket();

  const cleanCC = String(countryCode || '').replace(/\D/g, '');
  const cleanPhone = String(phoneNumber || '').replace(/\D/g, '').replace(/^0+/, '');
  if (!cleanCC || !cleanPhone) {
    throw new Error('Both countryCode and phoneNumber are required.');
  }

  const jid = `${cleanCC}${cleanPhone}@s.whatsapp.net`;

  const webpBuffer = await resolveToBuffer(webp);
  if (!webpBuffer) {
    throw new Error('The webp sticker input is required.');
  }

  const wavBuffer = await resolveToBuffer(wav);
  const { finalWebp, opusAudio, isAnimated } = await prepareStickerMedia({
    webpBuffer,
    wavBuffer,
    title,
    author,
  });

  let messageKey;
  let stickerType;

  if (opusAudio) {
    stickerType = 'audio_sticker';
    messageKey = await sendAudioSticker(sock, jid, finalWebp, opusAudio, {
      width: 512,
      height: 512,
      isAnimated,
    });
  } else {
    stickerType = 'normal_sticker';
    const sent = await sock.sendMessage(jid, { sticker: finalWebp });
    messageKey = sent.key;
  }

  // Delete for me
  await sock.chatModify(
    {
      deleteForMe: {
        deleteMedia: false,
        key: messageKey,
        timestamp: Math.floor(Date.now() / 1000),
      },
    },
    jid
  );

  return {
    jid,
    type: stickerType,
    messageId: messageKey.id,
    deletedForMe: true,
  };
}