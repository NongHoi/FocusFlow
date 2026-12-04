# FocusFlow

Ứng dụng quản lý công việc, mục tiêu hằng ngày, lịch trình time-blocking, ghi chú liên kết task và điều khiển media hệ thống theo thời gian thực.

## Cài đặt & Chạy

```bash
npm install
```

### Khôi phục file `.env` đã mã hóa
File `.env` gốc được bảo vệ không đưa lên Git. Bản mã hóa (`.env.enc`, dùng `AES-256-GCM` + `scrypt`) được lưu trong repo:

```bash
npm run env:decrypt -- "<PASS_PHRASE>"
```

Hoặc tạo từ mẫu `.env.example`:

```bash
cp .env.example .env
```

Nếu cập nhật `.env` và muốn mã hóa lại trước khi commit:

```bash
npm run env:encrypt -- "<PASS_PHRASE>"
```

### Chạy dự án

Chạy đồng thời cả Backend API/SSE (`http://localhost:5000`) và Frontend Vite (`http://localhost:5173`) chỉ với 1 lệnh:

```bash
npm run dev
```

*(Nếu cần chạy riêng từng phần: `npm run server` cho Backend và `npm run dev:web` cho Frontend Vite.)*
