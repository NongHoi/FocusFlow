import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { connectDB, isDbConnected } from './config/db.js';
import authRoutes from './routes/auth.js';
import workspaceRoutes from './routes/workspace.js';
import mediaRoutes from './routes/media.js';
import { requireDb, resolveMcpUser, verifyAuthToken } from './middleware/auth.js';
import { addSseClient } from './utils/realtime.js';
import { allowPrivateNetworkAccess } from './utils/privateNetworkCors.js';
import { createFocusFlowMcpServer } from './mcp/focusflowMcp.js';

dotenv.config();
dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env') });

function normalizeOrigin(origin) {
  return String(origin || '').trim().replace(/\/+$/, '');
}

function parseAllowedOrigins(raw) {
  return String(raw || '')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);
}

function isOriginAllowed(origin, allowedOrigins) {
  if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes('*')) {
    return true;
  }
  const normalized = normalizeOrigin(origin);
  return allowedOrigins.some((pattern) => {
    if (pattern === normalized) return true;
    if (pattern.includes('*')) {
      const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
      return new RegExp(`^${escaped}$`, 'i').test(normalized);
    }
    return false;
  });
}

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const allowedOrigins = parseAllowedOrigins(process.env.CORS_ORIGIN || process.env.FRONTEND_URL);

app.use(allowPrivateNetworkAccess);
app.use(
  cors({
    origin(origin, callback) {
      callback(null, isOriginAllowed(origin, allowedOrigins));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'x-mcp-token',
      'x-api-key',
      'mcp-session-id',
      'mcp-protocol-version',
      'last-event-id',
    ],
    exposedHeaders: ['mcp-session-id'],
  })
);
app.use(express.json({ limit: '10mb' }));

app.get('/', (req, res) => {
  res.json({
    ok: true,
    service: 'FocusFlow Backend',
    health: '/api/health',
    mcp: '/mcp',
  });
});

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

async function handleMcpRequest(req, res) {
  const auth = await resolveMcpUser(req);
  if (auth.error) {
    if (auth.status === 401) {
      res.setHeader('WWW-Authenticate', 'Bearer');
    }
    return res.status(auth.status).json({
      jsonrpc: '2.0',
      error: { code: -32001, message: auth.error },
      id: null,
    });
  }

  let server;
  let transport;
  try {
    server = createFocusFlowMcpServer(auth.userId);
    transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    res.on('close', () => {
      transport?.close().catch(() => {});
      server?.close().catch(() => {});
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error('[FocusFlow MCP] Error handling request:', err);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'Lỗi máy chủ FocusFlow MCP.' },
        id: null,
      });
    }
  }
}

app.all(['/mcp', '/api/mcp'], requireDb, handleMcpRequest);

async function start() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`[FocusFlow API] Server đang chạy tại http://localhost:${PORT}`);
  });
}

start();

