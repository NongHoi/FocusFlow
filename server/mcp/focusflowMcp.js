import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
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
  listGoals,
  listNotes,
  listScheduleBlocks,
  listTasks,
  updateGoal,
  updateNote,
  updateScheduleBlock,
  updateTask,
} from '../services/workspaceService.js';

const PRIORITY_ENUM = z.enum(['Cao', 'Trung bình', 'Thấp']);
const PROJECT_ENUM = z.enum(['personal', 'work', 'learning']);
const DATE_SCHEMA = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Định dạng ngày YYYY-MM-DD');
const TIME_SCHEMA = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Định dạng giờ HH:MM (ví dụ 08:30)');

function jsonResult(data) {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

async function runTool(fn) {
  try {
    const data = await fn();
    return jsonResult(data);
  } catch (err) {
    return {
      content: [
        {
          type: 'text',
          text: err?.message || 'Lỗi xử lý yêu cầu FocusFlow MCP.',
        },
      ],
      isError: true,
    };
  }
}

export function createFocusFlowMcpServer(userId) {
  const server = new McpServer({
    name: 'focusflow-mcp',
    version: '1.0.0',
  });

  server.registerResource(
    'workspace-today',
    'focusflow://workspace/today',
    {
      title: 'FocusFlow Today Workspace',
      description: 'Tổng quan mục tiêu, công việc, lịch trình hôm nay và ghi chú của người dùng.',
      mimeType: 'application/json',
    },
    async () => {
      const snapshot = await getWorkspaceSnapshot(userId);
      return {
        contents: [
          {
            uri: 'focusflow://workspace/today',
            mimeType: 'application/json',
            text: JSON.stringify(snapshot, null, 2),
          },
        ],
      };
    }
  );

  server.registerPrompt(
    'plan_my_day',
    {
      title: 'Lập kế hoạch ngày trong FocusFlow',
      description: 'Đọc dữ liệu hiện tại của người dùng để sắp xếp mục tiêu, task và time-block.',
      argsSchema: {
        date: DATE_SCHEMA.optional().describe('Ngày cần lập kế hoạch (mặc định hôm nay)'),
        focusArea: z.string().optional().describe('Trọng tâm chính người dùng muốn ưu tiên'),
      },
    },
    ({ date, focusArea }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Hãy đọc dữ liệu FocusFlow bằng tool get_workspace${date ? ` với date="${date}"` : ''}.`,
              focusArea ? `Ưu tiên chính: ${focusArea}.` : '',
              'Sau đó đề xuất và tạo/cập nhật các mục tiêu, công việc hoặc lịch trình phù hợp nếu người dùng yêu cầu.',
            ]
              .filter(Boolean)
              .join(' '),
          },
        },
      ],
    })
  );

  // 1. Workspace overview
  server.registerTool(
    'get_workspace',
    {
      title: 'Xem tổng quan Workspace',
      description:
        'Lấy toàn bộ dữ liệu FocusFlow gồm mục tiêu theo ngày, danh sách công việc, lịch trình time-blocking và ghi chú.',
      inputSchema: {
        date: DATE_SCHEMA.optional().describe('Ngày YYYY-MM-DD (mặc định hôm nay)'),
      },
      annotations: { readOnlyHint: true },
    },
    ({ date }) => runTool(() => getWorkspaceSnapshot(userId, date))
  );

  // 2. Goals
  server.registerTool(
    'list_goals',
    {
      title: 'Liệt kê mục tiêu theo ngày',
      description: 'Lấy danh sách mục tiêu trọng tâm của một ngày (mặc định hôm nay).',
      inputSchema: {
        date: DATE_SCHEMA.optional().describe('Ngày YYYY-MM-DD (mặc định hôm nay)'),
      },
      annotations: { readOnlyHint: true },
    },
    ({ date }) => runTool(() => listGoals(userId, date))
  );

  server.registerTool(
    'create_goal',
    {
      title: 'Tạo mục tiêu ngày',
      description: 'Thêm một mục tiêu trọng tâm mới vào FocusFlow.',
      inputSchema: {
        title: z.string().min(1).describe('Nội dung mục tiêu'),
        date: DATE_SCHEMA.optional().describe('Ngày YYYY-MM-DD (mặc định hôm nay)'),
        priority: PRIORITY_ENUM.optional().describe('Mức ưu tiên: Cao | Trung bình | Thấp'),
        projectId: PROJECT_ENUM.optional().describe('Nhóm: personal | work | learning'),
        timeHint: z.string().optional().describe('Gợi ý thời gian, ví dụ: Sáng nay, Hôm nay'),
        label: z.string().optional().describe('Nhãn hiển thị, ví dụ: Mục tiêu #1'),
        done: z.boolean().optional().describe('Trạng thái hoàn thành'),
      },
    },
    (args) => runTool(() => createGoal(userId, args))
  );

  server.registerTool(
    'update_goal',
    {
      title: 'Cập nhật mục tiêu',
      description: 'Cập nhật nội dung, trạng thái hoàn thành, ưu tiên hoặc ngày của mục tiêu.',
      inputSchema: {
        goalId: z.string().min(1).describe('ID mục tiêu'),
        title: z.string().min(1).optional(),
        date: DATE_SCHEMA.optional(),
        priority: PRIORITY_ENUM.optional(),
        projectId: PROJECT_ENUM.optional(),
        timeHint: z.string().optional(),
        label: z.string().optional(),
        done: z.boolean().optional(),
      },
    },
    ({ goalId, ...patch }) => runTool(() => updateGoal(userId, goalId, patch))
  );

  server.registerTool(
    'delete_goal',
    {
      title: 'Xóa mục tiêu',
      description: 'Xóa một mục tiêu khỏi FocusFlow theo ID.',
      inputSchema: {
        goalId: z.string().min(1).describe('ID mục tiêu cần xóa'),
      },
      annotations: { destructiveHint: true },
    },
    ({ goalId }) => runTool(() => deleteGoal(userId, goalId))
  );

  // 3. Tasks
  server.registerTool(
    'list_tasks',
    {
      title: 'Liệt kê công việc',
      description: 'Tìm kiếm và lọc danh sách công việc (tasks) của người dùng.',
      inputSchema: {
        date: DATE_SCHEMA.optional().describe('Lọc theo ngày YYYY-MM-DD'),
        done: z.boolean().optional().describe('Lọc theo trạng thái hoàn thành'),
        projectId: PROJECT_ENUM.optional().describe('Lọc theo nhóm: personal | work | learning'),
        search: z.string().optional().describe('Từ khóa tìm trong tiêu đề hoặc tag'),
      },
      annotations: { readOnlyHint: true },
    },
    (filters) => runTool(() => listTasks(userId, filters))
  );

  server.registerTool(
    'create_task',
    {
      title: 'Tạo công việc mới',
      description: 'Thêm một công việc (task) mới vào danh sách.',
      inputSchema: {
        title: z.string().min(1).describe('Tên công việc'),
        date: DATE_SCHEMA.optional().describe('Ngày thực hiện YYYY-MM-DD (mặc định hôm nay)'),
        priority: PRIORITY_ENUM.optional().describe('Mức ưu tiên: Cao | Trung bình | Thấp'),
        projectId: PROJECT_ENUM.optional().describe('Nhóm: personal | work | learning'),
        tag: z.string().optional().describe('Thẻ tag ngắn, ví dụ: Frontend, Học tập'),
        duration: z.string().optional().describe('Thời lượng ước tính, ví dụ: 30p, 1h'),
        done: z.boolean().optional().describe('Đã hoàn thành hay chưa'),
      },
    },
    (args) => runTool(() => createTask(userId, args))
  );

  server.registerTool(
    'update_task',
    {
      title: 'Cập nhật công việc',
      description: 'Sửa thông tin hoặc đánh dấu hoàn thành / chưa hoàn thành cho một công việc.',
      inputSchema: {
        taskId: z.string().min(1).describe('ID công việc'),
        title: z.string().min(1).optional(),
        date: DATE_SCHEMA.optional(),
        priority: PRIORITY_ENUM.optional(),
        projectId: PROJECT_ENUM.optional(),
        tag: z.string().optional(),
        duration: z.string().optional(),
        done: z.boolean().optional(),
      },
    },
    ({ taskId, ...patch }) => runTool(() => updateTask(userId, taskId, patch))
  );

  server.registerTool(
    'delete_task',
    {
      title: 'Xóa công việc',
      description: 'Xóa một công việc khỏi FocusFlow theo ID.',
      inputSchema: {
        taskId: z.string().min(1).describe('ID công việc cần xóa'),
      },
      annotations: { destructiveHint: true },
    },
    ({ taskId }) => runTool(() => deleteTask(userId, taskId))
  );

  // 4. Schedule (Time-blocking)
  server.registerTool(
    'list_schedule',
    {
      title: 'Xem lịch trình time-blocking',
      description: 'Lấy danh sách các khối lịch trình theo ngày hoặc toàn bộ lịch.',
      inputSchema: {
        date: DATE_SCHEMA.optional().describe('Ngày YYYY-MM-DD (mặc định hôm nay)'),
        all: z.boolean().optional().describe('Đặt true để lấy toàn bộ lịch trình mọi ngày'),
      },
      annotations: { readOnlyHint: true },
    },
    ({ date, all }) => runTool(() => listScheduleBlocks(userId, { date, all }))
  );

  server.registerTool(
    'create_schedule_block',
    {
      title: 'Tạo khối lịch trình',
      description: 'Thêm một khung giờ time-blocking vào lịch của ngày.',
      inputSchema: {
        hour: TIME_SCHEMA.describe('Giờ bắt đầu theo định dạng HH:MM (ví dụ 09:00, 14:30)'),
        title: z.string().min(1).describe('Nội dung khung giờ'),
        date: DATE_SCHEMA.optional().describe('Ngày YYYY-MM-DD (mặc định hôm nay)'),
        duration: z.string().optional().describe('Thời lượng, ví dụ: 60p, 90p, 2h'),
        projectId: PROJECT_ENUM.optional().describe('Nhóm: personal | work | learning'),
        taskId: z.string().nullable().optional().describe('ID task liên kết (nếu có)'),
      },
    },
    (args) => runTool(() => createScheduleBlock(userId, args))
  );

  server.registerTool(
    'update_schedule_block',
    {
      title: 'Cập nhật khối lịch trình',
      description: 'Đổi giờ, ngày, tiêu đề hoặc thời lượng của một khối lịch trình.',
      inputSchema: {
        blockId: z.string().min(1).describe('ID khối lịch trình'),
        date: DATE_SCHEMA.optional(),
        hour: TIME_SCHEMA.optional(),
        title: z.string().min(1).optional(),
        duration: z.string().optional(),
        projectId: PROJECT_ENUM.optional(),
        taskId: z.string().nullable().optional(),
      },
    },
    ({ blockId, ...patch }) => runTool(() => updateScheduleBlock(userId, blockId, patch))
  );

  server.registerTool(
    'delete_schedule_block',
    {
      title: 'Xóa khối lịch trình',
      description: 'Xóa một khối lịch trình theo ID.',
      inputSchema: {
        blockId: z.string().min(1).describe('ID khối lịch trình cần xóa'),
      },
      annotations: { destructiveHint: true },
    },
    ({ blockId }) => runTool(() => deleteScheduleBlock(userId, blockId))
  );

  // 5. Notes
  server.registerTool(
    'list_notes',
    {
      title: 'Liệt kê ghi chú',
      description: 'Tìm kiếm và đọc danh sách ghi chú của người dùng.',
      inputSchema: {
        search: z.string().optional().describe('Từ khóa tìm trong tiêu đề, nội dung hoặc tag'),
        pinnedOnly: z.boolean().optional().describe('Chỉ lấy ghi chú đã ghim'),
      },
      annotations: { readOnlyHint: true },
    },
    (filters) => runTool(() => listNotes(userId, filters))
  );

  server.registerTool(
    'create_note',
    {
      title: 'Tạo ghi chú mới',
      description: 'Tạo một ghi chú mới (hỗ trợ gắn tag và liên kết với task ID).',
      inputSchema: {
        title: z.string().optional().describe('Tiêu đề ghi chú'),
        content: z.string().optional().describe('Nội dung ghi chú'),
        pinned: z.boolean().optional().describe('Ghim ghi chú lên đầu'),
        tags: z.array(z.string()).optional().describe('Danh sách tag, ví dụ: ["#meeting"]'),
        linkedTaskIds: z.array(z.string()).optional().describe('Danh sách ID công việc liên kết'),
      },
    },
    (args) => runTool(() => createNote(userId, args))
  );

  server.registerTool(
    'update_note',
    {
      title: 'Cập nhật ghi chú',
      description: 'Chỉnh sửa tiêu đề, nội dung, trạng thái ghim, tag hoặc task liên kết của ghi chú.',
      inputSchema: {
        noteId: z.string().min(1).describe('ID ghi chú'),
        title: z.string().optional(),
        content: z.string().optional(),
        pinned: z.boolean().optional(),
        tags: z.array(z.string()).optional(),
        linkedTaskIds: z.array(z.string()).optional(),
      },
    },
    ({ noteId, ...patch }) => runTool(() => updateNote(userId, noteId, patch))
  );

  server.registerTool(
    'delete_note',
    {
      title: 'Xóa ghi chú',
      description: 'Xóa một ghi chú theo ID.',
      inputSchema: {
        noteId: z.string().min(1).describe('ID ghi chú cần xóa'),
      },
      annotations: { destructiveHint: true },
    },
    ({ noteId }) => runTool(() => deleteNote(userId, noteId))
  );

  return server;
}

