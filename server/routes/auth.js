import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { requireAuth, requireDb, signAuthToken, signMcpToken } from '../middleware/auth.js';
import { broadcastToUser } from '../utils/realtime.js';

const router = Router();

function sanitizeAvatarUrl(raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^https?:\/\//i.test(val) && val.length <= 1500) return val;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(val) && val.length <= 1_500_000) {
    return val;
  }
  return null;
}

function serializeUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role || 'Thành viên',
    bio: user.bio || '',
    avatarUrl: user.avatarUrl || '',
    avatarBg: user.avatarBg || 'from-[#0A84FF] to-[#0071E3]',
    authProvider: user.authProvider || 'local',
    hasPassword: Boolean(user.passwordHash),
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

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu chưa chính xác.' });
    }

    if (!user.passwordHash) {
      return res.status(401).json({
        error: 'Tài khoản này đăng nhập bằng Google. Hãy dùng nút Tiếp tục với Google.',
      });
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

router.get('/google/config', (req, res) => {
  const clientId = String(process.env.GOOGLE_CLIENT_ID || '').trim();
  res.json({ enabled: Boolean(clientId), clientId });
});

router.post('/google', requireDb, async (req, res) => {
  try {
    const clientId = String(process.env.GOOGLE_CLIENT_ID || '').trim();
    if (!clientId) {
      return res.status(503).json({
        error: 'Máy chủ chưa cấu hình GOOGLE_CLIENT_ID trong .env.',
      });
    }

    const credential = String(req.body?.credential || '').trim();
    const accessToken = String(req.body?.accessToken || '').trim();
    if (!credential && !accessToken) {
      return res.status(400).json({ error: 'Thiếu token xác thực Google.' });
    }

    let googleProfile = null;
    if (credential) {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
      );
      const info = await verifyRes.json().catch(() => null);
      if (!verifyRes.ok || !info) {
        return res.status(401).json({ error: 'Google ID token không hợp lệ hoặc đã hết hạn.' });
      }
      if (info.aud !== clientId) {
        return res.status(401).json({ error: 'Google Client ID không khớp cấu hình máy chủ.' });
      }
      const verified = info.email_verified === true || info.email_verified === 'true';
      if (!verified || !info.email) {
        return res.status(401).json({ error: 'Email Google chưa được xác minh.' });
      }
      googleProfile = {
        googleId: String(info.sub || ''),
        email: String(info.email).trim().toLowerCase(),
        name: String(info.name || info.email.split('@')[0]).trim(),
        avatarUrl: sanitizeAvatarUrl(info.picture) || '',
      };
    } else {
      const [tokenInfoRes, userInfoRes] = await Promise.all([
        fetch(
          `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
        ),
        fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` },
        }),
      ]);
      const tokenInfo = await tokenInfoRes.json().catch(() => null);
      const userInfo = await userInfoRes.json().catch(() => null);
      if (!tokenInfoRes.ok || !userInfoRes.ok || !tokenInfo || !userInfo) {
        return res.status(401).json({ error: 'Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn.' });
      }
      const aud = tokenInfo.aud || tokenInfo.azp;
      if (aud !== clientId) {
        return res.status(401).json({ error: 'Google Client ID không khớp cấu hình máy chủ.' });
      }
      const verified = userInfo.email_verified === true || userInfo.email_verified === 'true';
      if (!verified || !userInfo.email) {
        return res.status(401).json({ error: 'Email Google chưa được xác minh.' });
      }
      googleProfile = {
        googleId: String(userInfo.sub || ''),
        email: String(userInfo.email).trim().toLowerCase(),
        name: String(userInfo.name || userInfo.email.split('@')[0]).trim(),
        avatarUrl: sanitizeAvatarUrl(userInfo.picture) || '',
      };
    }

    let user = await User.findOne({ email: googleProfile.email });
    if (!user) {
      user = await User.create({
        name: googleProfile.name.length >= 2 ? googleProfile.name : 'Người dùng Google',
        email: googleProfile.email,
        passwordHash: '',
        authProvider: 'google',
        googleId: googleProfile.googleId,
        role: 'Tài khoản Google',
        avatarUrl: googleProfile.avatarUrl,
        avatarBg: 'from-[#0A84FF] to-[#0071E3]',
      });
    } else {
      let dirty = false;
      if (!user.googleId && googleProfile.googleId) {
        user.googleId = googleProfile.googleId;
        dirty = true;
      }
      if (!user.avatarUrl && googleProfile.avatarUrl) {
        user.avatarUrl = googleProfile.avatarUrl;
        dirty = true;
      }
      if (dirty) await user.save();
    }

    const token = signAuthToken(user._id);
    return res.json({ token, user: serializeUser(user) });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Lỗi xác thực Google.' });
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

router.patch('/profile', requireDb, requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    }

    if (req.body.name !== undefined) {
      const cleanName = String(req.body.name || '').trim();
      if (cleanName.length < 2) {
        return res.status(400).json({ error: 'Tên hiển thị cần ít nhất 2 ký tự.' });
      }
      user.name = cleanName.slice(0, 60);
    }

    if (req.body.role !== undefined) {
      user.role = String(req.body.role || '').trim().slice(0, 60) || 'Thành viên';
    }

    if (req.body.bio !== undefined) {
      user.bio = String(req.body.bio || '').trim().slice(0, 220);
    }

    if (req.body.avatarBg !== undefined) {
      const bg = String(req.body.avatarBg || '').trim();
      if (bg) user.avatarBg = bg.slice(0, 120);
    }

    if (req.body.avatarUrl !== undefined) {
      const cleanAvatar = sanitizeAvatarUrl(req.body.avatarUrl);
      if (cleanAvatar === null) {
        return res.status(400).json({
          error: 'Ảnh đại diện không hợp lệ hoặc vượt quá kích thước cho phép.',
        });
      }
      user.avatarUrl = cleanAvatar;
    }

    const newPassword = String(req.body.newPassword || '');
    if (newPassword) {
      if (newPassword.length < 4) {
        return res.status(400).json({ error: 'Mật khẩu mới cần tối thiểu 4 ký tự.' });
      }
      if (user.passwordHash) {
        const currentPassword = String(req.body.currentPassword || '');
        const match = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!match) {
          return res.status(400).json({ error: 'Mật khẩu hiện tại chưa chính xác.' });
        }
      }
      user.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    await user.save();
    return res.json({ user: serializeUser(user) });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Không thể cập nhật hồ sơ.' });
  }
});

router.patch('/preferences', requireDb, requireAuth, async (req, res) => {
  try {
    const allowed = [
      'darkMode',
      'glassOpacity',
      'glassBlur',
      'bgPresetId',
      'customBgUrl',
      'customBgType',
      'liveBgEffect',
      'useAvatarTheme',
    ];
    const update = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        update[`preferences.${key}`] = req.body[key];
      }
    }
    const user = await User.findByIdAndUpdate(
      req.userId,
      { $set: update },
      { returnDocument: 'after' }
    );
    if (!user) {
      return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    }
    broadcastToUser(req.userId, { type: 'sync', resource: 'preferences' });
    return res.json({ preferences: user.preferences });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/mcp-token', requireDb, requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    }
    const rotate = req.body?.rotate !== false;
    if (rotate || !user.mcpTokenVersion) {
      user.mcpTokenVersion = (Number(user.mcpTokenVersion) || 0) + 1;
      await user.save();
    }
    const token = signMcpToken(user._id, user.mcpTokenVersion);
    return res.json({
      token,
      mcpTokenVersion: user.mcpTokenVersion,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Không thể tạo MCP token.' });
  }
});

export default router;

