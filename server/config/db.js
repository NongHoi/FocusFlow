import mongoose from 'mongoose';

/**
 * Kết nối tới MongoDB Atlas sử dụng MONGODB_URI trong .env.
 * Không thoát tiến trình nếu chưa cấu hình URI để /api/health vẫn trả trạng thái rõ ràng.
 */
export async function connectDB() {
  const uri = (process.env.MONGODB_URI || '').trim();
  if (!uri) {
    console.warn('[MongoDB Atlas] Chưa cấu hình MONGODB_URI trong .env — backend chạy ở chế độ chờ cấu hình.');
    return false;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
    });
    // Gỡ bỏ unique index cũ trên scheduleblocks (userId_1_date_1_hour_1) nếu tồn tại để hỗ trợ nhiều khung giờ tùy ý
    try {
      await mongoose.connection.db.collection('scheduleblocks').dropIndex('userId_1_date_1_hour_1');
    } catch {
      // Index chưa tồn tại hoặc đã được gỡ trước đó
    }
    console.log(`[MongoDB Atlas] Đã kết nối thành công tới database: ${mongoose.connection.name}`);
    return true;
  } catch (err) {
    console.error('[MongoDB Atlas] Lỗi kết nối:', err.message);
    return false;
  }
}

export function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

