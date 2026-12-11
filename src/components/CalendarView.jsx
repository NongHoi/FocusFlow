import React from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { GLASS_CARD, PROJECTS } from '../constants/workspace.js';
import { formatMonthTitleVi, shiftMonthKey } from '../utils/dateUtils.js';

export default function CalendarView({
  calendarMonth,
  setCalendarMonth,
  selectedDate,
  setSelectedDate,
  systemTodayKey,
  openNewScheduleModal,
  handleSwitchTab,
  monthGridCells,
  scheduleByDate,
  tasksByDateMap,
  projectMap,
  findLinkedTaskForBlock,
  openEditScheduleModal,
  currentScheduleBlocks,
}) {
  return (
    <div className="flex flex-col gap-4 w-full">
      <div className={`rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 ${GLASS_CARD}`}>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-full bg-white/60 dark:bg-white/10 border border-white/75 dark:border-white/15 p-1">
            <button
              type="button"
              onClick={() => setCalendarMonth((m) => shiftMonthKey(m, -1))}
              title="Tháng trước"
              className="w-7 h-7 rounded-full hover:bg-white dark:hover:bg-white/20 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs sm:text-sm font-bold text-slate-900 dark:text-white min-w-[116px] text-center">
              {formatMonthTitleVi(calendarMonth)}
            </span>
            <button
              type="button"
              onClick={() => setCalendarMonth((m) => shiftMonthKey(m, 1))}
              title="Tháng sau"
              className="w-7 h-7 rounded-full hover:bg-white dark:hover:bg-white/20 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {(selectedDate !== systemTodayKey || calendarMonth !== systemTodayKey.slice(0, 7)) && (
            <button
              type="button"
              onClick={() => {
                setSelectedDate(systemTodayKey);
                setCalendarMonth(systemTodayKey.slice(0, 7));
              }}
              className="px-3 py-1.5 rounded-full bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 cursor-pointer"
            >
              Hôm nay
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openNewScheduleModal()}
            className="px-4 py-2 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-sm apple-press"
          >
            <Plus className="w-3.5 h-3.5" />
            Thêm khung giờ
          </button>
          <button
            type="button"
            onClick={() => handleSwitchTab('today')}
            className="px-4 py-2 rounded-full bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            Tổng quan
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Lưới lịch 7 cột (Thứ 2 - Chủ Nhật) */}
      <div className={`rounded-2xl p-3 sm:p-4 overflow-x-auto liquid-scroll ${GLASS_CARD}`}>
        <div className="min-w-[600px]">
          <div className="grid grid-cols-7 gap-1.5 mb-2">
            {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((dow) => (
              <div
                key={dow}
                className="text-center text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 py-1"
              >
                {dow}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {monthGridCells.map((cell) => {
              const dayBlocks = [...(scheduleByDate[cell.dateKey] || [])].sort((a, b) =>
                String(a.hour || '').localeCompare(String(b.hour || ''))
              );
              const dayTasksCount = (tasksByDateMap[cell.dateKey] || []).length;
              const isTodayCell = cell.dateKey === systemTodayKey;
              const isSelectedCell = cell.dateKey === selectedDate;
              return (
                <div
                  key={cell.dateKey}
                  onClick={() => setSelectedDate(cell.dateKey)}
                  className={`min-h-[96px] rounded-xl p-1.5 border flex flex-col gap-1 cursor-pointer transition-all ${
                    isSelectedCell
                      ? 'bg-indigo-500/15 dark:bg-indigo-500/20 border-indigo-400 shadow-xs'
                      : isTodayCell
                        ? 'bg-white/75 dark:bg-white/15 border-emerald-400/70'
                        : cell.inCurrentMonth
                          ? 'bg-white/45 hover:bg-white/75 dark:bg-white/[0.04] dark:hover:bg-white/10 border-white/60 dark:border-white/10'
                          : 'bg-white/20 dark:bg-white/[0.01] border-white/30 dark:border-white/5 opacity-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center ${
                        isTodayCell
                          ? 'bg-[#0071E3] text-white'
                          : isSelectedCell
                            ? 'text-indigo-700 dark:text-indigo-200'
                            : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>
                    {dayTasksCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-white/70 dark:bg-white/15 text-[9.5px] font-semibold text-slate-600 dark:text-slate-300">
                        {dayTasksCount}v
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col gap-1 min-w-0">
                    {dayBlocks.slice(0, 3).map((b) => {
                      const proj = projectMap[b.projectId] || PROJECTS[1];
                      const linkedTask = findLinkedTaskForBlock(b);
                      const isBlockDone = Boolean(linkedTask?.done);
                      return (
                        <button
                          type="button"
                          key={b.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDate(cell.dateKey);
                            openEditScheduleModal(b);
                          }}
                          className={`w-full text-left px-1.5 py-0.5 rounded-md text-[10px] font-semibold truncate cursor-pointer transition-colors ${
                            isBlockDone
                              ? 'bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-400/40 line-through opacity-75'
                              : proj.badgeClass
                          }`}
                          title={`${b.hour} · ${b.title}${isBlockDone ? ' (Đã xong)' : ''}`}
                        >
                          {b.hour} {b.title}
                        </button>
                      );
                    })}
                    {dayBlocks.length > 3 && (
                      <span className="text-[9.5px] font-semibold text-indigo-700 dark:text-indigo-300 px-1">
                        +{dayBlocks.length - 3} lịch khác
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {PROJECTS.map((p) => {
          const count = currentScheduleBlocks.filter((b) => b.projectId === p.id).length;
          return (
            <div key={p.id} className={`rounded-2xl p-4 min-w-0 ${GLASS_CARD}`}>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span className={`w-2.5 h-2.5 rounded-full ${p.dotClass}`} />
                {p.name}
              </div>
              <div className="text-2xl font-bold mt-2">{count} khối giờ</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

