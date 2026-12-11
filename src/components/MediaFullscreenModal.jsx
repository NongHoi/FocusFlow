import React from 'react';
import {
  AlignLeft,
  Minimize2,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { isUsingRemoteApi } from '../api.js';
import { GLASS_PANEL } from '../constants/workspace.js';
import { formatDurationMMSS } from '../utils/lyricsUtils.js';

export default function MediaFullscreenModal({
  open,
  onClose,
  backdropHandlers,
  deviceMedia,
  mediaBridgeUrl,
  mediaDisplayEndSec,
  mediaDisplayPercent,
  mediaDisplayPosSec,
  mediaSeekingRef,
  setMediaSeekPos,
  handleMediaSeekCommit,
  mediaControlBusy,
  handleDeviceMediaControl,
  handleToggleMute,
  mediaVolumeDraggingRef,
  handleVolumeChange,
  lyricsState,
  lyricsAutoFocusPaused,
  activeLyricIdx,
  resumeLyricsAutoFocus,
  renderLyricsStage,
  fullLyricsContainerRef,
  fullActiveLyricRef,
  renderMediaBridgeBox,
}) {
  if (!open) return null;

  return (
    <div
      {...backdropHandlers}
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-2xl flex items-center justify-center p-4 sm:p-8 overflow-y-auto animate-apple-backdrop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-4xl rounded-[32px] ${GLASS_PANEL} overflow-hidden p-5 sm:p-8 flex flex-col gap-6 animate-apple-fullscreen`}
      >
        {deviceMedia.active && deviceMedia.artworkDataUrl && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-10 bg-cover bg-center opacity-30 dark:opacity-35 blur-3xl scale-125"
            style={{ backgroundImage: `url("${deviceMedia.artworkDataUrl}")` }}
          />
        )}

        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                deviceMedia.active && deviceMedia.status === 'Playing'
                  ? 'bg-emerald-500 animate-pulse shadow-[0_0_10px_rgba(16,185,129,0.85)]'
                  : 'bg-slate-400'
              }`}
            />
            <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-white truncate">
              Đang phát trên thiết bị
            </span>
            {deviceMedia.active && deviceMedia.app && (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                {deviceMedia.app}
              </span>
            )}
            {isUsingRemoteApi() && mediaBridgeUrl && (
              <span
                title={`Đang kết nối nhạc từ máy Windows: ${mediaBridgeUrl}`}
                className="px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-700 dark:text-sky-300 text-[10.5px] font-bold"
              >
                Máy Windows
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            title="Thu nhỏ toàn màn hình (Esc)"
            aria-label="Thoát toàn màn hình"
            className="px-3 py-1.5 rounded-full bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-xs font-semibold text-slate-700 dark:text-slate-100 flex items-center gap-1.5 cursor-pointer apple-press"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Thu gọn</span>
          </button>
        </div>

        {deviceMedia.active ? (
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 items-center">
            {/* Cột trái: Ảnh bìa lớn + Điều khiển + Timeline + Âm lượng */}
            <div className="flex flex-col items-center md:items-start gap-4 min-w-0">
              <div className="w-48 h-48 sm:w-64 sm:h-64 rounded-3xl overflow-hidden shadow-[0_20px_50px_rgba(15,23,42,0.3)] border border-white/60 dark:border-white/20 shrink-0">
                {deviceMedia.artworkDataUrl ? (
                  <img
                    src={deviceMedia.artworkDataUrl}
                    alt={deviceMedia.title || 'Album art'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-emerald-500 via-teal-500 to-indigo-600 text-white flex items-center justify-center">
                    <Music className="w-16 h-16" />
                  </div>
                )}
              </div>

              <div className="w-full text-center md:text-left min-w-0">
                <h3 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-white break-words [overflow-wrap:anywhere] leading-snug">
                  {deviceMedia.title || 'Đang phát trên thiết bị'}
                </h3>
                <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 mt-1 truncate">
                  {deviceMedia.artist || deviceMedia.album || 'Thiết bị hệ thống'}
                </p>
              </div>

              {mediaDisplayEndSec > 0 && (
                <div className="w-full flex flex-col gap-1">
                  <div className="relative h-5 flex items-center group/seekfs">
                    <div className="w-full h-1.5 rounded-full bg-slate-900/15 dark:bg-white/20 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-slate-800 dark:bg-white transition-[width] duration-150"
                        style={{ width: `${mediaDisplayPercent.toFixed(1)}%` }}
                      />
                    </div>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-slate-900 dark:bg-white shadow-md"
                      style={{ left: `${mediaDisplayPercent.toFixed(1)}%` }}
                    />
                    <input
                      type="range"
                      min={0}
                      max={mediaDisplayEndSec}
                      step={1}
                      value={mediaDisplayPosSec}
                      aria-label="Tua thời gian bài hát toàn màn hình"
                      onPointerDown={() => {
                        mediaSeekingRef.current = true;
                      }}
                      onChange={(e) => {
                        const nextSec = Number(e.target.value);
                        if (mediaSeekingRef.current) {
                          setMediaSeekPos(nextSec);
                        } else {
                          handleMediaSeekCommit(nextSec);
                        }
                      }}
                      onPointerUp={(e) => handleMediaSeekCommit(e.currentTarget.value)}
                      onTouchEnd={(e) => handleMediaSeekCommit(e.currentTarget.value)}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-timer font-semibold text-slate-600 dark:text-slate-300">
                    <span>{formatDurationMMSS(mediaDisplayPosSec)}</span>
                    <span>{formatDurationMMSS(mediaDisplayEndSec)}</span>
                  </div>
                </div>
              )}

              <div className="w-full flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={mediaControlBusy}
                    onClick={() => handleDeviceMediaControl('prev')}
                    title="Bài trước"
                    className="w-10 h-10 rounded-full bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-slate-800 dark:text-white flex items-center justify-center cursor-pointer apple-press"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={mediaControlBusy}
                    onClick={() => handleDeviceMediaControl('toggle')}
                    title={deviceMedia.status === 'Playing' ? 'Tạm dừng' : 'Phát'}
                    className="w-12 h-12 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white flex items-center justify-center shadow-lg cursor-pointer apple-press"
                  >
                    {deviceMedia.status === 'Playing' ? (
                      <Pause className="w-5 h-5" />
                    ) : (
                      <Play className="w-5 h-5" />
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={mediaControlBusy}
                    onClick={() => handleDeviceMediaControl('next')}
                    title="Bài tiếp theo"
                    className="w-10 h-10 rounded-full bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-slate-800 dark:text-white flex items-center justify-center cursor-pointer apple-press"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2 flex-1 min-w-[140px] max-w-[200px] px-3 py-1.5 rounded-full bg-white/60 dark:bg-white/10 border border-white/70 dark:border-white/15">
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    title={deviceMedia.muted ? 'Bật âm thanh' : 'Tắt tiếng'}
                    className="text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                  >
                    {deviceMedia.muted || (deviceMedia.volume ?? 50) === 0 ? (
                      <VolumeX className="w-4 h-4 text-rose-500" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={deviceMedia.muted ? 0 : deviceMedia.volume ?? 50}
                    onPointerDown={() => {
                      mediaVolumeDraggingRef.current = true;
                    }}
                    onChange={(e) => handleVolumeChange(e.target.value)}
                    aria-label="Âm lượng toàn màn hình"
                    className="w-0 flex-1 min-w-0 accent-slate-800 dark:accent-white h-1 cursor-pointer"
                  />
                  <span className="text-[11px] font-mono-timer font-bold text-slate-700 dark:text-slate-200 w-7 text-right shrink-0">
                    {deviceMedia.muted ? 0 : deviceMedia.volume ?? 50}%
                  </span>
                </div>
              </div>
            </div>

            {/* Cột phải: Lời bài hát đồng bộ cỡ lớn */}
            <div className="rounded-3xl bg-white/55 dark:bg-slate-900/55 border border-white/70 dark:border-white/15 p-4 sm:p-5 h-[280px] sm:h-[360px] flex flex-col gap-3 min-w-0">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/50 dark:border-white/10 shrink-0">
                <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 min-w-0 truncate">
                  <AlignLeft className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    Lời bài hát {lyricsState.source ? `· ${lyricsState.source}` : ''}
                  </span>
                </span>
                {lyricsAutoFocusPaused &&
                  lyricsState.syncedLines.length > 0 &&
                  activeLyricIdx >= 0 && (
                    <button
                      type="button"
                      onClick={resumeLyricsAutoFocus}
                      className="px-2.5 py-1 rounded-full bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/30 text-indigo-700 dark:text-indigo-200 text-[10.5px] font-semibold cursor-pointer apple-press shrink-0"
                    >
                      Focus dòng hát
                    </button>
                  )}
              </div>
              {renderLyricsStage({
                compact: false,
                containerRef: fullLyricsContainerRef,
                activeLineRef: fullActiveLyricRef,
              })}
            </div>
          </div>
        ) : deviceMedia.supported === false ? (
          <div className="relative z-10 py-10 flex flex-col items-center justify-center text-center gap-4">
            <div className="w-16 h-16 rounded-3xl bg-white/60 dark:bg-white/10 border border-white/70 dark:border-white/15 flex items-center justify-center text-indigo-600 dark:text-indigo-300">
              <Music className="w-8 h-8" />
            </div>
            {renderMediaBridgeBox({ compact: false })}
          </div>
        ) : (
          <div className="relative z-10 py-12 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-16 h-16 rounded-3xl bg-white/60 dark:bg-white/10 border border-white/70 dark:border-white/15 flex items-center justify-center text-indigo-600 dark:text-indigo-300">
              <Music className="w-8 h-8" />
            </div>
            <p className="text-base font-bold text-slate-900 dark:text-white">
              Chưa có media nào đang phát trên thiết bị
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm">
              Hãy mở Spotify hoặc trình duyệt phát nhạc trên máy tính để điều khiển và xem lời bài hát toàn màn hình.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

