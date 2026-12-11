import mongoose from 'mongoose';

const preferencesSchema = new mongoose.Schema(
  {
    darkMode: { type: Boolean, default: false },
    glassOpacity: { type: Number, default: 45, min: 10, max: 85 },
    glassBlur: { type: Number, default: 32, min: 0, max: 48 },
    bgPresetId: { type: String, default: 'aqua-lavender' },
    customBgUrl: { type: String, default: '' },
    customBgType: { type: String, enum: ['image', 'video'], default: 'image' },
    liveBgEffect: { type: String, default: 'none' },
    useAvatarTheme: { type: Boolean, default: false },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: '' },
    authProvider: { type: String, enum: ['local', 'google'], default: 'local' },
    googleId: { type: String, default: '' },
    role: { type: String, default: 'Thành viên', trim: true, maxlength: 60 },
    bio: { type: String, default: '', trim: true, maxlength: 220 },
    avatarUrl: { type: String, default: '' },
    avatarBg: { type: String, default: 'from-[#0A84FF] to-[#0071E3]' },
    mcpTokenVersion: { type: Number, default: 1 },
    preferences: { type: preferencesSchema, default: () => ({}) },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);

