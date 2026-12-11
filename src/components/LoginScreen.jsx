import React from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  SlidersHorizontal,
  Sun,
  User,
  X,
} from 'lucide-react';
import FocusFlowLogo from './FocusFlowLogo.jsx';
import LoginFeatureNetwork from './LoginFeatureNetwork.jsx';
import { renderUserAvatar } from './UserAvatar.jsx';

export default function LoginScreen({
  darkMode,
  setDarkMode,
  setAppearanceOpen,
  authMode,
  setAuthMode,
  authError,
  setAuthError,
  savedAccounts,
  handleQuickLoginSaved,
  handleRemoveSavedAccount,
  handleGoogleSignInClick,
  googleLoading,
  googleGuideOpen,
  handleAuthSubmit,
  authName,
  setAuthName,
  authEmail,
  setAuthEmail,
  authPassword,
  setAuthPassword,
  showPassword,
  setShowPassword,
  rememberAccount,
  setRememberAccount,
  authLoading,
  handleGuestLogin,
  dbConnected,
}) {
  return (
    <div className="relative z-10 w-full min-h-[calc(100vh-24px)] lg:h-full lg:overflow-y-auto liquid-scroll flex flex-col items-center justify-center p-2 sm:p-4 lg:p-6">
      {/* Top Floating Brand & Controls */}
      <div className="fixed top-4 left-4 z-30 hidden sm:flex items-center px-3 py-1.5 rounded-full liquid-panel border border-white/70 dark:border-white/20 shadow-[inset_0_1px_1px_rgba(255,255,255,0.7),0_6px_18px_rgba(15,23,42,0.08)]">
        <FocusFlowLogo size={22} withWordmark wordmarkSizeClass="text-[13.5px]" />
      </div>
      <div className="fixed top-4 right-4 z-30 flex items-center gap-2">
        <button
          onClick={() => setAppearanceOpen((o) => !o)}
          className="h-9 px-3.5 rounded-full liquid-panel border border-white/70 dark:border-white/20 text-xs font-semibold flex items-center gap-1.5 apple-press cursor-pointer shadow-[inset_0_1px_1px_rgba(255,255,255,0.7),0_6px_18px_rgba(15,23,42,0.08)]"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Kính & Nền</span>
        </button>
        <button
          onClick={() => setDarkMode((d) => !d)}
          aria-label="Đổi Sáng / Tối"
          className="w-9 h-9 rounded-full liquid-panel border border-white/70 dark:border-white/20 flex items-center justify-center text-slate-700 dark:text-amber-300 apple-press cursor-pointer shadow-[inset_0_1px_1px_rgba(255,255,255,0.7),0_6px_18px_rgba(15,23,42,0.08)]"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      <LoginFeatureNetwork darkMode={darkMode}>
        <div className="w-full rounded-[28px] liquid-panel border border-white/75 dark:border-white/15 bg-white/65 dark:bg-slate-900/70 backdrop-blur-2xl p-6 sm:p-7 flex flex-col gap-5 animate-apple-sheet shadow-[inset_0_1px_1px_rgba(255,255,255,0.85),0_24px_64px_rgba(15,23,42,0.14)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.14),0_28px_72px_rgba(0,0,0,0.55)]">
          {/* Compact Brand Header */}
          <div className="flex flex-col items-center text-center gap-2.5">
            <FocusFlowLogo
              size={48}
              className="drop-shadow-[0_12px_24px_rgba(0,0,0,0.24)]"
            />
            <div>
              <h1 className="text-[20px] font-bold tracking-[-0.025em] text-slate-900 dark:text-white leading-tight">
                {authMode === 'login' ? 'Đăng nhập FocusFlow' : 'Tạo tài khoản'}
              </h1>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                {authMode === 'login'
                  ? 'Tiếp tục không gian làm việc của bạn'
                  : 'Đồng bộ công việc và ghi chú mọi nơi'}
              </p>
            </div>
          </div>

          {/* Segmented Mode Switcher */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-900/[0.05] dark:bg-white/[0.07] border border-white/50 dark:border-white/10">
            {[
              { id: 'login', label: 'Đăng nhập' },
              { id: 'register', label: 'Đăng ký' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setAuthMode(tab.id);
                  setAuthError('');
                }}
                className={`py-1.5 rounded-lg text-[12px] font-semibold transition-all cursor-pointer ${
                  authMode === tab.id
                    ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Saved Accounts — Quick Switcher */}
          {savedAccounts.length > 0 && authMode === 'login' && (
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-0.5">
                Tài khoản đã lưu
              </span>
              <div className="flex flex-col gap-1.5 max-h-[124px] overflow-y-auto liquid-scroll pr-0.5">
                {savedAccounts.map((acc) => (
                  <div
                    key={acc.id}
                    onClick={() => handleQuickLoginSaved(acc)}
                    className="group flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-white/75 hover:bg-white dark:bg-white/[0.08] dark:hover:bg-white/[0.14] border border-white/80 dark:border-white/12 cursor-pointer transition-all apple-press"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {renderUserAvatar(acc, 'w-7 h-7', 'text-[11px]')}
                      <div className="min-w-0 text-left">
                        <div className="text-[12px] font-semibold text-slate-900 dark:text-white truncate">
                          {acc.name}
                        </div>
                        <div className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                          {acc.email}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => handleRemoveSavedAccount(e, acc.id)}
                        title="Quên tài khoản này"
                        className="opacity-70 lg:opacity-0 lg:group-hover:opacity-100 p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-400 hover:text-rose-500 transition-opacity cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0071E3] transition-colors" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Google Sign-In */}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleGoogleSignInClick}
              disabled={googleLoading}
              className="w-full h-10 rounded-xl bg-white/90 hover:bg-white dark:bg-white/10 dark:hover:bg-white/16 border border-black/[0.08] dark:border-white/15 text-slate-800 dark:text-white text-[13px] font-semibold flex items-center justify-center gap-2.5 apple-press cursor-pointer shadow-xs disabled:opacity-60 transition-all"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>{googleLoading ? 'Đang mở Google...' : 'Tiếp tục với Google'}</span>
            </button>

            <div
              className="apple-collapse"
              data-open={googleGuideOpen ? 'true' : 'false'}
              aria-hidden={!googleGuideOpen}
            >
              <div className="apple-collapse-inner">
                <div className="rounded-xl bg-amber-500/10 dark:bg-amber-400/10 border border-amber-400/30 p-3 text-[11px] text-slate-700 dark:text-slate-200 flex flex-col gap-1 leading-relaxed">
                  <div className="font-bold text-amber-800 dark:text-amber-200">
                    Cấu hình Google Sign-In (.env)
                  </div>
                  <p>
                    Thêm{' '}
                    <code className="px-1 py-0.5 rounded bg-black/5 dark:bg-white/10 font-mono-timer text-[10px]">
                      GOOGLE_CLIENT_ID=...
                    </code>{' '}
                    vào file <code className="font-mono-timer text-[10px]">.env</code> rồi khởi động lại máy chủ.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-[11px] text-slate-400 dark:text-slate-500">
              <div className="flex-1 h-px bg-black/[0.07] dark:bg-white/10" />
              <span>hoặc</span>
              <div className="flex-1 h-px bg-black/[0.07] dark:bg-white/10" />
            </div>
          </div>

          {/* Email & Password Form */}
          <form onSubmit={handleAuthSubmit} className="flex flex-col gap-2.5">
            {authMode === 'register' && (
              <div className="flex items-center gap-2.5 h-10 px-3 rounded-xl bg-white/80 dark:bg-white/[0.07] border border-black/[0.08] dark:border-white/15 focus-within:border-[#0071E3] focus-within:ring-2 focus-within:ring-[#0071E3]/20 transition-all">
                <User className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Họ và tên"
                  className="flex-1 min-w-0 bg-transparent text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                />
              </div>
            )}

            <div className="flex items-center gap-2.5 h-10 px-3 rounded-xl bg-white/80 dark:bg-white/[0.07] border border-black/[0.08] dark:border-white/15 focus-within:border-[#0071E3] focus-within:ring-2 focus-within:ring-[#0071E3]/20 transition-all">
              <Mail className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="Email"
                className="flex-1 min-w-0 bg-transparent text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2.5 h-10 px-3 rounded-xl bg-white/80 dark:bg-white/[0.07] border border-black/[0.08] dark:border-white/15 focus-within:border-[#0071E3] focus-within:ring-2 focus-within:ring-[#0071E3]/20 transition-all">
              <Lock className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="Mật khẩu"
                className="flex-1 min-w-0 bg-transparent text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {authError && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 px-3 py-2 text-[11.5px] font-medium text-rose-600 dark:text-rose-300 text-center">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={() => setRememberAccount((r) => !r)}
              className="flex items-center gap-2 py-0.5 self-start cursor-pointer select-none"
            >
              <span
                className={`w-4 h-4 rounded-[5px] border flex items-center justify-center transition-all ${
                  rememberAccount
                    ? 'bg-[#0071E3] ff-accent-bg border-[#0071E3] ff-accent-border text-white shadow-xs'
                    : 'bg-white/60 dark:bg-white/10 border-slate-300 dark:border-white/25'
                }`}
              >
                {rememberAccount && <Check className="w-3 h-3" strokeWidth={2.5} />}
              </span>
              <span className="text-[12px] font-medium text-slate-600 dark:text-slate-300">
                Ghi nhớ đăng nhập
              </span>
            </button>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full h-10 mt-0.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] ff-accent-bg disabled:opacity-60 text-white text-[13.5px] font-semibold flex items-center justify-center gap-2 apple-press cursor-pointer shadow-[0_8px_20px_rgba(0,113,227,0.28)] transition-all"
            >
              <span>
                {authLoading
                  ? 'Đang kết nối...'
                  : authMode === 'login'
                    ? 'Đăng nhập'
                    : 'Tạo tài khoản'}
              </span>
              {!authLoading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          {/* Footer */}
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-black/[0.06] dark:border-white/10 text-[11.5px]">
            <button
              type="button"
              onClick={handleGuestLogin}
              className="font-medium text-slate-600 hover:text-[#0071E3] dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer"
            >
              Dùng thử chế độ Khách →
            </button>
            <span className="inline-flex items-center gap-1.5 text-[10.5px] text-slate-500 dark:text-slate-400 shrink-0">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  dbConnected ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
              />
              {dbConnected ? 'Trực tuyến' : 'Ngoại tuyến'}
            </span>
          </div>
        </div>
      </LoginFeatureNetwork>
    </div>
  );
}

