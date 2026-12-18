import makeWASocket, {
  Browsers,
  makeCacheableSignalKeyStore,
  DisconnectReason,
} from 'baileys';
import pino from 'pino';
import QRCode from 'qrcode';
import { useMongoDBAuthState, getStickersCollection } from './mongoAuth.js';

const MAX_RETRIES = 3;

const botState = {
  sock: null,
  status: 'stopped', // 'stopped' | 'connecting' | 'qr' | 'connected' | 'stopped_max_retries'
  qrDataUrl: null,
  qrAttempts: 0,
  logoutAttempts: 0,
  isManuallyStopped: true,
  reconnectTimer: null,
  lastError: null,
  clearAuth: null,
  hasAuthSession: false,
};

export function getBotStatus() {
  return {
    status: botState.status,
    qrDataUrl: botState.qrDataUrl,
    qrAttempts: botState.qrAttempts,
    logoutAttempts: botState.logoutAttempts,
    maxAttempts: MAX_RETRIES,
    lastError: botState.lastError,
    hasAuthSession: botState.hasAuthSession,
  };
}

export function getSocket() {
  if (!botState.sock || botState.status !== 'connected') {
    throw new Error('WhatsApp bot is not connected.');
  }
  return botState.sock;
}

export async function startBot() {
  if (['connecting', 'qr', 'connected'].includes(botState.status)) {
    return getBotStatus();
  }

  clearTimeout(botState.reconnectTimer);
  botState.isManuallyStopped = false;
  botState.qrAttempts = 0;
  botState.logoutAttempts = 0;
  botState.qrDataUrl = null;
  botState.lastError = null;
  botState.status = 'connecting';

  await connectWithQR();
  return getBotStatus();
}

export async function stopBot(reason = 'stopped') {
  botState.isManuallyStopped = true;
  clearTimeout(botState.reconnectTimer);
  botState.qrDataUrl = null;
  botState.status = reason;

  if (botState.sock) {
    try {
      botState.sock.ev.removeAllListeners();
      botState.sock.end(new Error('Bot stopped by user'));
    } catch (_) {}
    botState.sock = null;
  }

  return getBotStatus();
}

export async function clearAuthSession() {
  await stopBot('stopped');
  if (botState.clearAuth) {
    await botState.clearAuth();
  }
  botState.hasAuthSession = false;
  botState.qrAttempts = 0;
  botState.logoutAttempts = 0;
  botState.lastError = null;
  return getBotStatus();
}

async function connectWithQR() {
  if (botState.isManuallyStopped) return;

  try {
    const { state, saveCreds, clearAuth } = await useMongoDBAuthState(process.env.MONGODB_URI);
    botState.clearAuth = clearAuth;
    botState.hasAuthSession = Boolean(state.creds?.registered);

    const sock = makeWASocket({
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'silent' })),
      },
      logger: pino({ level: 'silent' }),
      browser: Browsers.windows('Chrome'),
      syncFullHistory: false,
      markOnlineOnConnect: false,
    });

    botState.sock = sock;
    sock.ev.on('creds.update', saveCreds);
    attachStickerListener(sock);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        if (botState.qrAttempts >= MAX_RETRIES) {
          console.log('QR scan failed 3 times. Stopping bot.');
          botState.lastError = 'QR code was not scanned after 3 attempts. Bot stopped automatically.';
          await stopBot('stopped_max_retries');
          return;
        }

        botState.qrAttempts += 1;
        botState.status = 'qr';

        try {
          const terminalQR = await QRCode.toString(qr, { type: 'terminal', small: true });
          console.log(`\nScan this QR Code (${botState.qrAttempts}/${MAX_RETRIES}):\n${terminalQR}`);

          botState.qrDataUrl = await QRCode.toDataURL(qr, { width: 260, margin: 2 });
        } catch (err) {
          console.error('Failed to generate QR code:', err);
          botState.lastError = err.message;
        }
      }

      if (connection === 'open') {
        console.log('WhatsApp Bot Connected!');
        botState.status = 'connected';
        botState.hasAuthSession = true;
        botState.qrDataUrl = null;
        botState.qrAttempts = 0;
        botState.logoutAttempts = 0;
        botState.lastError = null;
      }

      if (connection === 'close') {
        if (botState.isManuallyStopped || botState.status === 'stopped_max_retries') {
          return;
        }

        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const isLoggedOut = statusCode === DisconnectReason.loggedOut;

        if (isLoggedOut) {
          await clearAuth();
          botState.hasAuthSession = false;
          botState.qrAttempts = 0;
          botState.qrDataUrl = null;

          if (botState.logoutAttempts >= MAX_RETRIES) {
            botState.lastError = 'Logged out from WhatsApp. Stopped after 3 retry attempts.';
            await stopBot('stopped_max_retries');
            return;
          }

          botState.logoutAttempts += 1;
          botState.lastError = `Logged out from WhatsApp. Cleared session and retrying (${botState.logoutAttempts}/${MAX_RETRIES})...`;
          botState.status = 'connecting';

          botState.reconnectTimer = setTimeout(() => {
            connectWithQR().catch(console.error);
          }, 3000);
          return;
        }

        if (!state.creds.registered && botState.qrAttempts >= MAX_RETRIES) {
          botState.lastError = 'Failed to connect after 3 QR attempts. Bot stopped.';
          await stopBot('stopped_max_retries');
          return;
        }

        botState.status = 'connecting';
        botState.reconnectTimer = setTimeout(() => {
          connectWithQR().catch(console.error);
        }, 3000);
      }
    });

  } catch (err) {
    console.error('Connection error:', err);
    botState.lastError = err.message;
    botState.status = 'stopped';
  }
}



