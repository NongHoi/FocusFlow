import React from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  FileText,
  Heading2,
  Link2,
  ListChecks,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { formatTaskDateMilestone } from '../utils/dateUtils.js';

export default function NotesView({
  isTabletMd,
  notesListWidth,
  mobileNoteView,
  setMobileNoteView,
  noteSearchQuery,
  setNoteSearchQuery,
  handleCreateNote,
  filteredNotes,
  activeNote,
  flushPendingNoteSync,
  setActiveNoteId,
  setLinkPickerOpen,
  startResize,
  resetPanelWidth,
  resizingPanel,
  togglePinNote,
  appendNoteSnippet,
  activeNoteWordCount,
  noteSaveStatus,
  deleteNote,
  noteTitleDraft,
  setNoteTitleDraft,
  noteTitleComposingRef,
  updateActiveNote,
  handleAddNoteTag,
  newTagInput,
  setNewTagInput,
  linkPickerOpen,
  tasks,
  systemTodayKey,
  toggleNoteLinkedTask,
  projectMap,
  toggleTaskDone,
  noteTextareaRef,
  noteContentDraft,
  setNoteContentDraft,
  noteContentComposingRef,
}) {
  return (
    <div className="h-full flex flex-col md:flex-row rounded-2xl overflow-hidden liquid-card border border-white/60 dark:border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.65),0_12px_36px_rgba(15,23,42,0.06)] min-h-[500px]">
      {/* MASTER PANE: DANH SÁCH GHI CHÚ */}
      <div
        style={isTabletMd ? { width: `${notesListWidth}px` } : undefined}
        className={`${
          mobileNoteView === 'editor' ? 'hidden md:flex' : 'flex animate-apple-tab'
        } w-full shrink-0 p-3.5 flex-col gap-3 overflow-y-auto liquid-scroll bg-white/25 dark:bg-white/[0.03]`}
      >
        {/* Search + New Note Header */}
        <div className="flex items-center gap-2">
          <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-full bg-white/60 dark:bg-white/10 border border-white/70 dark:border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.6)]">
            <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            <input
              type="text"
              value={noteSearchQuery}
              onChange={(e) => setNoteSearchQuery(e.target.value)}
              placeholder="Tìm ghi chú..."
              className="w-full min-w-0 bg-transparent text-xs text-slate-800 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none"
            />
            {noteSearchQuery && (
              <button
                onClick={() => setNoteSearchQuery('')}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          <button
            onClick={handleCreateNote}
            title="Tạo ghi chú mới"
            className="h-9 px-3.5 rounded-full bg-indigo-600/90 hover:bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 apple-press cursor-pointer shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_4px_12px_rgba(79,70,229,0.28)]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Mới</span>
          </button>
        </div>

        {/* Notes Count & Hint */}
        <div className="flex items-center justify-between px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <span>{filteredNotes.length} ghi chú</span>
          <span className="md:hidden text-indigo-600 dark:text-indigo-300 normal-case font-medium">
            Chạm để mở
          </span>
        </div>

        {/* Notes Cards */}
        {filteredNotes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/60 dark:border-white/15 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Không tìm thấy ghi chú phù hợp.
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {filteredNotes.map((note) => {
              const isSelected = note.id === activeNote?.id;
              const linkedCount = note.linkedTaskIds?.length || 0;
              return (
                <div
                  key={note.clientKey || note.id}
                  onClick={() => {
                    if (activeNote?.id && activeNote.id !== note.id) {
                      flushPendingNoteSync(activeNote.id);
                    }
                    setActiveNoteId(note.id);
                    setMobileNoteView('editor');
                    setLinkPickerOpen(false);
                  }}
                  className={`group relative text-left p-3.5 rounded-2xl border min-w-0 w-full apple-press cursor-pointer ${
                    isSelected
                      ? 'bg-white/80 dark:bg-white/15 border-white/90 dark:border-white/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.85),0_6px_20px_rgba(79,70,229,0.10)]'
                      : 'bg-white/40 dark:bg-white/5 border-white/50 dark:border-white/10 hover:bg-white/65 dark:hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="text-[13px] font-semibold text-slate-900 dark:text-white break-words [overflow-wrap:anywhere] line-clamp-2 flex-1 min-w-0">
                      {note.title || 'Chưa có tiêu đề'}
                    </div>
                    {note.pinned && (
                      <Pin className="w-3.5 h-3.5 text-amber-500 fill-amber-400/70 shrink-0 mt-0.5" />
                    )}
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 break-words [overflow-wrap:anywhere] mt-1 leading-relaxed">
                    {note.content}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="px-2 py-0.5 rounded-full bg-indigo-500/12 dark:bg-indigo-400/20 text-indigo-700 dark:text-indigo-300 text-[10px] font-semibold max-w-full break-words [overflow-wrap:anywhere]">
                        {note.tags[0] || '#ghichu'}
                      </span>
                      {linkedCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white/70 dark:bg-white/10 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                          <Link2 className="w-2.5 h-2.5 text-indigo-500" />
                          {linkedCount}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                      {note.updatedAt}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* THANH KÉO THẢ ĐỘ RỘNG DANH SÁCH GHI CHÚ ↔ TRÌNH SOẠN THẢO */}
      <div
        role="separator"
        aria-orientation="vertical"
        title="Kéo thả để chỉnh độ rộng danh sách ghi chú (nhấn đúp để đặt lại)"
        onPointerDown={(e) => startResize('notes', e)}
        onDoubleClick={() => resetPanelWidth('notes')}
        className="hidden md:flex w-2.5 shrink-0 items-center justify-center cursor-col-resize group select-none border-x border-white/45 dark:border-white/10 bg-white/15 dark:bg-white/[0.02]"
      >
        <span
          className={`w-1 rounded-full transition-all duration-200 ${
            resizingPanel === 'notes'
              ? 'h-16 bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.7)]'
              : 'h-8 bg-slate-400/35 dark:bg-white/20 group-hover:h-14 group-hover:bg-indigo-500/80'
          }`}
        />
      </div>

      {/* DETAIL PANE: TRÌNH SOẠN THẢO KÍNH LỎNG */}
      {activeNote ? (
        <div
          key={activeNote.clientKey || activeNote.id}
          className={`${
            mobileNoteView === 'list' ? 'hidden md:flex' : 'flex animate-apple-tab'
          } flex-1 min-w-0 p-4 sm:p-6 flex-col gap-4 overflow-y-auto liquid-scroll`}
        >
          {/* Apple Notes Top Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/45 dark:border-white/10">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setMobileNoteView('list')}
                className="md:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/15 text-xs font-semibold text-indigo-600 dark:text-indigo-300 apple-press cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Ghi chú
              </button>

              <button
                onClick={() => togglePinNote(activeNote.id)}
                title={activeNote.pinned ? 'Bỏ ghim' : 'Ghim lên đầu'}
                className={`p-1.5 sm:px-2.5 sm:py-1.5 rounded-full border text-[11px] font-semibold flex items-center gap-1 apple-press cursor-pointer ${
                  activeNote.pinned
                    ? 'bg-amber-400/20 border-amber-300/70 text-amber-700 dark:text-amber-300'
                    : 'bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/15 border-white/65 dark:border-white/15 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{activeNote.pinned ? 'Đã ghim' : 'Ghim'}</span>
              </button>

              <div className="hidden sm:flex items-center gap-1 pl-1">
                <button
                  type="button"
                  onClick={() => appendNoteSnippet('## Tiêu đề mục\n')}
                  title="Chèn tiêu đề"
                  className="px-2 py-1 rounded-full bg-white/45 hover:bg-white/75 dark:bg-white/5 dark:hover:bg-white/15 border border-white/60 dark:border-white/10 text-[11px] font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1 apple-press cursor-pointer"
                >
                  <Heading2 className="w-3 h-3" />
                  Mục
                </button>
                <button
                  type="button"
                  onClick={() => appendNoteSnippet('☐ Việc cần làm mới')}
                  title="Chèn checklist"
                  className="px-2 py-1 rounded-full bg-white/45 hover:bg-white/75 dark:bg-white/5 dark:hover:bg-white/15 border border-white/60 dark:border-white/10 text-[11px] font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1 apple-press cursor-pointer"
                >
                  <ListChecks className="w-3 h-3" />
                  Checklist
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                {activeNoteWordCount} từ
              </span>
              {noteSaveStatus === 'saving' ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                  Đang lưu...
                </span>
              ) : noteSaveStatus === 'error' ? (
                <button
                  type="button"
                  onClick={() => flushPendingNoteSync(activeNote.id)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  title="Bấm để đồng bộ lại"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                  Thử lưu lại
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Đã lưu
                </span>
              )}
              <button
                onClick={() => deleteNote(activeNote.id)}
                title="Xóa ghi chú"
                className="p-1.5 rounded-full hover:bg-rose-500/15 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 apple-press cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Title & Tags */}
          <div className="flex flex-col gap-2.5">
            <input
              type="text"
              value={noteTitleDraft}
              onCompositionStart={() => {
                noteTitleComposingRef.current = true;
              }}
              onCompositionEnd={(e) => {
                noteTitleComposingRef.current = false;
                const nextVal = e.target.value;
                setNoteTitleDraft(nextVal);
                updateActiveNote({ title: nextVal });
              }}
              onChange={(e) => {
                const nextVal = e.target.value;
                setNoteTitleDraft(nextVal);
                if (!noteTitleComposingRef.current) {
                  updateActiveNote({ title: nextVal });
                }
              }}
              onBlur={() => {
                if (!noteTitleComposingRef.current && noteTitleDraft !== activeNote.title) {
                  updateActiveNote({ title: noteTitleDraft });
                }
                flushPendingNoteSync(activeNote.id);
              }}
              className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white bg-transparent focus:outline-none"
              placeholder="Tiêu đề ghi chú..."
            />

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
                {activeNote.updatedAt} ·
              </span>
              {activeNote.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-500/15 dark:bg-indigo-400/20 border border-indigo-300/60 dark:border-indigo-400/30 text-indigo-800 dark:text-indigo-200 text-[11px] font-semibold"
                >
                  {tag}
                  <button
                    onClick={() =>
                      updateActiveNote({
                        tags: activeNote.tags.filter((t) => t !== tag),
                      })
                    }
                    className="hover:text-rose-500 cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              ))}
              <form onSubmit={handleAddNoteTag} className="inline-flex items-center">
                <input
                  type="text"
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  placeholder="+ tag"
                  className="w-16 focus:w-24 transition-all text-[11px] px-2.5 py-0.5 rounded-full bg-white/55 dark:bg-white/10 border border-white/60 dark:border-white/15 text-slate-800 dark:text-white placeholder:text-slate-500 focus:outline-none"
                />
              </form>
            </div>
          </div>

          {/* Linked Tasks Liquid Glass Bar */}
          <div className="relative rounded-2xl bg-white/45 dark:bg-white/5 border border-white/60 dark:border-white/15 p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                <Link2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300" />
                Công việc liên kết ({activeNote.linkedTaskIds.length})
              </span>
              <button
                type="button"
                onClick={() => setLinkPickerOpen((o) => !o)}
                className="px-2.5 py-1 rounded-full bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1 apple-press cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                Gắn Task
              </button>
            </div>

            <div
              className={`apple-collapse ${linkPickerOpen ? 'mt-0' : '-mt-2'}`}
              data-open={linkPickerOpen ? 'true' : 'false'}
              aria-hidden={!linkPickerOpen}
            >
              <div className="apple-collapse-inner">
                <div className="rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border border-white/75 dark:border-white/20 p-2 flex flex-col gap-1 max-h-48 overflow-y-auto liquid-scroll">
                  {tasks.filter((t) => !activeNote.linkedTaskIds.includes(t.id)).length === 0 ? (
                    <p className="text-[11px] text-slate-500 px-2 py-1">
                      Tất cả công việc đã được gắn vào ghi chú này.
                    </p>
                  ) : (
                    tasks
                      .filter((t) => !activeNote.linkedTaskIds.includes(t.id))
                      .slice()
                      .sort((a, b) =>
                        (a.date || systemTodayKey).localeCompare(b.date || systemTodayKey)
                      )
                      .map((t) => {
                        const taskDateKey = t.date || systemTodayKey;
                        const milestone = formatTaskDateMilestone(
                          taskDateKey,
                          systemTodayKey
                        );
                        const isTodayTask = taskDateKey === systemTodayKey;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              toggleNoteLinkedTask(t.id);
                              setLinkPickerOpen(false);
                            }}
                            className="text-left px-2.5 py-1.5 rounded-lg hover:bg-indigo-500/15 text-[11px] font-medium flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span
                              className={`truncate min-w-0 flex-1 ${
                                t.done ? 'line-through text-slate-400' : ''
                              }`}
                            >
                              {t.title}
                            </span>
                            <span className="flex items-center gap-1.5 shrink-0">
                              <span
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${
                                  isTodayTask
                                    ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                                    : 'bg-slate-900/[0.06] dark:bg-white/10 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                <Calendar className="w-2.5 h-2.5" />
                                {milestone.short}
                                {t.scheduledHour ? ` · ${t.scheduledHour}` : ''}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {projectMap[t.projectId]?.name}
                              </span>
                            </span>
                          </button>
                        );
                      })
                  )}
                </div>
              </div>
            </div>

            {activeNote.linkedTaskIds.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {activeNote.linkedTaskIds.map((tid) => {
                  const t = tasks.find((item) => item.id === tid);
                  if (!t) return null;
                  const taskDateKey = t.date || systemTodayKey;
                  const milestone = formatTaskDateMilestone(
                    taskDateKey,
                    systemTodayKey
                  );
                  return (
                    <div
                      key={tid}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/70 dark:bg-white/10 border border-white/75 dark:border-white/20 text-[11px] font-medium shadow-2xs max-w-full"
                    >
                      <button
                        type="button"
                        onClick={() => toggleTaskDone(t.id)}
                        className="cursor-pointer apple-press shrink-0"
                      >
                        <CheckCircle2
                          className={`w-3.5 h-3.5 ${
                            t.done
                              ? 'text-emerald-500 animate-apple-pop'
                              : 'text-indigo-500 dark:text-indigo-300'
                          }`}
                        />
                      </button>
                      <span
                        className={`truncate ${
                          t.done ? 'line-through text-slate-400' : ''
                        }`}
                      >
                        {t.title}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full bg-indigo-500/10 dark:bg-white/10 text-[9.5px] font-semibold text-indigo-700 dark:text-indigo-200 shrink-0">
                        {milestone.short}
                        {t.scheduledHour ? ` · ${t.scheduledHour}` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleNoteLinkedTask(tid)}
                        className="text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Spacious Writing Canvas */}
          <textarea
            ref={noteTextareaRef}
            value={noteContentDraft}
            onCompositionStart={() => {
              noteContentComposingRef.current = true;
            }}
            onCompositionEnd={(e) => {
              noteContentComposingRef.current = false;
              const nextVal = e.target.value;
              setNoteContentDraft(nextVal);
              updateActiveNote({ content: nextVal });
            }}
            onChange={(e) => {
              const nextVal = e.target.value;
              setNoteContentDraft(nextVal);
              if (!noteContentComposingRef.current) {
                updateActiveNote({ content: nextVal });
              }
            }}
            onBlur={() => {
              if (!noteContentComposingRef.current && noteContentDraft !== activeNote.content) {
                updateActiveNote({ content: noteContentDraft });
              }
              flushPendingNoteSync(activeNote.id);
            }}
            className="flex-1 min-h-[260px] w-full resize-none bg-transparent text-[13.5px] leading-relaxed text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none"
            placeholder="Viết ý tưởng, nhật ký hoặc ghi chú cuộc họp tại đây..."
          />
        </div>
      ) : (
        <div
          className={`${
            mobileNoteView === 'list' ? 'hidden md:flex' : 'flex'
          } flex-1 min-w-0 p-6 flex-col items-center justify-center text-center gap-3 text-slate-500 dark:text-slate-400`}
        >
          <FileText className="w-8 h-8 opacity-60" />
          <p className="text-xs font-medium">Chưa có ghi chú nào trong tài khoản này.</p>
          <button
            type="button"
            onClick={handleCreateNote}
            className="px-4 py-2 rounded-full bg-[#0071E3] text-white text-xs font-semibold cursor-pointer apple-press"
          >
            + Tạo ghi chú đầu tiên
          </button>
        </div>
      )}
    </div>
  );
}

