import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { isDbConnected } from '../config/db.js';

function getJwtSecret() {
  return process.env.JWT_SECRET || 'focusflow_local_jwt_secret_2026';
}

export function signAuthToken(userId) {
  return jwt.sign({ userId: String(userId) }, getJwtSecret(), { expiresIn: '30d' });
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret());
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