const TARGET_CHANNEL_JID = '120363415154392922@newsletter';
const ADMIN_JID = '94719036042@s.whatsapp.net';
const CHANNEL_INVITE_BASE = 'https://whatsapp.com/channel/0029Vb9HG2XLikg0ZY2jAy2g';

function parseByteLength(value) {
  if (value == null) return 0;
  if (typeof value === 'object' && 'low' in value) return Number(value.low) || 0;
  return Number(value) || 0;
}

function getRandomDownloads(min = 50, max = 500) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function unwrapMessage(message) {
  return (
    message?.ephemeralMessage?.message ||
    message?.viewOnceMessage?.message ||
    message?.viewOnceMessageV2?.message ||
    message
  );
}

async function handleChannelSticker(sock, msg, content) {
  const sticker =
    content?.stickerMessage ||
    content?.audioStickerMessage?.message?.stickerMessage;

  if (!sticker) return;

  const serverId = msg.key?.server_id ? String(msg.key.server_id) : null;
  if (!serverId) return;

  const audio =
    sticker.audioMessage ||
    content?.audioStickerMessage?.message?.audioMessage ||
    null;
  const stickerUrl =
    sticker.url ||
    (sticker.directPath ? `https://mmg.whatsapp.net${sticker.directPath}` : null);
  const audioUrl = audio
    ? audio.url || (audio.directPath ? `https://mmg.whatsapp.net${audio.directPath}` : null)
    : null;

  const hasSound = Boolean(audioUrl);
  const durationSec = hasSound && audio.seconds != null ? Number(audio.seconds) : 0;
  const totalBytes = parseByteLength(sticker.fileLength) + parseByteLength(audio?.fileLength);
  const fileSizeKb = Math.round(totalBytes / 1024);
  const shareUrl = `${CHANNEL_INVITE_BASE}/${serverId}`;

  const stickerDoc = {
    id: serverId,
    title: null,
    tags: [],
    hasSound,
    stickerUrl,
    audioUrl,
    isAnimated: Boolean(sticker.isAnimated),
    soundLabel: hasSound ? (durationSec > 0 ? `Audio (${durationSec}s)` : 'Audio') : null,
    durationSec,
    shareUrl,
    caption: null,
    fileSizeKb,
    downloads: getRandomDownloads(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const stickers = await getStickersCollection();
  const result = await stickers.updateOne(
    { id: serverId },
    { $setOnInsert: stickerDoc },
    { upsert: true }
  );

  // Only message the admin when a brand new sticker is inserted
  if (result.upsertedCount > 0) {
    await sock.sendMessage(ADMIN_JID, {
      text: `st${serverId}\n\n${shareUrl}`,
    });
  }
}

async function handleAdminReply(sock, msg, content) {
  // Remove this check if 94719036042 is the exact same account running the bot
  if (msg.key?.fromMe) return;

  const contextInfo = content?.extendedTextMessage?.contextInfo;
  const quotedMessage = contextInfo?.quotedMessage;
  if (!quotedMessage) return;

  const quotedText = (
    quotedMessage.conversation ||
    quotedMessage.extendedTextMessage?.text ||
    ''
  ).trim();

  // Check if the replied-to message starts with "st" followed by a numeric ID
  const match = quotedText.match(/^st(\d+)\b/i);
  if (!match) return;

  const stickerId = match[1];
  const replyText = (
    content?.extendedTextMessage?.text ||
    content?.conversation ||
    ''
  ).trim();

  // Expected format: "title, tag1|tag2|tag3, caption"
  const parts = replyText.split(',');
  if (parts.length < 2 || !parts[0].trim()) {
    await sock.sendMessage(
      msg.key.remoteJid,
      {
        text: `Invalid format for st${stickerId}.\nPlease reply using:\ntitle, tag1|tag2|tag3, caption`,
      },
      { quoted: msg }
    );
    return;
  }

  const [rawTitle, rawTags, ...restCaption] = parts;
  const title = rawTitle.trim();
  const tags = rawTags
    .split('|')
    .map((tag) => tag.trim())
    .filter(Boolean);
  const caption = restCaption.join(',').trim() || null;

  const stickers = await getStickersCollection();
  const result = await stickers.updateOne(
    { id: stickerId },
    {
      $set: {
        title,
        tags,
        caption,
        updatedAt: new Date(),
      },
    }
  );

  if (result.matchedCount === 0) {
    await sock.sendMessage(
      msg.key.remoteJid,
      { text: `Sticker st${stickerId} was not found in the database.` },
      { quoted: msg }
    );
    return;
  }

  await sock.sendMessage(
    msg.key.remoteJid,
    {
      text: [
        `Updated st${stickerId} successfully.`,
        `Title: ${title}`,
        `Tags: ${tags.length ? tags.join(', ') : 'None'}`,
        `Caption: ${caption || 'None'}`,
      ].join('\n'),
    },
    { quoted: msg }
  );
}

function attachStickerListener(sock) {
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const msg of messages) {
      try {
        const jid = msg.key?.remoteJid;
        const altJid = msg.key?.remoteJidAlt;
        const content = unwrapMessage(msg.message);

        if (jid === TARGET_CHANNEL_JID) {
          await handleChannelSticker(sock, msg, content);
        } else if (jid === ADMIN_JID || altJid === ADMIN_JID) {
          await handleAdminReply(sock, msg, content);
        }
      } catch (err) {
        console.error('Sticker listener error:', err);
      }
    }
  });
}