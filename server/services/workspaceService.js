import mongoose from 'mongoose';
import { Goal } from '../models/Goal.js';
import { Task } from '../models/Task.js';
import { ScheduleBlock } from '../models/ScheduleBlock.js';
import { Note } from '../models/Note.js';
import { User } from '../models/User.js';
import { broadcastToUser } from '../utils/realtime.js';

export function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export class WorkspaceServiceError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function normalizeDateKey(raw) {
  return DATE_RE.test(String(raw || '')) ? String(raw) : getTodayKey();
}

export function pickFields(source, allowedKeys) {
  const result = {};
  for (const key of allowedKeys) {
    if (source && source[key] !== undefined) {
      result[key] = source[key];
    }
  }
  return result;
}

function formatRelativeTime(date) {
  if (!date) return 'Vừa xong';
  const d = new Date(date);
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function dateToLocalKey(dateObj) {
  const d = new Date(dateObj);
  if (Number.isNaN(d.getTime())) return getTodayKey();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function serializeNote(n) {
  return {
    id: String(n._id),
    title: n.title,
    content: n.content,
    pinned: Boolean(n.pinned),
    tags: n.tags || [],
    linkedTaskIds: n.linkedTaskIds || [],
    updatedAt: formatRelativeTime(n.updatedAt),
  };
}

export function serializeTask(t) {
  const fallbackDate = t.createdAt ? dateToLocalKey(t.createdAt) : getTodayKey();
  return {
    id: String(t._id),
    date: DATE_RE.test(String(t.date || '')) ? String(t.date) : fallbackDate,
    title: t.title,
    priority: t.priority,
    projectId: t.projectId,
    tag: t.tag,
    duration: t.duration,
    done: Boolean(t.done),
    isFocusGoal: Boolean(t.isFocusGoal),
    order: typeof t.order === 'number' ? t.order : null,
  };
}

export function serializeGoal(g) {
  return {
    id: String(g._id),
    date: g.date || getTodayKey(),
    label: g.label,
    priority: g.priority,
    title: g.title,
    projectId: g.projectId,
    timeHint: g.timeHint,
    done: Boolean(g.done),
  };
}

export function serializeScheduleBlock(b) {
  return {
    id: String(b._id),
    date: b.date,
    hour: b.hour,
    title: b.title,
    projectId: b.projectId,
    duration: b.duration,
    taskId: b.taskId || null,
  };
}

function assertValidObjectId(id, label = 'id') {
  if (!mongoose.isValidObjectId(id)) {
    throw new WorkspaceServiceError(400, `ID không hợp lệ (${label}).`);
  }
}

export function sortTasksList(rawTasks) {
  return [...rawTasks].sort((a, b) => {
    const aHas = typeof a.order === 'number';
    const bHas = typeof b.order === 'number';
    if (aHas && bHas && a.order !== b.order) return a.order - b.order;
    if (aHas !== bHas) return aHas ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export async function getWorkspaceSnapshot(userId, rawDate) {
  const date = normalizeDateKey(rawDate);
  const todayKey = getTodayKey();
  const goalFilter =
    date === todayKey
      ? { userId, $or: [{ date }, { date: { $exists: false } }, { date: '' }] }
      : { userId, date };

  const [user, goals, rawTasks, blocks, allBlocks, notes] = await Promise.all([
    User.findById(userId),
    Goal.find(goalFilter).sort({ order: 1, createdAt: 1 }),
    Task.find({ userId }).sort({ createdAt: -1 }),
    ScheduleBlock.find({ userId, date }).sort({ hour: 1, createdAt: 1 }),
    ScheduleBlock.find({ userId }).sort({ date: 1, hour: 1, createdAt: 1 }),
    Note.find({ userId }).sort({ pinned: -1, updatedAt: -1 }),
  ]);

  return {
    date,
    serverTime: new Date().toISOString(),
    preferences: user?.preferences || null,
    goals: goals.map(serializeGoal),
    tasks: sortTasksList(rawTasks).map(serializeTask),
    scheduleBlocks: blocks.map(serializeScheduleBlock),
    allScheduleBlocks: allBlocks.map(serializeScheduleBlock),
    notes: notes.map(serializeNote),
  };
}

export async function listGoals(userId, rawDate) {
  const date = normalizeDateKey(rawDate);
  const todayKey = getTodayKey();
  const filter =
    date === todayKey
      ? { userId, $or: [{ date }, { date: { $exists: false } }, { date: '' }] }
      : { userId, date };
  const goals = await Goal.find(filter).sort({ order: 1, createdAt: 1 });
  return goals.map(serializeGoal);
}

export async function createGoal(userId, input) {
  const title = String(input?.title || '').trim();
  if (!title) {
    throw new WorkspaceServiceError(400, 'Vui lòng nhập nội dung mục tiêu.');
  }
  const date = normalizeDateKey(input?.date);
  const count = await Goal.countDocuments({ userId, date });
  const goal = await Goal.create({
    userId,
    date,
    order: input?.order !== undefined ? Number(input.order) : count + 1,
    label: String(input?.label || `Mục tiêu #${count + 1}`).trim() || 'Mục tiêu',
    priority: input?.priority || 'Cao',
    title,
    projectId: input?.projectId || 'work',
    timeHint: String(input?.timeHint || 'Hôm nay').trim() || 'Hôm nay',
    done: Boolean(input?.done),
  });
  broadcastToUser(userId, { type: 'sync', resource: 'goals', date });
  return serializeGoal(goal);
}

export async function updateGoal(userId, goalId, input) {
  assertValidObjectId(goalId, 'goalId');
  const patch = pickFields(input, [
    'done',
    'title',
    'priority',
    'projectId',
    'timeHint',
    'label',
    'date',
    'order',
  ]);
  if (patch.title !== undefined) {
    patch.title = String(patch.title).trim();
    if (!patch.title) {
      throw new WorkspaceServiceError(400, 'Tiêu đề mục tiêu không được để trống.');
    }
  }
  if (patch.date !== undefined) {
    patch.date = normalizeDateKey(patch.date);
  }
  const goal = await Goal.findOneAndUpdate(
    { _id: goalId, userId },
    { $set: patch },
    { returnDocument: 'after', runValidators: true }
  );
  if (!goal) {
    throw new WorkspaceServiceError(404, 'Không tìm thấy mục tiêu.');
  }
  broadcastToUser(userId, { type: 'sync', resource: 'goals', date: goal.date });
  return serializeGoal(goal);
}

export async function deleteGoal(userId, goalId) {
  assertValidObjectId(goalId, 'goalId');
  const goal = await Goal.findOneAndDelete({ _id: goalId, userId });
  if (!goal) {
    throw new WorkspaceServiceError(404, 'Không tìm thấy mục tiêu.');
  }
  broadcastToUser(userId, { type: 'sync', resource: 'goals', date: goal.date });
  return { ok: true, id: String(goal._id) };
}

export async function listTasks(userId, filters = {}) {
  const rawTasks = await Task.find({ userId }).sort({ createdAt: -1 });
  let list = sortTasksList(rawTasks).map(serializeTask);
  if (filters.date) {
    const targetDate = normalizeDateKey(filters.date);
    list = list.filter((t) => t.date === targetDate);
  }
  if (typeof filters.done === 'boolean') {
    list = list.filter((t) => t.done === filters.done);
  }
  if (filters.projectId) {
    list = list.filter((t) => t.projectId === filters.projectId);
  }
  if (filters.search) {
    const q = String(filters.search).trim().toLowerCase();
    if (q) {
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          String(t.tag || '')
            .toLowerCase()
            .includes(q)
      );
    }
  }
  return list;
}

export async function createTask(userId, input) {
  const title = String(input?.title || '').trim();
  if (!title) {
    throw new WorkspaceServiceError(400, 'Vui lòng nhập tên công việc.');
  }
  const minOrderedTask = await Task.findOne({
    userId,
    order: { $ne: null },
  })
    .sort({ order: 1 })
    .select('order')
    .lean();
  const nextOrder = typeof minOrderedTask?.order === 'number' ? minOrderedTask.order - 1 : 0;

  const task = await Task.create({
    userId,
    date: normalizeDateKey(input?.date),
    title,
    priority: input?.priority || 'Trung bình',
    projectId: input?.projectId || 'work',
    tag: input?.tag || 'Mới',
    duration: input?.duration || '30p',
    done: Boolean(input?.done),
    isFocusGoal: Boolean(input?.isFocusGoal),
    order: nextOrder,
  });
  broadcastToUser(userId, { type: 'sync', resource: 'tasks' });
  return serializeTask(task);
}

export async function reorderTasks(userId, items = []) {
  const ops = [];
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || !mongoose.isValidObjectId(item.id)) continue;
    const numericOrder = Number(item.order);
    if (!Number.isFinite(numericOrder)) continue;
    const updateFields = { order: numericOrder };
    if (item.date !== undefined && DATE_RE.test(String(item.date))) {
      updateFields.date = String(item.date);
    }
    ops.push({
      updateOne: {
        filter: { _id: item.id, userId },
        update: { $set: updateFields },
      },
    });
  }
  if (ops.length > 0) {
    await Task.bulkWrite(ops, { ordered: false });
    broadcastToUser(userId, { type: 'sync', resource: 'tasks' });
  }
  return { ok: true, updated: ops.length };
}

export async function updateTask(userId, taskId, input) {
  assertValidObjectId(taskId, 'taskId');
  const patch = pickFields(input, [
    'date',
    'title',
    'priority',
    'projectId',
    'tag',
    'duration',
    'done',
    'isFocusGoal',
  ]);
  if (patch.isFocusGoal !== undefined) {
    patch.isFocusGoal = Boolean(patch.isFocusGoal);
  }
  if (patch.date !== undefined) {
    patch.date = normalizeDateKey(patch.date);
  }
  if (patch.title !== undefined) {
    patch.title = String(patch.title).trim();
    if (!patch.title) {
      throw new WorkspaceServiceError(400, 'Tên công việc không được để trống.');
    }
  }
  const task = await Task.findOneAndUpdate(
    { _id: taskId, userId },
    { $set: patch },
    { returnDocument: 'after', runValidators: true }
  );
  if (!task) {
    throw new WorkspaceServiceError(404, 'Không tìm thấy công việc.');
  }
  broadcastToUser(userId, { type: 'sync', resource: 'tasks' });
  return serializeTask(task);
}

export async function deleteTask(userId, taskId) {
  assertValidObjectId(taskId, 'taskId');
  const result = await Task.deleteOne({ _id: taskId, userId });
  if (result.deletedCount === 0) {
    throw new WorkspaceServiceError(404, 'Không tìm thấy công việc.');
  }
  await Note.updateMany({ userId }, { $pull: { linkedTaskIds: String(taskId) } });
  broadcastToUser(userId, { type: 'sync', resource: 'tasks' });
  return { ok: true, id: String(taskId) };
}

export async function listScheduleBlocks(userId, { date, all = false } = {}) {
  if (all) {
    const blocks = await ScheduleBlock.find({ userId }).sort({ date: 1, hour: 1, createdAt: 1 });
    return blocks.map(serializeScheduleBlock);
  }
  const targetDate = normalizeDateKey(date);
  const blocks = await ScheduleBlock.find({ userId, date: targetDate }).sort({
    hour: 1,
    createdAt: 1,
  });
  return blocks.map(serializeScheduleBlock);
}

export async function createScheduleBlock(userId, input) {
  const date = normalizeDateKey(input?.date);
  const hour = String(input?.hour || '').trim();
  if (!TIME_RE.test(hour)) {
    throw new WorkspaceServiceError(
      400,
      'Khung giờ không hợp lệ (định dạng HH:MM, ví dụ 08:30).'
    );
  }
  const title = String(input?.title || '').trim();
  if (!title) {
    throw new WorkspaceServiceError(400, 'Tên lịch trình không được để trống.');
  }
  const block = await ScheduleBlock.create({
    userId,
    date,
    hour,
    title,
    projectId: input?.projectId || 'work',
    duration: input?.duration || '60p',
    taskId: input?.taskId || null,
  });
  broadcastToUser(userId, { type: 'sync', resource: 'schedule', date });
  return serializeScheduleBlock(block);
}

export async function updateScheduleBlock(userId, blockId, input) {
  assertValidObjectId(blockId, 'blockId');
  const patch = pickFields(input, ['date', 'hour', 'title', 'projectId', 'duration', 'taskId']);
  if (patch.date !== undefined) {
    patch.date = normalizeDateKey(patch.date);
  }
  if (patch.hour !== undefined) {
    patch.hour = String(patch.hour).trim();
    if (!TIME_RE.test(patch.hour)) {
      throw new WorkspaceServiceError(400, 'Khung giờ không hợp lệ (định dạng HH:MM).');
    }
  }
  if (patch.title !== undefined) {
    patch.title = String(patch.title).trim();
    if (!patch.title) {
      throw new WorkspaceServiceError(400, 'Tên lịch trình không được để trống.');
    }
  }
  const block = await ScheduleBlock.findOneAndUpdate(
    { _id: blockId, userId },
    { $set: patch },
    { returnDocument: 'after', runValidators: true }
  );
  if (!block) {
    throw new WorkspaceServiceError(404, 'Không tìm thấy khối lịch trình.');
  }
  broadcastToUser(userId, { type: 'sync', resource: 'schedule', date: block.date });
  return serializeScheduleBlock(block);
}

export async function deleteScheduleBlock(userId, blockId) {
  assertValidObjectId(blockId, 'blockId');
  const block = await ScheduleBlock.findOneAndDelete({ _id: blockId, userId });
  if (!block) {
    throw new WorkspaceServiceError(404, 'Không tìm thấy khối lịch trình.');
  }
  broadcastToUser(userId, { type: 'sync', resource: 'schedule', date: block.date });
  return { ok: true, id: String(block._id) };
}

export async function listNotes(userId, filters = {}) {
  const query = { userId };
  if (filters.pinnedOnly) {
    query.pinned = true;
  }
  const notes = await Note.find(query).sort({ pinned: -1, updatedAt: -1 });
  let list = notes.map(serializeNote);
  if (filters.search) {
    const q = String(filters.search).trim().toLowerCase();
    if (q) {
      list = list.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((tag) => String(tag).toLowerCase().includes(q))
      );
    }
  }
  return list;
}

export async function createNote(userId, input) {
  const note = await Note.create({
    userId,
    title: String(input?.title || 'Ghi chú mới').trim() || 'Ghi chú mới',
    content: input?.content || '',
    pinned: Boolean(input?.pinned),
    tags: Array.isArray(input?.tags) ? input.tags : ['#ghichu'],
    linkedTaskIds: Array.isArray(input?.linkedTaskIds) ? input.linkedTaskIds : [],
  });
  broadcastToUser(userId, { type: 'sync', resource: 'notes' });
  return serializeNote(note);
}

export async function updateNote(userId, noteId, input) {
  assertValidObjectId(noteId, 'noteId');
  const patch = pickFields(input, ['title', 'content', 'pinned', 'tags', 'linkedTaskIds']);
  const note = await Note.findOneAndUpdate(
    { _id: noteId, userId },
    { $set: patch },
    { returnDocument: 'after', runValidators: true }
  );
  if (!note) {
    throw new WorkspaceServiceError(404, 'Không tìm thấy ghi chú.');
  }
  broadcastToUser(userId, { type: 'sync', resource: 'notes' });
  return serializeNote(note);
}

export async function deleteNote(userId, noteId) {
  assertValidObjectId(noteId, 'noteId');
  const result = await Note.deleteOne({ _id: noteId, userId });
  if (result.deletedCount === 0) {
    throw new WorkspaceServiceError(404, 'Không tìm thấy ghi chú.');
  }
  broadcastToUser(userId, { type: 'sync', resource: 'notes' });
  return { ok: true, id: String(noteId) };
}

