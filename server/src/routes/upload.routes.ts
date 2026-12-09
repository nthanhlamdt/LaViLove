import { Router } from 'express';
import { z } from 'zod';
import { User } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError, parseBody } from '../utils/http.js';
import { createUploadSignature } from '../services/cloudinary.js';
import { configured } from '../config/env.js';

export const uploadRoutes = Router();
uploadRoutes.use(requireAuth);

const schema = z.object({
  kind: z.enum(['image', 'video']).default('image'),
  purpose: z.enum(['avatar', 'couple']),
});

/**
 * POST /uploads/signature: xin chữ ký để app tự tải ảnh lên Cloudinary.
 * Ảnh đại diện → thư mục riêng của người dùng; ảnh cặp đôi → thư mục của cặp.
 */
uploadRoutes.post('/signature', async (req, res) => {
  if (!configured.cloudinary) throw new HttpError(503, 'Máy chủ chưa cấu hình nơi lưu ảnh');
  const { kind, purpose } = parseBody(schema, req);

  if (purpose === 'avatar') {
    res.json(createUploadSignature(`users/${req.userId}`, kind));
    return;
  }
  const user = await User.findById(req.userId).select('coupleId');
  if (!user?.coupleId) throw new HttpError(403, 'Bạn chưa ghép đôi');
  res.json(createUploadSignature(`couples/${user.coupleId}`, kind));
});
