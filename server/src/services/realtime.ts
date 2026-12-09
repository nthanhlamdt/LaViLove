/**
 * Kết nối thời gian thực (Socket.IO) cho ôm/hôn ảo (bước 7.3):
 * người kia đang mở app thì thấy hiệu ứng ngay, không thì nhận thông báo đẩy.
 */
import type { Server as HttpServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { env } from '../config/env.js';

let io: Server | null = null;

export function attachRealtime(server: HttpServer) {
  io = new Server(server, { cors: { origin: '*' } });
  io.use((socket, next) => {
    try {
      const token = String(socket.handshake.auth?.token ?? '');
      const payload = jwt.verify(token, env.JWT_SECRET) as { sub: string };
      socket.data.userId = payload.sub;
      next();
    } catch {
      next(new Error('Phiên đăng nhập không hợp lệ'));
    }
  });
  io.on('connection', (socket) => {
    void socket.join(`user:${socket.data.userId as string}`);
  });
  return io;
}

/** Người này có đang mở app (đang kết nối) không */
export async function isOnline(userId: string) {
  if (!io) return false;
  return (await io.in(`user:${userId}`).fetchSockets()).length > 0;
}

export function emitToUser(userId: string, event: string, payload: unknown) {
  io?.to(`user:${userId}`).emit(event, payload);
}
