import { Router } from 'express';
import mongoose from 'mongoose';
import { Goal } from '../models/Goal.js';
import { Task } from '../models/Task.js';
import { ScheduleBlock } from '../models/ScheduleBlock.js';
import { Note } from '../models/Note.js';
import { User } from '../models/User.js';
import { requireAuth, requireDb, validateObjectIdParam } from '../middleware/auth.js';
import { getTodayKey } from '../utils/seedUserData.js';
import { broadcastToUser } from '../utils/realtime.js';

const router = Router();
router.use(requireDb, requireAuth);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function normalizeDateKey(raw) {
  return DATE_RE.test(String(raw || '')) ? String(raw) : getTodayKey();
}

function pickFields(source, allowedKeys) {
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

function serializeNote(n) {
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

function dateToLocalKey(dateObj) {
  const d = new Date(dateObj);
  if (Number.isNaN(d.getTime())) return getTodayKey();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function serializeTask(t) {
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
    order: typeof t.order === 'number' ? t.order : null,
  };
}

function serializeGoal(g) {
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

function serializeScheduleBlock(b) {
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

// GET /api/workspace — Tải toàn bộ dữ liệu làm việc của user theo ngày
router.get('/workspace', async (req, res) => {
  try {
    const date = normalizeDateKey(req.query.date);
    const todayKey = getTodayKey();
    const goalFilter =
      date === todayKey
        ? { userId: req.userId, $or: [{ date }, { date: { $exists: false } }, { date: '' }] }
        : { userId: req.userId, date };

    const [user, goals, rawTasks, blocks, allBlocks, notes] = await Promise.all([
      User.findById(req.userId),
      Goal.find(goalFilter).sort({ order: 1, createdAt: 1 }),
      Task.find({ userId: req.userId }).sort({ createdAt: -1 }),
      ScheduleBlock.find({ userId: req.userId, date }).sort({ hour: 1, createdAt: 1 }),
      ScheduleBlock.find({ userId: req.userId }).sort({ date: 1, hour: 1, createdAt: 1 }),
      Note.find({ userId: req.userId }).sort({ pinned: -1, updatedAt: -1 }),
    ]);

    const tasks = [...rawTasks].sort((a, b) => {
      const aHas = typeof a.order === 'number';
      const bHas = typeof b.order === 'number';
      if (aHas && bHas && a.order !== b.order) return a.order - b.order;
      if (aHas !== bHas) return aHas ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return res.json({
      date,
      serverTime: new Date().toISOString(),
      preferences: user?.preferences || null,
      goals: goals.map(serializeGoal),
      tasks: tasks.map(serializeTask),
      scheduleBlocks: blocks.map(serializeScheduleBlock),
      allScheduleBlocks: allBlocks.map(serializeScheduleBlock),
      notes: notes.map(serializeNote),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GOALS (Mục tiêu trọng tâm theo ngày)
router.post('/goals', async (req, res) => {
  try {
    const title = String(req.body.title || '').trim();
    if (!title) {
      return res.status(400).json({ error: 'Vui lòng nhập nội dung mục tiêu.' });
    }
    const date = normalizeDateKey(req.body.date);
    const count = await Goal.countDocuments({ userId: req.userId, date });
    const goal = await Goal.create({
      userId: req.userId,
      date,
      order: req.body.order !== undefined ? Number(req.body.order) : count + 1,
      label: String(req.body.label || `Mục tiêu #${count + 1}`).trim() || 'Mục tiêu',
      priority: req.body.priority || 'Cao',
      title,
      projectId: req.body.projectId || 'work',
      timeHint: String(req.body.timeHint || 'Hôm nay').trim() || 'Hôm nay',
      done: Boolean(req.body.done),
    });
    broadcastToUser(req.userId, { type: 'sync', resource: 'goals', date });
    return res.status(201).json({ goal: serializeGoal(goal) });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/goals/:id', validateObjectIdParam('id'), async (req, res) => {
  try {
    const patch = pickFields(req.body, ['done', 'title', 'priority', 'projectId', 'timeHint', 'label', 'date', 'order']);
    if (patch.title !== undefined) {
      patch.title = String(patch.title).trim();
      if (!patch.title) {
        return res.status(400).json({ error: 'Tiêu đề mục tiêu không được để trống.' });
      }
    }
    if (patch.date !== undefined) {
      patch.date = normalizeDateKey(patch.date);
    }
    const goal = await Goal.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: patch },
      { new: true, runValidators: true }
    );
    if (!goal) return res.status(404).json({ error: 'Không tìm thấy mục tiêu.' });
    broadcastToUser(req.userId, { type: 'sync', resource: 'goals', date: goal.date });
    return res.json({ goal: serializeGoal(goal) });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.delete('/goals/:id', validateObjectIdParam('id'), async (req, res) => {
  try {
    const goal = await Goal.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!goal) {
      return res.status(404).json({ error: 'Không tìm thấy mục tiêu.' });
    }
    broadcastToUser(req.userId, { type: 'sync', resource: 'goals', date: goal.date });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// TASKS
router.post('/tasks', async (req, res) => {
  try {
    const title = String(req.body.title || '').trim();
    if (!title) {
      return res.status(400).json({ error: 'Vui lòng nhập tên công việc.' });
    }
    const minOrderedTask = await Task.findOne({
      userId: req.userId,
      order: { $ne: null },
    })
      .sort({ order: 1 })
      .select('order')
      .lean();
    const nextOrder =
      typeof minOrderedTask?.order === 'number' ? minOrderedTask.order - 1 : 0;

    const task = await Task.create({
      userId: req.userId,
      date: normalizeDateKey(req.body.date),
      title,
      priority: req.body.priority || 'Trung bình',
      projectId: req.body.projectId || 'work',
      tag: req.body.tag || 'Mới',
      duration: req.body.duration || '30p',
      done: Boolean(req.body.done),
      order: nextOrder,
    });
    broadcastToUser(req.userId, { type: 'sync', resource: 'tasks' });
    return res.status(201).json({ task: serializeTask(task) });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.put('/tasks/reorder', async (req, res) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const ops = [];
    for (const item of items) {
      if (!item || !mongoose.isValidObjectId(item.id)) continue;
      const numericOrder = Number(item.order);
      if (!Number.isFinite(numericOrder)) continue;
      const updateFields = { order: numericOrder };
      if (item.date !== undefined && DATE_RE.test(String(item.date))) {
        updateFields.date = String(item.date);
      }
      ops.push({
        updateOne: {
          filter: { _id: item.id, userId: req.userId },
          update: { $set: updateFields },
        },
      });
    }
    if (ops.length > 0) {
      await Task.bulkWrite(ops, { ordered: false });
      broadcastToUser(req.userId, { type: 'sync', resource: 'tasks' });
    }
    return res.json({ ok: true, updated: ops.length });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/tasks/:id', validateObjectIdParam('id'), async (req, res) => {
  try {
    const patch = pickFields(req.body, ['date', 'title', 'priority', 'projectId', 'tag', 'duration', 'done']);
    if (patch.date !== undefined) {
      patch.date = normalizeDateKey(patch.date);
    }
    if (patch.title !== undefined) {
      patch.title = String(patch.title).trim();
      if (!patch.title) {
        return res.status(400).json({ error: 'Tên công việc không được để trống.' });
      }
    }
    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: patch },
      { new: true, runValidators: true }
    );
    if (!task) return res.status(404).json({ error: 'Không tìm thấy công việc.' });
    broadcastToUser(req.userId, { type: 'sync', resource: 'tasks' });
    return res.json({ task: serializeTask(task) });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.delete('/tasks/:id', validateObjectIdParam('id'), async (req, res) => {
  try {
    const result = await Task.deleteOne({ _id: req.params.id, userId: req.userId });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Không tìm thấy công việc.' });
    }
    await Note.updateMany(
      { userId: req.userId },
      { $pull: { linkedTaskIds: req.params.id } }
    );
    broadcastToUser(req.userId, { type: 'sync', resource: 'tasks' });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// SCHEDULE BLOCKS (Khung giờ tùy chỉnh theo từng ngày)
router.post('/schedule', async (req, res) => {
  try {
    const date = normalizeDateKey(req.body.date);
    const hour = String(req.body.hour || '').trim();
    if (!TIME_RE.test(hour)) {
      return res.status(400).json({ error: 'Khung giờ không hợp lệ (định dạng HH:MM, ví dụ 08:30).' });
    }
    const title = String(req.body.title || '').trim();
    if (!title) {
      return res.status(400).json({ error: 'Tên lịch trình không được để trống.' });
    }
    const block = await ScheduleBlock.create({
      userId: req.userId,
      date,
      hour,
      title,
      projectId: req.body.projectId || 'work',
      duration: req.body.duration || '60p',
      taskId: req.body.taskId || null,
    });
    broadcastToUser(req.userId, { type: 'sync', resource: 'schedule', date });
    return res.status(201).json({ block: serializeScheduleBlock(block) });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/schedule/:id', validateObjectIdParam('id'), async (req, res) => {
  try {
    const patch = pickFields(req.body, ['date', 'hour', 'title', 'projectId', 'duration', 'taskId']);
    if (patch.date !== undefined) {
      patch.date = normalizeDateKey(patch.date);
    }
    if (patch.hour !== undefined) {
      patch.hour = String(patch.hour).trim();
      if (!TIME_RE.test(patch.hour)) {
        return res.status(400).json({ error: 'Khung giờ không hợp lệ (định dạng HH:MM).' });
      }
    }
    if (patch.title !== undefined) {
      patch.title = String(patch.title).trim();
      if (!patch.title) {
        return res.status(400).json({ error: 'Tên lịch trình không được để trống.' });
      }
    }
    const block = await ScheduleBlock.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: patch },
      { new: true, runValidators: true }
    );
    if (!block) {
      return res.status(404).json({ error: 'Không tìm thấy khối lịch trình.' });
    }
    broadcastToUser(req.userId, { type: 'sync', resource: 'schedule', date: block.date });
    return res.json({ block: serializeScheduleBlock(block) });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.delete('/schedule/:id', validateObjectIdParam('id'), async (req, res) => {
  try {
    const block = await ScheduleBlock.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!block) {
      return res.status(404).json({ error: 'Không tìm thấy khối lịch trình.' });
    }
    broadcastToUser(req.userId, { type: 'sync', resource: 'schedule', date: block.date });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// NOTES
router.post('/notes', async (req, res) => {
  try {
    const note = await Note.create({
      userId: req.userId,
      title: String(req.body.title || 'Ghi chú mới').trim() || 'Ghi chú mới',
      content: req.body.content || '',
      pinned: Boolean(req.body.pinned),
      tags: Array.isArray(req.body.tags) ? req.body.tags : ['#ghichu'],
      linkedTaskIds: Array.isArray(req.body.linkedTaskIds) ? req.body.linkedTaskIds : [],
    });
    broadcastToUser(req.userId, { type: 'sync', resource: 'notes' });
    return res.status(201).json({ note: serializeNote(note) });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.patch('/notes/:id', validateObjectIdParam('id'), async (req, res) => {
  try {
    const patch = pickFields(req.body, ['title', 'content', 'pinned', 'tags', 'linkedTaskIds']);
    const note = await Note.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: patch },
      { new: true, runValidators: true }
    );
    if (!note) return res.status(404).json({ error: 'Không tìm thấy ghi chú.' });
    broadcastToUser(req.userId, { type: 'sync', resource: 'notes' });
    return res.json({ note: serializeNote(note) });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.delete('/notes/:id', validateObjectIdParam('id'), async (req, res) => {
  try {
    const result = await Note.deleteOne({ _id: req.params.id, userId: req.userId });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Không tìm thấy ghi chú.' });
    }
    broadcastToUser(req.userId, { type: 'sync', resource: 'notes' });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
