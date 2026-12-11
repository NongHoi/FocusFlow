import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { isDbConnected } from '../config/db.js';
import { User } from '../models/User.js';

function getJwtSecret() {
  return process.env.JWT_SECRET || 'focusflow_local_jwt_secret_2026';
}

export function signAuthToken(userId) {
  return jwt.sign({ userId: String(userId) }, getJwtSecret(), { expiresIn: '30d' });
}

export function signMcpToken(userId, tokenVersion = 1) {
  return jwt.sign(
    { userId: String(userId), scope: 'mcp', tokenVersion: Number(tokenVersion) || 1 },
    getJwtSecret(),
    { expiresIn: '365d' }
  );
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret());
}

export function extractRequestToken(req) {
  const header = req.headers?.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  const altHeader = req.headers?.['x-mcp-token'] || req.headers?.['x-api-key'] || '';
  if (altHeader) {
    return String(altHeader).trim();
  }
  return String(req.query?.token || '').trim();
}

export async function resolveMcpUser(req) {
  const token = extractRequestToken(req);
  if (!token) {
    return { error: 'Thiếu token xác thực MCP (Authorization: Bearer <token>).', status: 401 };
  }

  const staticKey = String(process.env.MCP_API_KEY || '').trim();
  if (staticKey && token === staticKey) {
    const configuredId = String(process.env.MCP_USER_ID || '').trim();
    const configuredEmail = String(process.env.MCP_USER_EMAIL || '').trim().toLowerCase();
    let user = null;
    if (configuredId && mongoose.isValidObjectId(configuredId)) {
      user = await User.findById(configuredId).select('_id name email');
    } else if (configuredEmail) {
      user = await User.findOne({ email: configuredEmail }).select('_id name email');
    }
    if (!user) {
      return {
        error: 'MCP_API_KEY hợp lệ nhưng chưa cấu hình MCP_USER_ID hoặc MCP_USER_EMAIL.',
        status: 500,
      };
    }
    return { userId: String(user._id), user };
  }

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch {
    return { error: 'MCP token không hợp lệ hoặc đã hết hạn.', status: 401 };
  }

  const user = await User.findById(payload.userId).select('_id name email mcpTokenVersion');
  if (!user) {
    return { error: 'Không tìm thấy tài khoản cho MCP token này.', status: 401 };
  }

  if (payload.scope === 'mcp') {
    const currentVer = Number(user.mcpTokenVersion) || 1;
    if (Number(payload.tokenVersion) !== currentVer) {
      return { error: 'MCP token đã bị thu hồi hoặc đã tạo token mới.', status: 401 };
    }
  }

  return { userId: String(user._id), user };
}

export function requireDb(req, res, next) {
  if (!isDbConnected()) {
    return res.status(503).json({
      error: 'Chưa kết nối MongoDB Atlas. Hãy cấu hình MONGODB_URI trong file .env.',
    });
  }
  return next();
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ error: 'Thiếu token xác thực.' });
  }
  try {
    const payload = jwt.verify(token, getJwtSecret());
    req.userId = payload.userId;
    return next();
  } catch {
    return res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
  }
}

export function validateObjectIdParam(paramName = 'id') {
  return (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params[paramName])) {
      return res.status(400).json({ error: `ID không hợp lệ (${paramName}).` });
    }
    return next();
  };
}
