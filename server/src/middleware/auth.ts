/**
 * Kiểm tra "vé vào cửa" (JWT) và quyền vào không gian chung.
 * Máy chủ kiểm tra MỌI yêu cầu, không tin vào việc app đã ẩn nút.
 */
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { Types } from 'mongoose';
import { env } from '../config/env.js';
import { Couple, User } from '../models/index.js';
import { HttpError } from '../utils/http.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
      coupleId?: string;
      partnerId?: string;
    }
  }
}

export function signToken(userId: string | Types.ObjectId) {
  return jwt.sign({ sub: String(userId) }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

/** Bắt buộc đã đăng nhập */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw new HttpError(401, 'Bạn cần đăng nhập');
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as { sub: string };
    req.userId = payload.sub;
    next();
  } catch {
    throw new HttpError(401, 'Phiên đăng nhập đã hết hạn, hãy đăng nhập lại');
  }
}

/** Bắt buộc đã ghép đôi và cặp đôi đang hoạt động */
export async function requireCouple(req: Request, _res: Response, next: NextFunction) {
  const user = await User.findById(req.userId).select('coupleId');
  if (!user) throw new HttpError(401, 'Tài khoản không còn tồn tại');
  if (!user.coupleId) throw new HttpError(403, 'Bạn chưa ghép đôi');
  const couple = await Couple.findById(user.coupleId).select('members status');
  if (!couple || couple.status !== 'active') throw new HttpError(403, 'Không gian chung đang bị khoá');
  req.coupleId = String(couple._id);
  req.partnerId = String(couple.members.find((m) => String(m) !== req.userId));
  next();
}
