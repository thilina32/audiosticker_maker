import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getBotStatus, startBot, stopBot, clearAuthSession } from './bot.js';
import { processAndSendSticker } from './stickerSender.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const upload = multer({ storage: multer.memoryStorage() });

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Web Dashboard at /
app.get('/', (req, res) => {
  res.sendFile(join(__dirname, '..', 'public', 'index.html'));
});

// Bot Status & Control Endpoints
app.get('/api/status', (req, res) => {
  res.json(getBotStatus());
});

app.post('/api/start', async (req, res) => {
  try {
    const status = await startBot();
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/stop', async (req, res) => {
  try {
    const status = await stopBot('stopped');
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/clear-auth', async (req, res) => {
  try {
    const status = await clearAuthSession();
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Send Sticker Endpoint (supports JSON URLs/Base64 and multipart/form-data file uploads)
app.post(
  '/sendSticker',
  upload.fields([
    { name: 'webp', maxCount: 1 },
    { name: 'wav', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const { countryCode, phoneNumber, title, author } = req.body;
      const webpInput = req.files?.webp?.[0]?.buffer || req.body.webp;
      const wavInput = req.files?.wav?.[0]?.buffer || req.body.wav;

      const result = await processAndSendSticker({
        countryCode,
        phoneNumber,
        title,
        author,
        webp: webpInput,
        wav: wavInput,
      });

      res.json({ success: true, ...result });
    } catch (err) {
      console.error('Error in /sendSticker:', err);
      res.status(400).json({ success: false, error: err.message });
    }
  }
);

const PORT = process.env.BOT_PORT || 3000;
app.listen(PORT, async () => {
  console.log(`Server running at http://localhost:${PORT}`);

  console.log("bot is starting..");
  const status = await startBot();
  console.log("bot started!");
  console.log(status)

});