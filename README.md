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

## Tách Frontend (Vercel) & Backend (Render)

Dự án đã được cấu hình sẵn để deploy tách biệt:
- **Frontend (Vercel):** Dùng Vite (`vercel.json` ở thư mục gốc).
  - Build Command: `npm run build`
  - Output Directory: `dist`
  - Environment Variable:
    - `VITE_API_URL=https://<ten-service-render>.onrender.com` (không cần `/api` ở cuối)
- **Backend (Render):** Nằm độc lập trong thư mục `server/` (`server/package.json` và `render.yaml`).
  - Root Directory: `server`
  - Build Command: `npm install`
  - Start Command: `npm start`
  - Health Check Path: `/api/health`
  - Environment Variables:
    - `MONGODB_URI`: Chuỗi kết nối MongoDB Atlas
    - `JWT_SECRET`: Chuỗi bí mật JWT
    - `CORS_ORIGIN`: Domain Vercel của bạn (ví dụ `https://focusflow.vercel.app`, hỗ trợ nhiều domain cách nhau bởi dấu `,` hoặc `https://*.vercel.app`)
    - `GOOGLE_CLIENT_ID`: *(tùy chọn)* Nếu bật Google Login, nhớ thêm domain Vercel vào **Authorized JavaScript origins** trên Google Cloud Console.

> **Lưu ý về Media thiết bị trên Vercel + Render:** Tính năng điều khiển media hệ thống Windows ([server/utils/systemMedia.js](server/utils/systemMedia.js)) chạy bằng Windows Runtime trên máy tính của bạn (nên backend Linux trên Render sẽ trả về `{ supported: false }`). Để dùng widget **Media thiết bị** ngay trên bản web Vercel, bạn chỉ cần chạy cầu nối cục bộ trên máy Windows:
> ```bash
> npm run media-bridge
> ```
> Bridge chạy nhẹ ở `http://localhost:5005` (không cần MongoDB hay `.env`), và giao diện web trên Vercel sẽ tự động kết nối (hoặc bấm **Kết nối Local Bridge** ngay trong widget Media).

## Kết nối AI Agent qua MCP (Model Context Protocol)

Backend FocusFlow tích hợp sẵn **MCP Server** giúp các AI Agent (Antigravity, Cursor, Claude Desktop, n8n...) tự động đọc và thao tác mục tiêu, công việc, lịch trình time-blocking và ghi chú của người dùng (đồng bộ realtime lên giao diện qua SSE):

1. **Streamable HTTP MCP (khuyên dùng cho bản deploy Render):**
   - Endpoint: `https://<ten-service-render>.onrender.com/mcp` (hoặc `http://localhost:5000/mcp` khi chạy local).
   - Đăng nhập FocusFlow → mở **Hồ sơ cá nhân** → **Kết nối AI Agent (MCP)** → bấm **Tạo MCP Token** và copy JSON config:
     ```json
     {
       "mcpServers": {
         "focusflow": {
           "url": "https://<ten-service-render>.onrender.com/mcp",
           "headers": {
             "Authorization": "Bearer <MCP_TOKEN>"
           }
         }
       }
     }
     ```
2. **Stdio MCP (chạy trực tiếp trên máy local):**
   - Chạy `npm run mcp` với biến môi trường `MCP_TOKEN` (hoặc `MCP_USER_EMAIL` / `MCP_USER_ID`) và `MONGODB_URI`.

**Các MCP tools hỗ trợ:** `get_workspace`, `list_goals`, `create_goal`, `update_goal`, `delete_goal`, `list_tasks`, `create_task`, `update_task`, `delete_task`, `list_schedule`, `create_schedule_block`, `update_schedule_block`, `delete_schedule_block`, `list_notes`, `create_note`, `update_note`, `delete_note`, cùng resource `focusflow://workspace/today` và prompt `plan_my_day`.
