import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { randomInt } from 'node:crypto';
import { PasswordReset, User } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { sendEmail } from '../services/email.js';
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
  // Bước 9.5: tài khoản đã xoá thì báo rõ là không tồn tại
  if (!user) throw new HttpError(404, 'Tài khoản không tồn tại');
  if (!(await bcrypt.compare(body.password, user.passwordHash))) {
    throw new HttpError(401, 'Email hoặc mật khẩu không đúng');
  }
  res.json({ token: signToken(user._id), user: publicUser(user, { self: true }) });
});

const password = z.string().min(8, 'Mật khẩu cần ít nhất 8 ký tự').max(100);

/** POST /auth/change-password: đổi mật khẩu khi đang đăng nhập (bước 9.2) */
authRoutes.post('/change-password', requireAuth, async (req, res) => {
  const body = parseBody(z.object({ current: z.string().min(1, 'Hãy nhập mật khẩu hiện tại'), next: password }), req);
  const user = await User.findById(req.userId).select('+passwordHash');
  if (!user) throw new HttpError(401, 'Tài khoản không còn tồn tại');
  if (!(await bcrypt.compare(body.current, user.passwordHash))) throw new HttpError(400, 'Mật khẩu hiện tại không đúng');
  user.passwordHash = await bcrypt.hash(body.next, 10);
  await user.save();
  res.json({ ok: true });
});

const GENERIC_SENT = 'Nếu email này đã đăng ký, mã đặt lại mật khẩu đã được gửi tới hộp thư. Mã có hiệu lực 15 phút.';

/** POST /auth/forgot: gửi mã 6 số qua email */
authRoutes.post('/forgot', async (req, res) => {
  const body = parseBody(z.object({ email }), req);
  const user = await User.findOne({ email: body.email });
  if (user) {
    // Mỗi phút chỉ gửi một mã, tránh bị dùng để spam hộp thư
    const recent = await PasswordReset.findOne({ userId: user._id, createdAt: { $gt: new Date(Date.now() - 60_000) } });
    if (recent) throw new HttpError(429, 'Vừa gửi mã rồi, đợi 1 phút rồi thử lại nhé');
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await PasswordReset.deleteMany({ userId: user._id });
    await PasswordReset.create({ userId: user._id, codeHash: await bcrypt.hash(code, 10), expiresAt: new Date(Date.now() + 15 * 60_000) });
    await sendEmail(user.email, 'Mã đặt lại mật khẩu LaViLove', `Chào ${user.displayName},

Mã đặt lại mật khẩu của bạn là: ${code}
Mã có hiệu lực trong 15 phút.

Nếu bạn không yêu cầu, hãy bỏ qua email này.`).catch((e: Error) => {
      console.error('❌ Gửi email lỗi:', e.message);
      throw new HttpError(502, 'Không gửi được email, thử lại sau nhé');
    });
  }
  res.json({ ok: true, message: GENERIC_SENT });
});

/** POST /auth/reset: nhập mã + mật khẩu mới */
authRoutes.post('/reset', async (req, res) => {
  const body = parseBody(z.object({ email, code: z.string().trim().regex(/^\d{6}$/, 'Mã gồm 6 chữ số'), password }), req);
  const user = await User.findOne({ email: body.email }).select('+passwordHash');
  const reset = user ? await PasswordReset.findOne({ userId: user._id, expiresAt: { $gt: new Date() } }) : null;
  if (!user || !reset) throw new HttpError(400, 'Mã không đúng hoặc đã hết hạn');
  if (reset.attempts >= 5) {
    await reset.deleteOne();
    throw new HttpError(400, 'Nhập sai quá nhiều lần, hãy xin mã mới');
  }
  if (!(await bcrypt.compare(body.code, reset.codeHash))) {
    await PasswordReset.updateOne({ _id: reset._id }, { $inc: { attempts: 1 } });
    throw new HttpError(400, 'Mã không đúng hoặc đã hết hạn');
  }
  user.passwordHash = await bcrypt.hash(body.password, 10);
  await user.save();
  await reset.deleteOne();
  res.json({ token: signToken(user._id), user: publicUser(user, { self: true }) });
});
