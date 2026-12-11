import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  FileText,
  Pin,
  Search,
  X,
} from 'lucide-react';
import { formatDateDDMMYYYY } from './DateInput.jsx';

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightText({ text, query }) {
  const source = String(text || '');
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) return <>{source}</>;

  const parts = source.split(new RegExp(`(${escapeRegExp(cleanQuery)})`, 'gi'));
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === cleanQuery.toLowerCase() ? (
          <mark
            key={idx}
            className="bg-amber-200/90 dark:bg-amber-400/30 text-slate-950 dark:text-amber-100 rounded px-0.5 font-semibold"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

function getNoteSnippet(content, query) {
  const plain = String(content || '').replace(/\s+/g, ' ').trim();
  if (!plain) return 'Ghi chú trống';
  const q = String(query || '').trim().toLowerCase();
  if (!q) return plain;
  const idx = plain.toLowerCase().indexOf(q);
  if (idx <= 32) return plain;
  const start = Math.max(0, idx - 28);
  return `...${plain.slice(start)}`;
}

export default function SearchModal({
  open,
  query,
  onQueryChange,
  tasks,
  notes,
  projectMap,
  priorityStyles,
  todayKey,
  backdropHandlers,
  onSelectTask,
  onSelectNote,
  onClose,
}) {
  const [scope, setScope] = useState('all'); // 'all' | 'tasks' | 'notes'
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const itemRefs = useRef([]);

  useEffect(() => {
    if (!open) return;
    setScope('all');
    setActiveIndex(0);
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [open]);

  const trimmedQuery = query.trim();

  const visibleTasks = scope === 'notes' ? [] : tasks;
  const visibleNotes = scope === 'tasks' ? [] : notes;

  const flatItems = useMemo(() => {
    const list = [];
    visibleTasks.forEach((task) => list.push({ type: 'task', item: task }));
    visibleNotes.forEach((note) => list.push({ type: 'note', item: note }));
    return list;
  }, [visibleTasks, visibleNotes]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, scope]);

  useEffect(() => {
    const el = itemRefs.current[activeIndex];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  if (!open) return null;

  const totalMatches = tasks.length + notes.length;

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      if (flatItems.length === 0) return;
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      if (flatItems.length === 0) return;
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
    } else if (e.key === 'Enter' && flatItems[activeIndex]) {
      e.preventDefault();
      const chosen = flatItems[activeIndex];
      if (chosen.type === 'task') onSelectTask(chosen.item);
      else onSelectNote(chosen.item);
    }
  };

  let runningIndex = -1;

  return (
    <div
      {...backdropHandlers}
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-md flex items-start justify-center pt-10 sm:pt-16 p-3 sm:p-5 animate-apple-backdrop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="w-full max-w-2xl rounded-3xl bg-white/92 dark:bg-slate-900/92 backdrop-blur-2xl border border-white/85 dark:border-white/15 shadow-[0_24px_64px_rgba(15,23,42,0.24)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.65)] overflow-hidden flex flex-col animate-apple-sheet"
      >
        {/* Thanh nhập tìm kiếm */}
        <div className="flex items-center gap-3 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200/80 dark:border-white/10">
          <Search className="w-5 h-5 ff-accent-text text-indigo-600 dark:text-indigo-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Tìm công việc, ghi chú, nội dung hoặc #tag..."
            aria-label="Tìm kiếm công việc và ghi chú"
            className="flex-1 min-w-0 bg-transparent text-[15px] font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                onQueryChange('');
                inputRef.current?.focus();
              }}
              title="Xóa từ khóa"
              aria-label="Xóa từ khóa"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-900/5 dark:hover:text-white dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer shrink-0"
          >
            ESC
          </button>
        </div>

        {/* Bộ lọc nhanh theo loại */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-2.5 border-b border-slate-200/70 dark:border-white/10 bg-slate-50/75 dark:bg-white/[0.03]">
          <div className="flex items-center gap-1.5">
            {[
              { id: 'all', label: 'Tất cả', count: totalMatches },
              { id: 'tasks', label: 'Công việc', count: tasks.length },
              { id: 'notes', label: 'Ghi chú', count: notes.length },
            ].map((tab) => {
              const active = scope === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScope(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0071E3] ff-accent-bg text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10.5px] px-1.5 py-0.2 rounded-full ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
          <span className="hidden sm:inline text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {trimmedQuery ? `${totalMatches} kết quả` : 'Mục gần đây'}
          </span>
        </div>

        {/* Danh sách kết quả */}
        <div className="max-h-[min(60vh,460px)] overflow-y-auto liquid-scroll p-3 sm:p-4 flex flex-col gap-4">
          {flatItems.length === 0 ? (
            <div className="py-10 px-4 text-center flex flex-col items-center gap-2">
              <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-white/10 flex items-center justify-center text-slate-400 dark:text-slate-400">
                <Search className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {trimmedQuery
                  ? `Không tìm thấy kết quả cho "${trimmedQuery}"`
                  : 'Chưa có công việc hoặc ghi chú nào'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {trimmedQuery
                  ? 'Thử tìm bằng từ khóa khác hoặc chuyển sang tab Tất cả.'
                  : 'Tạo công việc hoặc ghi chú mới để tra cứu nhanh tại đây.'}
              </p>
            </div>
          ) : (
            <>
              {visibleTasks.length > 0 && (
                <section className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between px-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Công việc ({visibleTasks.length})
                    </span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {visibleTasks.map((t) => {
                      runningIndex += 1;
                      const idx = runningIndex;
                      const isActive = activeIndex === idx;
                      const proj = projectMap[t.projectId];
                      const taskDate = t.date || todayKey;
                      const isTodayTask = taskDate === todayKey;
                      return (
                        <button
                          key={t.id}
                          ref={(el) => {
                            itemRefs.current[idx] = el;
                          }}
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => onSelectTask(t)}
                          className={`group w-full text-left px-3.5 py-2.5 rounded-2xl border flex items-center gap-3 transition-all cursor-pointer ${
                            isActive
                              ? 'bg-indigo-50/90 dark:bg-indigo-500/15 border-indigo-300/80 dark:border-indigo-400/35 ff-accent-soft ff-accent-border shadow-xs'
                              : 'bg-white/70 dark:bg-white/[0.04] border-slate-200/70 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/[0.08]'
                          }`}
                        >
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                              t.done
                                ? 'bg-emerald-500 border-emerald-500 text-white'
                                : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-white/5'
                            }`}
                          >
                            {t.done && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                          </span>

                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-[13.5px] font-semibold leading-snug truncate ${
                                t.done
                                  ? 'line-through text-slate-400 dark:text-slate-500'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              <HighlightText text={t.title} query={trimmedQuery} />
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px]">
                              {proj && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 font-medium">
                                  <span className={`w-1.5 h-1.5 rounded-full ${proj.dotClass}`} />
                                  {proj.name}
                                </span>
                              )}
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium ${
                                  isTodayTask
                                    ? 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                                    : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                <Calendar className="w-3 h-3" />
                                {isTodayTask ? 'Hôm nay' : formatDateDDMMYYYY(taskDate)}
                                {t.scheduledHour ? ` · ${t.scheduledHour}` : ''}
                              </span>
                              {t.priority && priorityStyles?.[t.priority] && (
                                <span
                                  className={`px-2 py-0.5 rounded-full font-semibold ${priorityStyles[t.priority]}`}
                                >
                                  {t.priority}
                                </span>
                              )}
                              {t.tag && (
                                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                                  #<HighlightText text={t.tag} query={trimmedQuery} />
                                </span>
                              )}
                            </div>
                          </div>

                          <ArrowRight
                            className={`w-4 h-4 shrink-0 transition-all ${
                              isActive
                                ? 'opacity-100 translate-x-0 text-indigo-600 dark:text-indigo-300 ff-accent-text'
                                : 'opacity-0 -translate-x-1 text-slate-400'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {visibleNotes.length > 0 && (
                <section className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between px-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Ghi chú ({visibleNotes.length})
                    </span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {visibleNotes.map((n) => {
                      runningIndex += 1;
                      const idx = runningIndex;
                      const isActive = activeIndex === idx;
                      const snippet = getNoteSnippet(n.content, trimmedQuery);
                      return (
                        <button
                          key={n.id}
                          ref={(el) => {
                            itemRefs.current[idx] = el;
                          }}
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => onSelectNote(n)}
                          className={`group w-full text-left px-3.5 py-2.5 rounded-2xl border flex items-center gap-3 transition-all cursor-pointer ${
                            isActive
                              ? 'bg-indigo-50/90 dark:bg-indigo-500/15 border-indigo-300/80 dark:border-indigo-400/35 ff-accent-soft ff-accent-border shadow-xs'
                              : 'bg-white/70 dark:bg-white/[0.04] border-slate-200/70 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/[0.08]'
                          }`}
                        >
                          <div className="w-8 h-8 rounded-xl bg-indigo-500/12 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[13.5px] font-semibold text-slate-900 dark:text-white truncate">
                                <HighlightText
                                  text={n.title || 'Không tiêu đề'}
                                  query={trimmedQuery}
                                />
                              </span>
                              {n.pinned && (
                                <Pin className="w-3 h-3 text-amber-500 shrink-0" />
                              )}
                            </div>
                            <p className="text-[12px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                              <HighlightText text={snippet} query={trimmedQuery} />
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px]">
                              {(n.tags || []).slice(0, 3).map((tg) => (
                                <span
                                  key={tg}
                                  className="px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-medium"
                                >
                                  <HighlightText text={tg} query={trimmedQuery} />
                                </span>
                              ))}
                              {n.updatedAt && (
                                <span className="text-slate-400 dark:text-slate-500">
                                  {n.updatedAt}
                                </span>
                              )}
                            </div>
                          </div>

                          <ArrowRight
                            className={`w-4 h-4 shrink-0 transition-all ${
                              isActive
                                ? 'opacity-100 translate-x-0 text-indigo-600 dark:text-indigo-300 ff-accent-text'
                                : 'opacity-0 -translate-x-1 text-slate-400'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        {/* Gợi ý phím tắt */}
        <div className="hidden sm:flex items-center justify-between px-5 py-2.5 border-t border-slate-200/70 dark:border-white/10 bg-slate-50/75 dark:bg-white/[0.03] text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 font-mono text-[10px]">
                ↑
              </kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 font-mono text-[10px]">
                ↓
              </kbd>
              <span>Di chuyển</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 font-mono text-[10px]">
                Enter
              </kbd>
              <span>Mở mục</span>
            </span>
          </div>
          <span className="inline-flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 font-mono text-[10px]">
              ESC
            </kbd>
            <span>Đóng</span>
          </span>
        </div>
      </div>
    </div>
  );
}

