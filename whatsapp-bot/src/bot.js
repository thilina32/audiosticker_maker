import makeWASocket, {
  useMultiFileAuthState,
  Browsers,
  makeCacheableSignalKeyStore,
  DisconnectReason,
} from 'baileys';
import pino from 'pino';
import QRCode from 'qrcode';
import { rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const MAX_RETRIES = 3;
const AUTH_FOLDER = 'auth_info_baileys';

const botState = {
  sock: null,
  status: 'stopped', // 'stopped' | 'connecting' | 'qr' | 'connected' | 'stopped_max_retries'
  qrDataUrl: null,
  qrAttempts: 0,
  logoutAttempts: 0,
  isManuallyStopped: true,
  reconnectTimer: null,
  lastError: null,
  hasAuthSession: existsSync(AUTH_FOLDER),
};

export function getBotStatus() {
  botState.hasAuthSession = existsSync(AUTH_FOLDER);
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
  await rm(AUTH_FOLDER, { recursive: true, force: true });
  botState.qrAttempts = 0;
  botState.logoutAttempts = 0;
  botState.lastError = null;
  return getBotStatus();
}

async function connectWithQR() {
  if (botState.isManuallyStopped) return;

  try {
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER);
    botState.hasAuthSession = true;

    const sock = makeWASocket({
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'silent' })),
      },
      logger: pino({ level: 'silent' }),
      browser: Browsers.android('Chrome'),
      syncFullHistory: false,
      markOnlineOnConnect: false,
    });

    botState.sock = sock;
    sock.ev.on('creds.update', saveCreds);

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
          await rm(AUTH_FOLDER, { recursive: true, force: true });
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