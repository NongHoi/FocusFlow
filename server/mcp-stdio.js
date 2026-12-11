import path from 'node:path';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { connectDB, isDbConnected } from './config/db.js';
import { verifyAuthToken } from './middleware/auth.js';
import { User } from './models/User.js';
import { createFocusFlowMcpServer } from './mcp/focusflowMcp.js';

dotenv.config({ quiet: true });
dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env'), quiet: true });

async function resolveStdioUserId() {
  const token = String(process.env.MCP_TOKEN || process.env.FOCUSFLOW_TOKEN || '').trim();
  if (token) {
    const payload = verifyAuthToken(token);
    const user = await User.findById(payload.userId).select('_id mcpTokenVersion');
    if (!user) throw new Error('Không tìm thấy user từ MCP_TOKEN.');
    if (
      payload.scope === 'mcp' &&
      Number(payload.tokenVersion) !== (Number(user.mcpTokenVersion) || 1)
    ) {
      throw new Error('MCP_TOKEN đã bị thu hồi.');
    }
    return String(user._id);
  }

  const userIdEnv = String(process.env.MCP_USER_ID || '').trim();
  if (userIdEnv && mongoose.isValidObjectId(userIdEnv)) {
    const user = await User.findById(userIdEnv).select('_id');
    if (!user) throw new Error(`Không tìm thấy user với MCP_USER_ID=${userIdEnv}`);
    return String(user._id);
  }

  const emailEnv = String(process.env.MCP_USER_EMAIL || '').trim().toLowerCase();
  if (emailEnv) {
    const user = await User.findOne({ email: emailEnv }).select('_id');
    if (!user) throw new Error(`Không tìm thấy user với MCP_USER_EMAIL=${emailEnv}`);
    return String(user._id);
  }

  throw new Error('Thiếu MCP_TOKEN, MCP_USER_ID hoặc MCP_USER_EMAIL để chạy FocusFlow MCP stdio.');
}

async function main() {
  const connected = await connectDB();
  if (!connected || !isDbConnected()) {
    throw new Error('Không thể kết nối MongoDB Atlas cho FocusFlow MCP stdio.');
  }
  const userId = await resolveStdioUserId();
  const server = createFocusFlowMcpServer(userId);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`[FocusFlow MCP stdio] Đã sẵn sàng cho userId=${userId}`);
}

main().catch((err) => {
  console.error('[FocusFlow MCP stdio] Lỗi khởi động:', err.message || err);
  process.exit(1);
});

