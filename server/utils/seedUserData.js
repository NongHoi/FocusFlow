import { Goal } from '../models/Goal.js';
import { Task } from '../models/Task.js';
import { Note } from '../models/Note.js';

export function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Khởi tạo dữ liệu mẫu ban đầu cho tài khoản mới trong MongoDB Atlas.
 * Lịch trình không cố định sẵn để người dùng tự thêm giờ bất kỳ theo từng ngày.
 */
export async function seedUserData(userId) {
  const today = getTodayKey();

  await Goal.insertMany([
    {
      userId,
      date: today,
      label: 'Mục tiêu #1',
      priority: 'Cao',
      title: 'Hoàn thiện 3 đầu việc quan trọng nhất trong ngày',
      projectId: 'work',
      timeHint: 'Hôm nay',
      done: false,
      order: 0,
    },
    {
      userId,
      date: today,
      label: 'Mục tiêu #2',
      priority: 'Trung bình',
      title: 'Dành 30 phút học tập hoặc đọc tài liệu chuyên sâu',
      projectId: 'learning',
      timeHint: 'Hôm nay',
      done: false,
      order: 1,
    },
  ]);

  const createdTasks = await Task.insertMany([
    {
      userId,
      date: today,
      title: 'Tối ưu hóa hiệu ứng khúc xạ viền Specular trên Safari & Chrome',
      priority: 'Cao',
      projectId: 'work',
      tag: 'UI/UX',
      duration: '45p',
      done: false,
    },
    {
      userId,
      date: today,
      title: 'Viết đặc tả API đồng bộ lịch Google Calendar theo thời gian thực',
      priority: 'Cao',
      projectId: 'work',
      tag: 'Backend',
      duration: '60p',
      done: false,
    },
    {
      userId,
      date: today,
      title: 'Luyện nghe Podcast tiếng Anh chủ đề Spatial Computing',
      priority: 'Trung bình',
      projectId: 'learning',
      tag: 'English',
      duration: '30p',
      done: false,
    },
    {
      userId,
      date: today,
      title: 'Đặt lịch khám sức khỏe định kỳ & bổ sung vitamin D3',
      priority: 'Thấp',
      projectId: 'personal',
      tag: 'Sức khỏe',
      duration: '15p',
      done: false,
    },
    {
      userId,
      date: today,
      title: 'Tổng hợp tài liệu hệ thống màu động macOS Sonoma / visionOS',
      priority: 'Thấp',
      projectId: 'learning',
      tag: 'Research',
      duration: '40p',
      done: false,
    },
  ]);

  const t1Id = String(createdTasks[0]._id);
  const t2Id = String(createdTasks[1]._id);
  const t4Id = String(createdTasks[3]._id);
  const t5Id = String(createdTasks[4]._id);

  await Note.insertMany([
    {
      userId,
      title: 'Ngôn ngữ thiết kế Liquid Glass',
      pinned: true,
      tags: ['#liquid-glass', '#visionos', '#focusflow'],
      linkedTaskIds: [t1Id, t5Id],
      content: `1. Chất liệu Kính Lỏng (Liquid Glass)\n• Sử dụng nền bán trong suốt kết hợp backdrop-blur-2xl và backdrop-saturate-150 để ánh sáng aurora phía sau xuyên qua tự nhiên.\n• Viền khúc xạ ánh sáng (Specular Rim) 1px màu trắng mờ kết hợp inset highlight 1px ở cạnh trên tạo chiều sâu vật lý.\n\n2. Tương tác lỏng (Fluid Micro-interactions)\n• Mọi thẻ đều nâng nhẹ (-translate-y-0.5) và tăng độ sáng bề mặt khi người dùng lướt chuột qua.`,
    },
    {
      userId,
      title: 'Tóm tắt Designing Data-Intensive Apps',
      pinned: false,
      tags: ['#hoctap', '#system-design'],
      linkedTaskIds: [t2Id],
      content: `Chương 4: Encoding and Evolution\n• Backward compatibility: code mới đọc được dữ liệu do code cũ ghi ra.\n• Forward compatibility: code cũ vẫn đọc được dữ liệu do code mới ghi ra.\n• Protocol Buffers & Avro dùng tag/schema thay vì tên field.`,
    },
    {
      userId,
      title: 'Nhịp sống & Cân bằng năng lượng',
      pinned: false,
      tags: ['#canhan', '#wellness'],
      linkedTaskIds: [t4Id],
      content: `• Chạy bộ 5km công viên sáng thứ 7.\n• Thực hành quy tắc 20-20-20 để bảo vệ mắt khi làm việc sâu.`,
    },
  ]);
}
