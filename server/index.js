import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { connectDB, isDbConnected } from './config/db.js';
import authRoutes from './routes/auth.js';
import workspaceRoutes from './routes/workspace.js';
import mediaRoutes from './routes/media.js';
import { verifyAuthToken } from './middleware/auth.js';
import { addSseClient } from './utils/realtime.js';

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'FocusFlow Backend',
    dbConnected: isDbConnected(),
    dbState: mongoose.connection.readyState,
    hasUri: Boolean((process.env.MONGODB_URI || '').trim()),
  });
});

app.get('/api/stream', (req, res) => {
  const header = req.headers.authorization || '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const token = String(req.query.token || bearer || '').trim();
  if (!token) {
    return res.status(401).json({ error: 'Thiếu token xác thực SSE.' });
  }
  let userId;
  try {
    const payload = verifyAuthToken(token);
    userId = payload.userId;
  } catch {
    return res.status(401).json({ error: 'Token SSE không hợp lệ.' });
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, serverTime: new Date().toISOString() })}\n\n`);

  const removeClient = addSseClient(userId, res);
  const heartbeat = setInterval(() => {
    try {
      res.write(`: ping ${Date.now()}\n\n`);
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    removeClient();
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api', workspaceRoutes);

async function start() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`[FocusFlow API] Server đang chạy tại http://localhost:${PORT}`);
  });
}

start();

