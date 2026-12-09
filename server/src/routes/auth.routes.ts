import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/index.js';
import { signToken } from '../middleware/auth.js';
import { HttpError, parseBody } from '../utils/http.js';
import { publicUser } from '../utils/serialize.js';

export const authRoutes = Router();

const email = z.string().trim().toLowerCase().email('Email không hợp lệ');

const registerSchema = z.object({
  email,
  password: z.string().min(8, 'Mật khẩu cần ít nhất 8 ký tự').max(100),
  displayName: z.string().trim().min(1, 'Hãy nhập tên hiển thị').max(40, 'Tên tối đa 40 ký tự'),
});

/** Đăng ký: POST /auth/register */
authRoutes.post('/register', async (req, res) => {
  const body = parseBody(registerSchema, req);
  if (await User.exists({ email: body.email })) throw new HttpError(409, 'Email này đã được đăng ký');
  const user = await User.create({
    email: body.email,
    displayName: body.displayName,
    passwordHash: await bcrypt.hash(body.password, 10),
  });
  res.status(201).json({ token: signToken(user._id), user: publicUser(user, { self: true }) });
});

const loginSchema = z.object({ email, password: z.string().min(1, 'Hãy nhập mật khẩu') });

/** Đăng nhập: POST /auth/login */
authRoutes.post('/login', async (req, res) => {
  const body = parseBody(loginSchema, req);
  const user = await User.findOne({ email: body.email }).select('+passwordHash');
  // Cùng một lời nhắn cho cả hai trường hợp, để người lạ không dò được email nào đã đăng ký
  if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
    throw new HttpError(401, 'Email hoặc mật khẩu không đúng');
  }
  res.json({ token: signToken(user._id), user: publicUser(user, { self: true }) });
});
