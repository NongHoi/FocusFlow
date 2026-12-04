/**
 * Cho phép trình duyệt (Chrome/Edge) từ trang HTTPS công khai (như Vercel)
 * gọi tới bridge chạy trên localhost/127.0.0.1 qua Private Network Access (PNA).
 */
export function allowPrivateNetworkAccess(req, res, next) {
  if (req.headers['access-control-request-private-network']) {
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
  }
  next();
}

