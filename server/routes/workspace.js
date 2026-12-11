import { Router } from 'express';
import { requireAuth, requireDb, validateObjectIdParam } from '../middleware/auth.js';
import {
  createGoal,
  createNote,
  createScheduleBlock,
  createTask,
  deleteGoal,
  deleteNote,
  deleteScheduleBlock,
  deleteTask,
  getWorkspaceSnapshot,
  reorderTasks,
  updateGoal,
  updateNote,
  updateScheduleBlock,
  updateTask,
  WorkspaceServiceError,
} from '../services/workspaceService.js';

const router = Router();
router.use(requireDb, requireAuth);

function sendServiceError(res, err, fallbackStatus = 400) {
  const status = err instanceof WorkspaceServiceError ? err.status : fallbackStatus;
  return res.status(status).json({ error: err.message });
}

// GET /api/workspace — Tải toàn bộ dữ liệu làm việc của user theo ngày
router.get('/workspace', async (req, res) => {
  try {
    const payload = await getWorkspaceSnapshot(req.userId, req.query.date);
    return res.json(payload);
  } catch (err) {
    return sendServiceError(res, err, 500);
  }
});

// GOALS (Mục tiêu trọng tâm theo ngày)
router.post('/goals', async (req, res) => {
  try {
    const goal = await createGoal(req.userId, req.body);
    return res.status(201).json({ goal });
  } catch (err) {
    return sendServiceError(res, err);
  }
});

router.patch('/goals/:id', validateObjectIdParam('id'), async (req, res) => {
  try {
    const goal = await updateGoal(req.userId, req.params.id, req.body);
    return res.json({ goal });
  } catch (err) {
    return sendServiceError(res, err);
  }
});

router.delete('/goals/:id', validateObjectIdParam('id'), async (req, res) => {
  try {
    await deleteGoal(req.userId, req.params.id);
    return res.json({ ok: true });
  } catch (err) {
    return sendServiceError(res, err, 500);
  }
});

// TASKS
router.post('/tasks', async (req, res) => {
  try {
    const task = await createTask(req.userId, req.body);
    return res.status(201).json({ task });
  } catch (err) {
    return sendServiceError(res, err);
  }
});

router.put('/tasks/reorder', async (req, res) => {
  try {
    const result = await reorderTasks(req.userId, req.body?.items);
    return res.json(result);
  } catch (err) {
    return sendServiceError(res, err);
  }
});

router.patch('/tasks/:id', validateObjectIdParam('id'), async (req, res) => {
  try {
    const task = await updateTask(req.userId, req.params.id, req.body);
    return res.json({ task });
  } catch (err) {
    return sendServiceError(res, err);
  }
});

router.delete('/tasks/:id', validateObjectIdParam('id'), async (req, res) => {
  try {
    await deleteTask(req.userId, req.params.id);
    return res.json({ ok: true });
  } catch (err) {
    return sendServiceError(res, err, 500);
  }
});

// SCHEDULE BLOCKS (Khung giờ tùy chỉnh theo từng ngày)
router.post('/schedule', async (req, res) => {
  try {
    const block = await createScheduleBlock(req.userId, req.body);
    return res.status(201).json({ block });
  } catch (err) {
    return sendServiceError(res, err);
  }
});

router.patch('/schedule/:id', validateObjectIdParam('id'), async (req, res) => {
  try {
    const block = await updateScheduleBlock(req.userId, req.params.id, req.body);
    return res.json({ block });
  } catch (err) {
    return sendServiceError(res, err);
  }
});

router.delete('/schedule/:id', validateObjectIdParam('id'), async (req, res) => {
  try {
    await deleteScheduleBlock(req.userId, req.params.id);
    return res.json({ ok: true });
  } catch (err) {
    return sendServiceError(res, err, 500);
  }
});

// NOTES
router.post('/notes', async (req, res) => {
  try {
    const note = await createNote(req.userId, req.body);
    return res.status(201).json({ note });
  } catch (err) {
    return sendServiceError(res, err);
  }
});

router.patch('/notes/:id', validateObjectIdParam('id'), async (req, res) => {
  try {
    const note = await updateNote(req.userId, req.params.id, req.body);
    return res.json({ note });
  } catch (err) {
    return sendServiceError(res, err);
  }
});

router.delete('/notes/:id', validateObjectIdParam('id'), async (req, res) => {
  try {
    await deleteNote(req.userId, req.params.id);
    return res.json({ ok: true });
  } catch (err) {
    return sendServiceError(res, err, 500);
  }
});

export default router;
