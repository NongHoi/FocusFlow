import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { requireAuth, requireDb, signAuthToken } from '../middleware/auth.js';
import { seedUserData } from '../utils/seedUserData.js';
import { broadcastToUser } from '../utils/realtime.js';

const router = Router();

function serializeUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    avatarBg: user.avatarBg,
    preferences: user.preferences,
  };
}

router.post('/register', requireDb, async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (name.length < 2) {
      return res.status(400).json({ error: 'Tên hiển thị cần ít nhất 2 ký tự.' });
    }
    if (!email.includes('@')) {
      return res.status(400).json({ error: 'Email không hợp lệ.' });
    }
    if (password.length < 4) {
      return res.status(400).json({ error: 'Mật khẩu cần tối thiểu 4 ký tự.' });
    }

    const exists = await User.findOne({ email });
    if (exists) {
      return res.status(409).json({ error: 'Email này đã được đăng ký.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      passwordHash,
      avatarBg: 'from-emerald-500 to-teal-600',
    });

    await seedUserData(user._id);
    const token = signAuthToken(user._id);

    return res.status(201).json({ token, user: serializeUser(user) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Lỗi tạo tài khoản.' });
  }
});

router.post('/login', requireDb, async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ email và mật khẩu.' });
    }

    let user = await User.findOne({ email });

    // Tự động khởi tạo tài khoản mẫu nhoi@focusflow.app / 123456 nếu lần đầu chạy DB trống
    if (!user && email === 'nhoi@focusflow.app' && password === '123456') {
      const passwordHash = await bcrypt.hash('123456', 10);
      user = await User.create({
        name: 'Nhoi',
        email: 'nhoi@focusflow.app',
        passwordHash,
        avatarBg: 'from-[#0A84FF] to-[#0071E3]',
      });
      await seedUserData(user._id);
    }

    if (!user) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu chưa chính xác.' });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu chưa chính xác.' });
    }

    const token = signAuthToken(user._id);
    return res.json({ token, user: serializeUser(user) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Lỗi đăng nhập.' });
  }
});

router.get('/me', requireDb, requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    }
    return res.json({ user: serializeUser(user) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch('/preferences', requireDb, requireAuth, async (req, res) => {
  try {
    const allowed = ['darkMode', 'glassOpacity', 'glassBlur', 'bgPresetId', 'customBgUrl'];
    const update = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        update[`preferences.${key}`] = req.body[key];
      }
    }
    const user = await User.findByIdAndUpdate(req.userId, { $set: update }, { new: true });
    if (!user) {
      return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    }
    broadcastToUser(req.userId, { type: 'sync' });
    return res.json({ preferences: user.preferences });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;

