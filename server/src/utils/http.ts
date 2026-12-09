import type { ErrorRequestHandler, Request } from 'express';
import { z, type ZodType } from 'zod';

/** Lỗi có mã HTTP và lời nhắn tiếng Việt để app hiện cho người dùng */
export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

/** Kiểm tra dữ liệu gửi lên; sai thì báo lỗi 400 kèm lý do */
export function parseBody<T extends ZodType>(schema: T, req: Request): z.infer<T> {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    const first = result.error.issues[0];
    throw new HttpError(400, first?.message ?? 'Dữ liệu không hợp lệ');
  }
  return result.data;
}

/** Bắt mọi lỗi và trả về dạng { error: "..." } */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  // Lỗi từ AI (hết lượt, quá tải...) đã có lời nhắn tiếng Việt
  if (err?.name === 'AiError' || (err instanceof Error && err.constructor?.name === 'AiError')) {
    res.status((err as { status?: number }).status ?? 502).json({ error: err.message });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Dữ liệu gửi lên không đúng định dạng JSON' });
    return;
  }
  if (err?.code === 11000) {
    res.status(409).json({ error: 'Dữ liệu này đã tồn tại' });
    return;
  }
  console.error('💥 Lỗi máy chủ:', err);
  res.status(500).json({ error: 'Máy chủ gặp lỗi, thử lại sau nhé' });
};
