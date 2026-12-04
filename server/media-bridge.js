import express from 'express';
import cors from 'cors';
import mediaRoutes from './routes/media.js';
import { allowPrivateNetworkAccess } from './utils/privateNetworkCors.js';

const app = express();
const PORT = Number(process.env.MEDIA_BRIDGE_PORT || process.env.PORT) || 5005;
const HOST = '127.0.0.1';

app.use(allowPrivateNetworkAccess);
app.use(
  cors({
    origin: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/', (req, res) => {
  res.json({
    ok: true,
    service: 'FocusFlow Local Media Bridge',
    mediaBridge: true,
    supported: process.platform === 'win32',
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'FocusFlow Local Media Bridge',
    mediaBridge: true,
    platform: process.platform,
    supported: process.platform === 'win32',
  });
});

app.use('/api/media', mediaRoutes);

app.listen(PORT, HOST, () => {
  console.log(`[FocusFlow Media Bridge] Đang chạy cục bộ tại http://localhost:${PORT}`);
  if (process.platform !== 'win32') {
    console.warn('[FocusFlow Media Bridge] Hệ điều hành không phải Windows — media hệ thống không được hỗ trợ.');
  }
});

