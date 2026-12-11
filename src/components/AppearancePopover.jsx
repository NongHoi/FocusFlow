import React from 'react';
import { Image as ImageIcon, SlidersHorizontal, Upload, X } from 'lucide-react';
import { GLASS_PANEL } from '../constants/workspace.js';
import { BG_PRESETS, LIVE_BG_EFFECTS } from '../data/themes.js';
import { deleteLocalBgVideo } from '../utils/mediaStorage.js';

export default function AppearancePopover({
  open,
  onClose,
  sessionUser,
  glassOpacity,
  setGlassOpacity,
  glassBlur,
  setGlassBlur,
  bgPresetId,
  setBgPresetId,
  customBgUrl,
  setCustomBgUrl,
  setCustomBgType,
  customUrlInput,
  setCustomUrlInput,
  customUrlMediaKind,
  setCustomUrlMediaKind,
  liveBgEffect,
  setLiveBgEffect,
  setUseAvatarTheme,
  useAvatarTheme,
  beginPrefDrag,
  prefDirtyAtRef,
  commitPreferencesToServer,
  handleApplyCustomUrl,
  handleUploadBg,
  handleClearCustomBg,
  showToast,
}) {
  if (!open) return null;

  return (
    <div
      className={`fixed top-[68px] lg:top-[76px] left-3 right-3 sm:left-auto sm:right-6 ${
        sessionUser ? 'lg:right-[360px]' : 'lg:right-4'
      } z-40 sm:w-[356px] max-h-[calc(100vh-96px)] overflow-y-auto liquid-scroll rounded-2xl ${GLASS_PANEL} p-4 flex flex-col gap-4 animate-apple-sheet`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-indigo-600 dark:text-indigo-300" />
          <h3 className="text-xs font-bold tracking-tight">Giao diện & Hình nền</h3>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              setGlassOpacity(45);
              setGlassBlur(32);
              setBgPresetId('aqua-lavender');
              setCustomBgUrl('');
              setCustomBgType('image');
              setCustomUrlInput('');
              setLiveBgEffect('none');
              setUseAvatarTheme(false);
              deleteLocalBgVideo(sessionUser?.id || 'guest').catch(() => {});
              commitPreferencesToServer({
                glassOpacity: 45,
                glassBlur: 32,
                bgPresetId: 'aqua-lavender',
                customBgUrl: '',
                customBgType: 'image',
                liveBgEffect: 'none',
                useAvatarTheme: false,
              });
              showToast('Đã khôi phục mặc định');
            }}
            title="Khôi phục mặc định"
            className="text-[11px] font-medium px-2 py-1 rounded-lg hover:bg-white/50 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            Mặc định
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/50 dark:hover:bg-white/10 text-slate-500 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Độ trong suốt kính */}
      <div className="flex flex-col gap-2 rounded-xl bg-white/40 dark:bg-white/5 border border-white/55 dark:border-white/10 p-3">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Độ trong suốt hiệu ứng
          </span>
          <span className="font-mono-timer font-semibold text-indigo-700 dark:text-indigo-300">
            {Math.max(10, Math.min(85, 100 - glassOpacity))}% trong suốt
          </span>
        </div>
        <div className="relative h-6 flex items-center touch-none select-none">
          <div className="w-full h-1.5 rounded-full bg-slate-900/12 dark:bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400 ff-accent-bg"
              style={{
                width: `${Math.max(0, Math.min(100, ((100 - glassOpacity - 10) / 75) * 100))}%`,
              }}
            />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-indigo-600 dark:border-indigo-400 ff-accent-border shadow-md"
            style={{
              left: `${Math.max(0, Math.min(100, ((100 - glassOpacity - 10) / 75) * 100))}%`,
            }}
          />
          <input
            type="range"
            min={10}
            max={85}
            step={1}
            value={Math.max(10, Math.min(85, 100 - glassOpacity))}
            aria-label="Độ trong suốt hiệu ứng"
            onPointerDown={beginPrefDrag}
            onTouchStart={beginPrefDrag}
            onChange={(e) => {
              prefDirtyAtRef.current = Date.now();
              setGlassOpacity(100 - Number(e.target.value));
            }}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer touch-none"
          />
        </div>
        <div className="flex items-center justify-between gap-1.5 pt-0.5">
          {[
            { label: 'Mờ đục', opacity: 72 },
            { label: 'Chuẩn', opacity: 45 },
            { label: 'Trong veo', opacity: 20 },
          ].map((preset) => (
            <button
              key={preset.label}
              onClick={() => {
                prefDirtyAtRef.current = Date.now();
                setGlassOpacity(preset.opacity);
              }}
              className={`flex-1 py-1 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${
                Math.abs(glassOpacity - preset.opacity) <= 3
                  ? 'bg-indigo-600/90 ff-accent-bg text-white border-indigo-400 ff-accent-border'
                  : 'bg-white/50 hover:bg-white/75 dark:bg-white/10 dark:hover:bg-white/20 border-white/60 dark:border-white/15 text-slate-700 dark:text-slate-200'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Độ nhòe kính (Backdrop Blur) */}
      <div className="flex flex-col gap-1.5 rounded-xl bg-white/40 dark:bg-white/5 border border-white/55 dark:border-white/10 p-3">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Độ nhòe kính (Blur)
          </span>
          <span className="font-mono-timer font-semibold text-indigo-700 dark:text-indigo-300">
            {glassBlur}px
          </span>
        </div>
        <div className="relative h-6 flex items-center touch-none select-none">
          <div className="w-full h-1.5 rounded-full bg-slate-900/12 dark:bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400 ff-accent-bg"
              style={{
                width: `${Math.max(0, Math.min(100, (glassBlur / 48) * 100))}%`,
              }}
            />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-indigo-600 dark:border-indigo-400 ff-accent-border shadow-md"
            style={{
              left: `${Math.max(0, Math.min(100, (glassBlur / 48) * 100))}%`,
            }}
          />
          <input
            type="range"
            min={0}
            max={48}
            step={1}
            value={Math.max(0, Math.min(48, glassBlur))}
            aria-label="Độ nhòe kính"
            onPointerDown={beginPrefDrag}
            onTouchStart={beginPrefDrag}
            onChange={(e) => {
              prefDirtyAtRef.current = Date.now();
              setGlassBlur(Number(e.target.value));
            }}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer touch-none"
          />
        </div>
      </div>

      {/* Hiệu ứng hình nền động */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
          Hiệu ứng nền động
        </span>
        <div className="flex flex-wrap gap-1.5">
          {LIVE_BG_EFFECTS.map((ef) => {
            const active = liveBgEffect === ef.id;
            return (
              <button
                key={ef.id}
                type="button"
                onClick={() => {
                  setLiveBgEffect(ef.id);
                  commitPreferencesToServer({ liveBgEffect: ef.id });
                }}
                className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold border transition-all cursor-pointer ${
                  active
                    ? 'bg-indigo-600/90 ff-accent-bg text-white border-indigo-400 ff-accent-border shadow-xs'
                    : 'bg-white/50 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border-white/65 dark:border-white/15 text-slate-700 dark:text-slate-200'
                }`}
              >
                {ef.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Thay đổi nền */}
      <div className="flex flex-col gap-2">
        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
          Nền màu cơ bản
        </span>
        <div className="grid grid-cols-3 gap-2">
          {BG_PRESETS.map((p) => {
            const selected = bgPresetId === p.id;
            return (
              <button
                key={p.id}
                onClick={() => {
                  setBgPresetId(p.id);
                  setUseAvatarTheme(false);
                  commitPreferencesToServer({
                    bgPresetId: p.id,
                    useAvatarTheme: false,
                  });
                }}
                className={`group flex flex-col gap-1 p-1.5 rounded-xl border text-left transition-all cursor-pointer ${
                  selected && !useAvatarTheme
                    ? 'border-indigo-500 ff-accent-border bg-white/75 dark:bg-white/20 shadow-sm'
                    : 'border-white/60 dark:border-white/15 bg-white/35 hover:bg-white/60 dark:bg-white/5 dark:hover:bg-white/10'
                }`}
              >
                <div
                  className="w-full h-8 rounded-lg border border-white/50 shadow-inner"
                  style={{ background: p.swatch }}
                />
                <span className="text-[10px] font-medium truncate w-full text-slate-800 dark:text-slate-200">
                  {p.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Ảnh hoặc Video nền tùy chỉnh (URL hoặc Upload) */}
      <div className="flex flex-col gap-2 border-t border-white/45 dark:border-white/10 pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            <ImageIcon className="w-3.5 h-3.5 text-indigo-500" />
            Ảnh / Video nền tùy chỉnh
          </span>
          <div className="flex items-center gap-1 text-[9.5px] font-semibold">
            {[
              { id: 'auto', label: 'Tự nhận' },
              { id: 'image', label: 'Ảnh' },
              { id: 'video', label: 'Video' },
            ].map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setCustomUrlMediaKind(k.id)}
                className={`px-1.5 py-0.5 rounded-md border cursor-pointer ${
                  customUrlMediaKind === k.id
                    ? 'bg-indigo-600/90 ff-accent-bg text-white border-transparent'
                    : 'bg-white/50 dark:bg-white/10 border-white/60 dark:border-white/15 text-slate-600 dark:text-slate-300'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>
        </div>
        <form onSubmit={handleApplyCustomUrl} className="flex items-center gap-1.5">
          <input
            type="url"
            value={customUrlInput}
            onChange={(e) => setCustomUrlInput(e.target.value)}
            placeholder="Dán link ảnh hoặc video (.mp4, .webm)..."
            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white/55 dark:bg-white/10 border border-white/65 dark:border-white/15 text-[11px] placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
          />
          <button
            type="submit"
            className="px-2.5 py-1.5 rounded-xl bg-indigo-600/90 hover:bg-indigo-600 ff-accent-bg text-white text-[11px] font-semibold cursor-pointer shrink-0"
          >
            Áp dụng
          </button>
        </form>
        <div className="flex items-center justify-between gap-2">
          <label className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/65 dark:border-white/15 text-[11px] font-semibold cursor-pointer transition-all">
            <Upload className="w-3.5 h-3.5" />
            <span>Tải ảnh / video từ máy</span>
            <input
              type="file"
              accept="image/*,video/mp4,video/webm,video/ogg,video/*"
              onChange={handleUploadBg}
              className="hidden"
            />
          </label>
          {bgPresetId === 'custom' && customBgUrl && (
            <button
              type="button"
              onClick={handleClearCustomBg}
              className="py-1.5 px-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-[11px] font-semibold cursor-pointer"
            >
              Xóa nền
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

