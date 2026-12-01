// Hub Server-Sent Events (SSE) giúp đồng bộ realtime theo từng user
const clientsByUser = new Map();

export function addSseClient(userId, res) {
  const key = String(userId);
  if (!clientsByUser.has(key)) {
    clientsByUser.set(key, new Set());
  }
  clientsByUser.get(key).add(res);

  return () => {
    const set = clientsByUser.get(key);
    if (!set) return;
    set.delete(res);
    if (set.size === 0) {
      clientsByUser.delete(key);
    }
  };
}

export function broadcastToUser(userId, payload) {
  const set = clientsByUser.get(String(userId));
  if (!set || set.size === 0) return;
  const data = `event: sync\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of set) {
    try {
      res.write(data);
    } catch {
      // Ignore closed streams
    }
  }
}

