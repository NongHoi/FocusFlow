import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';

const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const LOOP_COPIES = [0, 1, 2];

function parseTime24(raw) {
  const m = String(raw || '').match(/^(\d{1,2}):(\d{1,2})/);
  if (!m) return ['09', '00'];
  const hh = Math.max(0, Math.min(23, Number(m[1]) || 0));
  const mm = Math.max(0, Math.min(59, Number(m[2]) || 0));
  return [String(hh).padStart(2, '0'), String(mm).padStart(2, '0')];
}

function LoopWheelColumn({ items, selectedValue, open, onSelect }) {
  const scrollRef = useRef(null);
  const firstCycleRef = useRef(null);
  const middleCycleRef = useRef(null);
  const adjustingScrollRef = useRef(false);

  const getCycleHeight = () => {
    const first = firstCycleRef.current;
    const middle = middleCycleRef.current;
    if (first && middle) {
      const diff = middle.offsetTop - first.offsetTop;
      if (diff > 0) return diff;
    }
    const el = scrollRef.current;
    return el ? el.scrollHeight / LOOP_COPIES.length : 0;
  };

  useLayoutEffect(() => {
    if (!open) return;
    const el = scrollRef.current;
    if (!el) return;
    const cycleHeight = getCycleHeight();
    if (cycleHeight <= 0) return;

    const itemHeight = cycleHeight / items.length;
    const idx = Math.max(0, items.indexOf(selectedValue));
    let targetTop = cycleHeight + idx * itemHeight - (el.clientHeight - itemHeight) / 2;
    while (targetTop < cycleHeight * 0.5) targetTop += cycleHeight;
    while (targetTop >= cycleHeight * 1.5) targetTop -= cycleHeight;

    adjustingScrollRef.current = true;
    el.scrollTop = targetTop;
    requestAnimationFrame(() => {
      adjustingScrollRef.current = false;
    });
  }, [open]);

  const handleScroll = () => {
    if (adjustingScrollRef.current) return;
    const el = scrollRef.current;
    if (!el) return;
    const cycleHeight = getCycleHeight();
    if (cycleHeight <= el.clientHeight) return;

    let nextTop = el.scrollTop;
    let changed = false;
    while (nextTop < cycleHeight * 0.5) {
      nextTop += cycleHeight;
      changed = true;
    }
    while (nextTop >= cycleHeight * 1.5) {
      nextTop -= cycleHeight;
      changed = true;
    }
    if (changed) {
      adjustingScrollRef.current = true;
      el.scrollTop = nextTop;
      requestAnimationFrame(() => {
        adjustingScrollRef.current = false;
      });
    }
  };

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      style={{ scrollBehavior: 'auto' }}
      className="overflow-y-auto liquid-scroll pr-0.5"
    >
      {LOOP_COPIES.map((copyIdx) => (
        <div
          key={copyIdx}
          ref={
            copyIdx === 0
              ? firstCycleRef
              : copyIdx === 1
                ? middleCycleRef
                : undefined
          }
        >
          {items.map((item) => {
            const selected = item === selectedValue;
            return (
              <button
                key={`${copyIdx}-${item}`}
                type="button"
                onClick={() => onSelect(item)}
                className={`w-full h-7 flex items-center justify-center rounded-lg text-[11px] font-mono-timer font-semibold transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#0071E3] ff-accent-bg text-white'
                    : 'hover:bg-slate-900/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/**
 * Strict 24-hour time input (HH:mm, 00:00 - 23:59) with direct numeric editing
 * and a circular-scrolling 24h dropdown picker, immune to OS/browser 12h AM/PM locale formatting.
 */
export default function TimeInput24({
  value = '09:00',
  onChange,
  className = '',
}) {
  const [parsedHour, parsedMin] = parseTime24(value);
  const [hourDraft, setHourDraft] = useState(parsedHour);
  const [minDraft, setMinDraft] = useState(parsedMin);
  const [open, setOpen] = useState(false);

  const containerRef = useRef(null);
  const hourInputRef = useRef(null);
  const minInputRef = useRef(null);

  useEffect(() => {
    const [h, m] = parseTime24(value);
    setHourDraft(h);
    setMinDraft(m);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  const emitTime = (nextH, nextM) => {
    const h = String(Math.max(0, Math.min(23, Number(nextH) || 0))).padStart(2, '0');
    const m = String(Math.max(0, Math.min(59, Number(nextM) || 0))).padStart(2, '0');
    onChange?.(`${h}:${m}`);
  };

  const handleHourChange = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
    if (!digits) {
      setHourDraft('');
      return;
    }
    if (digits.length === 2) {
      const clamped = Math.min(23, Number(digits));
      const formatted = String(clamped).padStart(2, '0');
      setHourDraft(formatted);
      emitTime(formatted, parsedMin);
      minInputRef.current?.focus();
      minInputRef.current?.select();
      return;
    }
    setHourDraft(digits);
    emitTime(digits, parsedMin);
  };

  const handleMinChange = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
    if (!digits) {
      setMinDraft('');
      return;
    }
    if (digits.length === 2) {
      const clamped = Math.min(59, Number(digits));
      const formatted = String(clamped).padStart(2, '0');
      setMinDraft(formatted);
      emitTime(parsedHour, formatted);
      return;
    }
    setMinDraft(digits);
    emitTime(parsedHour, digits);
  };

  const commitHourBlur = () => {
    const clamped = Math.max(0, Math.min(23, Number(hourDraft) || 0));
    const formatted = String(clamped).padStart(2, '0');
    setHourDraft(formatted);
    emitTime(formatted, parsedMin);
  };

  const commitMinBlur = () => {
    const clamped = Math.max(0, Math.min(59, Number(minDraft) || 0));
    const formatted = String(clamped).padStart(2, '0');
    setMinDraft(formatted);
    emitTime(parsedHour, formatted);
  };

  const stepSegment = (segment, delta) => {
    if (segment === 'hour') {
      const next = (Number(parsedHour) + delta + 24) % 24;
      const formatted = String(next).padStart(2, '0');
      setHourDraft(formatted);
      emitTime(formatted, parsedMin);
    } else {
      const next = (Number(parsedMin) + delta + 60) % 60;
      const formatted = String(next).padStart(2, '0');
      setMinDraft(formatted);
      emitTime(parsedHour, formatted);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className={`flex items-center justify-between gap-2 ${className}`}>
        <div className="flex items-center gap-0.5 font-mono-timer font-semibold tabular-nums">
          <input
            ref={hourInputRef}
            type="text"
            inputMode="numeric"
            maxLength={2}
            value={hourDraft}
            onFocus={(e) => e.target.select()}
            onChange={handleHourChange}
            onBlur={commitHourBlur}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                stepSegment('hour', 1);
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                stepSegment('hour', -1);
              } else if (e.key === 'ArrowRight' || e.key === ':') {
                e.preventDefault();
                minInputRef.current?.focus();
                minInputRef.current?.select();
              }
            }}
            aria-label="Giờ (24h)"
            className="w-6 text-center bg-transparent focus:outline-none focus:bg-indigo-500/15 rounded"
          />
          <span className="opacity-70 select-none">:</span>
          <input
            ref={minInputRef}
            type="text"
            inputMode="numeric"
            maxLength={2}
            value={minDraft}
            onFocus={(e) => e.target.select()}
            onChange={handleMinChange}
            onBlur={commitMinBlur}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                stepSegment('minute', 1);
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                stepSegment('minute', -1);
              } else if (e.key === 'ArrowLeft' && e.currentTarget.selectionStart === 0) {
                e.preventDefault();
                hourInputRef.current?.focus();
                hourInputRef.current?.select();
              }
            }}
            aria-label="Phút"
            className="w-6 text-center bg-transparent focus:outline-none focus:bg-indigo-500/15 rounded"
          />
        </div>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          title="Chọn giờ (24h)"
          aria-label="Mở bảng chọn giờ 24h"
          className="p-0.5 rounded hover:bg-white/60 dark:hover:bg-white/15 opacity-65 hover:opacity-100 transition-opacity cursor-pointer shrink-0"
        >
          <Clock className="w-3.5 h-3.5" />
        </button>
      </div>

      {open && (
        <div className="absolute right-0 top-[calc(100%+6px)] z-50 w-44 rounded-2xl backdrop-blur-2xl bg-white/95 dark:bg-slate-900/95 border border-white/80 dark:border-white/20 shadow-2xl p-2 flex flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 text-center pb-1 border-b border-slate-200/70 dark:border-white/10">
            <span>Giờ (00–23)</span>
            <span>Phút (00–59)</span>
          </div>
          <div className="grid grid-cols-2 gap-1 h-40">
            <LoopWheelColumn
              items={HOURS_24}
              selectedValue={parsedHour}
              open={open}
              onSelect={(h) => emitTime(h, parsedMin)}
            />
            <LoopWheelColumn
              items={MINUTES_60}
              selectedValue={parsedMin}
              open={open}
              onSelect={(m) => {
                emitTime(parsedHour, m);
                setOpen(false);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
