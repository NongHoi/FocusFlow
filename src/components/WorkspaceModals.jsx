import React from 'react';
import { Trash2, X } from 'lucide-react';
import { GLASS_PANEL, PROJECTS } from '../constants/workspace.js';
import DateInput, { formatDateDDMMYYYY } from './DateInput.jsx';
import TimeInput24 from './TimeInput24.jsx';

export function TaskEditModal({
  editingTask,
  setEditingTask,
  selectedDate,
  backdropHandlers,
  onSave,
  onDelete,
}) {
  if (!editingTask) return null;

  return (
    <div
      {...backdropHandlers}
      className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-md flex items-center justify-center p-4 animate-apple-backdrop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-3xl ${GLASS_PANEL} p-5 flex flex-col gap-4 animate-apple-sheet`}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">
              {editingTask.isNew ? 'Tạo công việc mới' : 'Chỉnh sửa công việc'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Cập nhật nội dung, dự án, ưu tiên và thẻ
            </p>
          </div>
          <button
            onClick={() => setEditingTask(null)}
            className="p-1.5 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSave} className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Tên công việc
            </label>
            <input
              type="text"
              autoFocus
              value={editingTask.title}
              onChange={(e) =>
                setEditingTask((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="Nhập tên công việc..."
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white/65 dark:bg-white/10 border border-white/75 dark:border-white/20 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Dự án
            </label>
            <div className="grid grid-cols-3 gap-2">
              {PROJECTS.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() =>
                    setEditingTask((prev) => ({ ...prev, projectId: p.id }))
                  }
                  className={`py-2 px-2.5 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1.5 border apple-press cursor-pointer ${
                    editingTask.projectId === p.id
                      ? 'border-indigo-400 bg-white/85 dark:bg-white/20 text-indigo-700 dark:text-white shadow-xs'
                      : 'border-white/60 dark:border-white/15 bg-white/35 dark:bg-white/5 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${p.dotClass}`} />
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Mức độ ưu tiên
            </label>
            <div className="grid grid-cols-3 gap-2">
              {['Cao', 'Trung bình', 'Thấp'].map((prio) => (
                <button
                  type="button"
                  key={prio}
                  onClick={() =>
                    setEditingTask((prev) => ({ ...prev, priority: prio }))
                  }
                  className={`py-1.5 px-2.5 rounded-xl text-[11px] font-semibold border apple-press cursor-pointer ${
                    editingTask.priority === prio
                      ? 'border-indigo-400 bg-indigo-600/90 text-white shadow-xs'
                      : 'border-white/60 dark:border-white/15 bg-white/40 dark:bg-white/5 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {prio}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Ngày thực hiện
              </label>
              <DateInput
                value={editingTask.date || selectedDate}
                onChange={(e) =>
                  setEditingTask((prev) => ({
                    ...prev,
                    date: e.target.value || selectedDate,
                  }))
                }
                aria-label="Ngày thực hiện"
                className="w-full px-3 py-2 rounded-xl bg-white/65 dark:bg-white/10 border border-white/75 dark:border-white/20 text-xs focus-within:border-indigo-400"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Thẻ (#tag)
              </label>
              <input
                type="text"
                value={editingTask.tag}
                onChange={(e) =>
                  setEditingTask((prev) => ({ ...prev, tag: e.target.value }))
                }
                placeholder="Frontend, UI/UX..."
                className="w-full px-3 py-2 rounded-xl bg-white/65 dark:bg-white/10 border border-white/75 dark:border-white/20 text-xs focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-2xl bg-white/55 dark:bg-white/10 border border-white/75 dark:border-white/20 cursor-pointer hover:bg-white/75 dark:hover:bg-white/15 transition-colors">
            <input
              type="checkbox"
              checked={Boolean(editingTask.isFocusGoal)}
              onChange={(e) =>
                setEditingTask((prev) => ({
                  ...prev,
                  isFocusGoal: e.target.checked,
                }))
              }
              className="mt-0.5 w-4 h-4 rounded accent-[#0071E3] cursor-pointer shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                Đưa lên Mục tiêu trọng tâm
              </div>
            </div>
          </label>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/45 dark:border-white/10">
            {!editingTask.isNew ? (
              <button
                type="button"
                onClick={() => onDelete(editingTask.id)}
                className="px-3.5 py-2 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-1.5 apple-press cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Xóa
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                className="px-4 py-2 rounded-full bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 text-xs font-semibold apple-press cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold apple-press cursor-pointer shadow-sm"
              >
                {editingTask.isNew ? 'Tạo công việc' : 'Lưu thay đổi'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ScheduleBlockModal({
  scheduleModal,
  setScheduleModal,
  selectedDate,
  tasks,
  projectMap,
  backdropHandlers,
  onSave,
  onRemove,
  onAssignQuickTask,
}) {
  if (!scheduleModal) return null;

  return (
    <div
      {...backdropHandlers}
      className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-md flex items-center justify-center p-4 animate-apple-backdrop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-3xl ${GLASS_PANEL} p-5 flex flex-col gap-4 animate-apple-sheet`}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">
              {scheduleModal.isNew ? 'Thêm khung giờ mới' : 'Chỉnh sửa khung giờ'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Chọn ngày và bất kỳ giờ nào bạn muốn sắp xếp
            </p>
          </div>
          <button
            type="button"
            onClick={() => setScheduleModal(null)}
            className="p-1.5 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSave} className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Ngày
              </label>
              <DateInput
                value={scheduleModal.date}
                onChange={(e) =>
                  setScheduleModal((prev) => ({
                    ...prev,
                    date: e.target.value || selectedDate,
                  }))
                }
                aria-label="Ngày lịch trình"
                className="w-full px-3 py-2 rounded-xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs font-medium focus-within:border-indigo-400"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Giờ bắt đầu
              </label>
              <TimeInput24
                value={scheduleModal.hour}
                onChange={(nextHour) =>
                  setScheduleModal((prev) => ({ ...prev, hour: nextHour }))
                }
                className="w-full px-3 py-2 rounded-xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs focus-within:border-indigo-400"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Nội dung lịch trình
            </label>
            <input
              type="text"
              autoFocus
              value={scheduleModal.title}
              onChange={(e) =>
                setScheduleModal((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="Ví dụ: Deep Work, Họp team, Chạy bộ..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs focus:outline-none focus:border-indigo-400"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              {PROJECTS.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() =>
                    setScheduleModal((prev) => ({ ...prev, projectId: p.id }))
                  }
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1.5 border cursor-pointer transition-all ${
                    scheduleModal.projectId === p.id
                      ? 'border-indigo-400 bg-white/80 dark:bg-white/20 text-indigo-700 dark:text-white'
                      : 'border-white/60 dark:border-white/15 bg-white/35 dark:bg-white/5 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${p.dotClass}`} />
                  {p.name}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              {!scheduleModal.isNew && (
                <button
                  type="button"
                  onClick={() => onRemove(scheduleModal.id, scheduleModal.date)}
                  className="px-3 py-1.5 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-300 text-xs font-semibold cursor-pointer"
                >
                  Xóa
                </button>
              )}
              <button
                type="submit"
                className="px-4 py-1.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold cursor-pointer shadow-sm apple-press"
              >
                {scheduleModal.isNew ? 'Lưu lịch' : 'Cập nhật'}
              </button>
            </div>
          </div>
        </form>

        {scheduleModal.isNew && (
          <div className="border-t border-white/50 dark:border-white/10 pt-3 flex flex-col gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Hoặc gán nhanh Task chưa xong vào {scheduleModal.hour || 'giờ đã chọn'}
            </span>
            <div className="max-h-36 overflow-y-auto liquid-scroll flex flex-col gap-1.5">
              {tasks
                .filter((t) => !t.done)
                .map((t) => (
                  <button
                    type="button"
                    key={t.id}
                    onClick={() =>
                      onAssignQuickTask({
                        isNew: true,
                        date: scheduleModal.date,
                        hour: scheduleModal.hour,
                        title: t.title,
                        projectId: t.projectId,
                        duration: scheduleModal.duration || t.duration || '45p',
                        taskId: t.id,
                      })
                    }
                    className="text-left px-3 py-2 rounded-xl bg-white/50 hover:bg-white/80 dark:bg-white/5 dark:hover:bg-white/15 border border-white/60 dark:border-white/15 text-xs flex items-center justify-between gap-2 transition-all cursor-pointer"
                  >
                    <span className="break-words [overflow-wrap:anywhere] line-clamp-2 font-medium flex-1 min-w-0">
                      {t.title}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                      {projectMap[t.projectId]?.name}
                    </span>
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function GoalEditModal({
  editingGoal,
  setEditingGoal,
  selectedDate,
  backdropHandlers,
  onSave,
  onDelete,
}) {
  if (!editingGoal) return null;

  return (
    <div
      {...backdropHandlers}
      className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-md flex items-center justify-center p-4 animate-apple-backdrop"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-3xl ${GLASS_PANEL} p-5 flex flex-col gap-4 animate-apple-sheet`}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">
              {editingGoal.isNew ? 'Thêm mục tiêu trọng tâm' : 'Chỉnh sửa mục tiêu'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Áp dụng cho ngày {formatDateDDMMYYYY(editingGoal.date)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditingGoal(null)}
            className="p-1.5 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSave} className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Nhãn mục tiêu
              </label>
              <input
                type="text"
                value={editingGoal.label}
                onChange={(e) =>
                  setEditingGoal((prev) => ({ ...prev, label: e.target.value }))
                }
                placeholder="Mục tiêu #1"
                className="w-full px-3 py-2 rounded-xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs focus:outline-none focus:border-indigo-400"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Ngày áp dụng
              </label>
              <DateInput
                value={editingGoal.date}
                onChange={(e) =>
                  setEditingGoal((prev) => ({
                    ...prev,
                    date: e.target.value || selectedDate,
                  }))
                }
                aria-label="Ngày áp dụng mục tiêu"
                className="w-full px-3 py-2 rounded-xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs focus-within:border-indigo-400"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Nội dung mục tiêu
            </label>
            <input
              type="text"
              autoFocus
              required
              value={editingGoal.title}
              onChange={(e) =>
                setEditingGoal((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="Nhập mục tiêu quan trọng nhất..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs focus:outline-none focus:border-indigo-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Mức độ ưu tiên
              </label>
              <select
                value={editingGoal.priority}
                onChange={(e) =>
                  setEditingGoal((prev) => ({ ...prev, priority: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs focus:outline-none cursor-pointer"
              >
                <option value="Cao" className="bg-white dark:bg-slate-900">
                  Cao
                </option>
                <option value="Trung bình" className="bg-white dark:bg-slate-900">
                  Trung bình
                </option>
                <option value="Thấp" className="bg-white dark:bg-slate-900">
                  Thấp
                </option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Ghi chú thời gian
              </label>
              <input
                type="text"
                value={editingGoal.timeHint}
                onChange={(e) =>
                  setEditingGoal((prev) => ({ ...prev, timeHint: e.target.value }))
                }
                placeholder="Ví dụ: 09:00 – 11:00"
                className="w-full px-3 py-2 rounded-xl bg-white/65 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              {PROJECTS.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() =>
                    setEditingGoal((prev) => ({ ...prev, projectId: p.id }))
                  }
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1.5 border cursor-pointer transition-all ${
                    editingGoal.projectId === p.id
                      ? 'border-indigo-400 bg-white/80 dark:bg-white/20 text-indigo-700 dark:text-white'
                      : 'border-white/60 dark:border-white/15 bg-white/35 dark:bg-white/5 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${p.dotClass}`} />
                  {p.name}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              {!editingGoal.isNew && (
                <button
                  type="button"
                  onClick={() => onDelete(editingGoal.id, editingGoal.date)}
                  className="px-3 py-1.5 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-300 text-xs font-semibold cursor-pointer"
                >
                  Xóa
                </button>
              )}
              <button
                type="submit"
                className="px-4 py-1.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold cursor-pointer shadow-sm apple-press"
              >
                {editingGoal.isNew ? 'Tạo mục tiêu' : 'Lưu thay đổi'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

