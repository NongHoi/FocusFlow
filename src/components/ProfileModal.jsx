import React from 'react';
import { Camera, Check, ChevronDown, X } from 'lucide-react';
import { API_BASE_URL } from '../api.js';
import { GLASS_PANEL } from '../constants/workspace.js';
import { AVATAR_BG_PRESETS } from '../data/themes.js';
import { renderUserAvatar } from './UserAvatar.jsx';

export default function ProfileModal({
  open,
  onClose,
  backdropHandlers,
  sessionUser,
  profileDraft,
  setProfileDraft,
  handleSaveProfile,
  handleAvatarFileUpload,
  isRemoteSyncReady,
  profilePasswordOpen,
  setProfilePasswordOpen,
  profileMcpOpen,
  setProfileMcpOpen,
  mcpTokenValue,
  mcpTokenLoading,
  handleGenerateMcpToken,
  profileError,
  profileSaving,
  showToast,
}) {
  if (!open || !sessionUser) return null;

  const mcpUrl = `${
    API_BASE_URL ||
    (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5000')
  }/mcp`;

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        focusflow: {
          url: mcpUrl,
          headers: {
            Authorization: `Bearer ${mcpTokenValue || '<MCP_TOKEN>'}`,
          },
        },
      },
    },
    null,
    2
  );

  return (
    <div
      {...backdropHandlers}
      className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-md flex items-center justify-center p-4 animate-apple-backdrop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md max-h-[calc(100vh-32px)] overflow-y-auto liquid-scroll rounded-3xl ${GLASS_PANEL} p-5 flex flex-col gap-4 animate-apple-sheet`}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Tùy chỉnh hồ sơ cá nhân
            </h3>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
              Cập nhật ảnh đại diện, tên hiển thị, vai trò và bảo mật
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hồ sơ cá nhân"
            className="p-1.5 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveProfile} className="flex flex-col gap-3.5">
          {/* Avatar Preview + Actions */}
          <div className="rounded-2xl bg-white/45 dark:bg-white/[0.06] border border-white/65 dark:border-white/15 p-3.5 flex items-center gap-3.5">
            {renderUserAvatar(
              {
                name: profileDraft.name || sessionUser.name,
                email: sessionUser.email,
                avatarBg: profileDraft.avatarBg,
                avatarUrl: profileDraft.avatarUrl,
              },
              'w-16 h-16 ring-2 ring-white/80 dark:ring-white/20',
              'text-xl'
            )}
            <div className="min-w-0 flex-1 flex flex-col gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {profileDraft.name || sessionUser.name}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
                  <span className="truncate">{sessionUser.email}</span>
                  {sessionUser.authProvider === 'google' && (
                    <span className="px-1.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-200 text-[9.5px] font-bold shrink-0">
                      Google
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="px-2.5 py-1 rounded-full bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/15 text-[10.5px] font-semibold text-indigo-700 dark:text-indigo-200 inline-flex items-center gap-1 cursor-pointer apple-press">
                  <Camera className="w-3 h-3" />
                  <span>Tải ảnh</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFileUpload}
                    className="hidden"
                  />
                </label>
                {profileDraft.avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setProfileDraft((prev) => ({ ...prev, avatarUrl: '' }))}
                    className="px-2.5 py-1 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-[10.5px] font-semibold cursor-pointer apple-press"
                  >
                    Xóa ảnh
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Avatar Gradient Swatches & Theme Sync */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                Màu nền Avatar mặc định
              </span>
              <span className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                {(
                  AVATAR_BG_PRESETS.find((p) => p.cls === profileDraft.avatarBg) ||
                  AVATAR_BG_PRESETS[0]
                ).label}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {AVATAR_BG_PRESETS.map((g) => {
                const selected = profileDraft.avatarBg === g.cls;
                return (
                  <button
                    type="button"
                    key={g.id}
                    title={g.label}
                    onClick={() =>
                      setProfileDraft((prev) => ({ ...prev, avatarBg: g.cls }))
                    }
                    className={`w-7 h-7 rounded-full bg-gradient-to-br ${g.cls} flex items-center justify-center cursor-pointer transition-transform apple-press ${
                      selected
                        ? 'ring-2 ring-offset-2 ring-[#0071E3] scale-110'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5 text-white" />}
                  </button>
                );
              })}
            </div>
            <label className="mt-0.5 flex items-center justify-between gap-2.5 px-3 py-2 rounded-2xl bg-white/45 dark:bg-white/5 border border-white/65 dark:border-white/10 cursor-pointer select-none">
              <div className="min-w-0">
                <span className="block text-[11.5px] font-semibold text-slate-800 dark:text-slate-100">
                  Đổi chủ đề theo màu đã chọn
                </span>
                <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                  Áp dụng màu này cho nút bấm, thanh trượt và màu nền trang
                </span>
              </div>
              <input
                type="checkbox"
                checked={Boolean(profileDraft.useAvatarTheme)}
                onChange={(e) =>
                  setProfileDraft((prev) => ({
                    ...prev,
                    useAvatarTheme: e.target.checked,
                  }))
                }
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${
                  profileDraft.useAvatarTheme
                    ? 'bg-[#0071E3]'
                    : 'bg-slate-300 dark:bg-white/20'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                    profileDraft.useAvatarTheme ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
            </label>
          </div>

          {/* Avatar Image Link */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Link ảnh đại diện (tùy chọn)
            </label>
            <input
              type="text"
              value={profileDraft.avatarUrl}
              onChange={(e) =>
                setProfileDraft((prev) => ({ ...prev, avatarUrl: e.target.value }))
              }
              placeholder="https://... hoặc tải ảnh từ máy ở trên"
              className="w-full px-3 py-2 rounded-2xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/15 text-xs focus:outline-none focus:border-indigo-400"
            />
          </div>

          {/* Name + Role */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Tên hiển thị
              </label>
              <input
                type="text"
                required
                value={profileDraft.name}
                onChange={(e) =>
                  setProfileDraft((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="Tên của bạn..."
                aria-label="Tên hiển thị"
                className="w-full px-3 py-2 rounded-2xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/15 text-xs focus:outline-none focus:border-indigo-400"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Vai trò / Chức danh
              </label>
              <input
                type="text"
                value={profileDraft.role}
                onChange={(e) =>
                  setProfileDraft((prev) => ({ ...prev, role: e.target.value }))
                }
                placeholder="Vd: Designer, Sinh viên..."
                aria-label="Vai trò"
                className="w-full px-3 py-2 rounded-2xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/15 text-xs focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>

          {/* Bio */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Giới thiệu ngắn / Châm ngôn
            </label>
            <textarea
              rows={2}
              maxLength={220}
              value={profileDraft.bio}
              onChange={(e) =>
                setProfileDraft((prev) => ({ ...prev, bio: e.target.value }))
              }
              placeholder="Mục tiêu hoặc câu nhắc tạo cảm hứng mỗi ngày..."
              aria-label="Giới thiệu ngắn"
              className="w-full resize-none px-3 py-2 rounded-2xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/15 text-xs focus:outline-none focus:border-indigo-400"
            />
          </div>

          {/* Change / Set Password (Remote Synced Users) */}
          {isRemoteSyncReady && (
            <div className="flex flex-col">
              <button
                type="button"
                onClick={() => setProfilePasswordOpen((o) => !o)}
                className="self-start text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>
                  {sessionUser.hasPassword === false
                    ? '+ Đặt mật khẩu đăng nhập bằng email'
                    : 'Đổi mật khẩu tài khoản'}
                </span>
              </button>
              <div
                className="apple-collapse"
                data-open={profilePasswordOpen ? 'true' : 'false'}
                aria-hidden={!profilePasswordOpen}
              >
                <div className="apple-collapse-inner">
                  <div className="pt-2 grid grid-cols-1 gap-2">
                    {sessionUser.hasPassword !== false && (
                      <input
                        type="password"
                        value={profileDraft.currentPassword}
                        onChange={(e) =>
                          setProfileDraft((prev) => ({
                            ...prev,
                            currentPassword: e.target.value,
                          }))
                        }
                        placeholder="Mật khẩu hiện tại..."
                        className="w-full px-3 py-2 rounded-2xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/15 text-xs focus:outline-none focus:border-indigo-400"
                      />
                    )}
                    <input
                      type="password"
                      value={profileDraft.newPassword}
                      onChange={(e) =>
                        setProfileDraft((prev) => ({
                          ...prev,
                          newPassword: e.target.value,
                        }))
                      }
                      placeholder="Mật khẩu mới (tối thiểu 4 ký tự)..."
                      className="w-full px-3 py-2 rounded-2xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/15 text-xs focus:outline-none focus:border-indigo-400"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {isRemoteSyncReady && (
            <div className="rounded-2xl bg-white/45 dark:bg-white/5 border border-white/65 dark:border-white/10 p-3">
              <button
                type="button"
                onClick={() => setProfileMcpOpen((o) => !o)}
                className="w-full flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <span>Kết nối công cụ ngoài (MCP)</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 apple-chevron ${profileMcpOpen ? 'rotate-180' : ''}`}
                />
              </button>
              <div
                className="apple-collapse"
                data-open={profileMcpOpen ? 'true' : 'false'}
                aria-hidden={!profileMcpOpen}
              >
                <div className="apple-collapse-inner">
                  <div className="pt-2.5 flex flex-col gap-2 text-[11px]">
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      Dùng đường dẫn và mã truy cập bên dưới để kết nối công cụ bên ngoài (Antigravity, Cursor, Claude...) đọc và cập nhật công việc, mục tiêu, lịch trình hoặc ghi chú qua MCP.
                    </p>
                    <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/70 dark:bg-black/25 border border-white/70 dark:border-white/15">
                      <code className="font-mono-timer text-[10.5px] text-slate-800 dark:text-slate-200 flex-1 truncate">
                        {mcpUrl}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(mcpUrl).catch(() => {});
                          showToast('Đã sao chép đường dẫn MCP');
                        }}
                        className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-white/10 border border-white/70 dark:border-white/15 text-[10px] font-semibold cursor-pointer shrink-0"
                      >
                        Copy URL
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={mcpTokenLoading}
                        onClick={handleGenerateMcpToken}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 ff-accent-bg disabled:opacity-60 text-white text-[11px] font-semibold cursor-pointer apple-press"
                      >
                        {mcpTokenLoading
                          ? 'Đang tạo...'
                          : mcpTokenValue
                            ? 'Đổi mã truy cập'
                            : 'Tạo mã truy cập'}
                      </button>
                      {mcpTokenValue && (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(mcpSnippet).catch(() => {});
                            showToast('Đã sao chép cấu hình JSON');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/15 text-[11px] font-semibold cursor-pointer"
                        >
                          Copy cấu hình JSON
                        </button>
                      )}
                    </div>
                    {mcpTokenValue && (
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/5 dark:bg-black/30 border border-black/5 dark:border-white/10">
                          <code className="font-mono-timer text-[10px] text-emerald-700 dark:text-emerald-300 flex-1 truncate">
                            {mcpTokenValue}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(mcpTokenValue).catch(() => {});
                              showToast('Đã sao chép mã truy cập');
                            }}
                            className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-white/10 border border-white/70 dark:border-white/15 text-[10px] font-semibold cursor-pointer shrink-0"
                          >
                            Copy
                          </button>
                        </div>
                        <span className="text-[10px] text-amber-700 dark:text-amber-300">
                          Lưu mã này ngay vì mã cũ sẽ hết hiệu lực khi bạn tạo mã mới.
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {profileError && (
            <p className="text-[11.5px] font-medium text-rose-600 dark:text-rose-400">
              {profileError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/15 border border-white/70 dark:border-white/15 text-xs font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={profileSaving}
              className="px-5 py-2 rounded-full bg-[#0071E3] hover:bg-[#0077ED] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer shadow-md apple-press"
            >
              {profileSaving ? 'Đang lưu...' : 'Lưu hồ sơ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

