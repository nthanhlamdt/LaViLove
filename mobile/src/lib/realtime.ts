/** Kết nối thời gian thực (Socket.IO): nhận "ôm / hôn" ngay khi người ấy gửi */
import { io, type Socket } from 'socket.io-client';
import { API_URL } from './api';

let socket: Socket | null = null;

export function connectRealtime(token: string) {
  disconnectRealtime();
  socket = io(API_URL, { auth: { token }, transports: ['websocket'], reconnectionDelayMax: 10_000 });
  return socket;
}

export function disconnectRealtime() {
  socket?.disconnect();
  socket = null;
}

export type HugEvent = { id: string; kind: 'hug' | 'kiss'; from: string; at: string };
