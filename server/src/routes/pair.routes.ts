/**
 * Ghép đôi bằng mã 6 ký tự (bước 1.4 của plan.md)
 */
import { randomInt } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { Couple, PairCode, User } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError, parseBody } from '../utils/http.js';
import { sendPushToUser } from '../services/push.js';

export const pairRoutes = Router();
pairRoutes.use(requireAuth);

// Bỏ các ký tự dễ nhầm: 0/O, 1/I/L
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_TTL_MS = 24 * 60 * 60 * 1000;

function makeCode() {
  return Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
}

async function requireSingle(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw new HttpError(401, 'Tài khoản không còn tồn tại');
  if (user.coupleId) {
    const couple = await Couple.findById(user.coupleId).select('status');
    if (couple?.status === 'active') throw new HttpError(409, 'Bạn đã ghép đôi rồi');
  }
  return user;
}

/** POST /pair/code: tạo mã mới (mã cũ chưa dùng của mình bị huỷ) */
pairRoutes.post('/code', async (req, res) => {
  const user = await requireSingle(req.userId!);
  await PairCode.deleteMany({ createdBy: user._id, usedAt: null });

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const pair = await PairCode.create({
        code: makeCode(),
        createdBy: user._id,
        expiresAt: new Date(Date.now() + CODE_TTL_MS),
      });
      res.status(201).json({ code: pair.code, expiresAt: pair.expiresAt });
      return;
    } catch (err) {
      if ((err as { code?: number }).code !== 11000) throw err; // trùng mã thì thử lại
    }
  }
  throw new HttpError(500, 'Không tạo được mã, thử lại nhé');
});

const joinSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{6}$/, 'Mã gồm đúng 6 ký tự chữ và số'),
});

/** POST /pair/join: nhập mã của người ấy để ghép đôi */
pairRoutes.post('/join', async (req, res) => {
  const { code } = parseBody(joinSchema, req);
  const me = await requireSingle(req.userId!);

  const pair = await PairCode.findOne({ code, usedAt: null, expiresAt: { $gt: new Date() } });
  if (!pair) throw new HttpError(404, 'Mã không đúng hoặc đã hết hạn');
  if (String(pair.createdBy) === String(me._id)) throw new HttpError(400, 'Đây là mã của chính bạn, hãy gửi cho người ấy nhập nhé');

  const partner = await requireSingle(String(pair.createdBy)).catch(() => {
    throw new HttpError(409, 'Người tạo mã này đã ghép đôi với người khác');
  });

  // Đánh dấu mã đã dùng; nếu ai đó vừa dùng trước thì dừng
  const claimed = await PairCode.findOneAndUpdate({ _id: pair._id, usedAt: null }, { usedAt: new Date() });
  if (!claimed) throw new HttpError(409, 'Mã này vừa được dùng');

  const members = [me._id, partner._id];
  // Hai người từng ghép đôi và ngắt kết nối chưa quá 30 ngày → khôi phục không gian cũ
  let couple = await Couple.findOne({
    members: { $all: members, $size: 2 },
    status: 'disconnected',
    deleteAfter: { $gt: new Date() },
  });
  const restored = Boolean(couple);
  if (couple) {
    couple.status = 'active';
    couple.disconnectedAt = undefined;
    couple.deleteAfter = undefined;
    await couple.save();
  } else {
    couple = await Couple.create({ members });
  }

  await User.updateMany({ _id: { $in: members } }, { $set: { coupleId: couple._id } });
  await PairCode.deleteMany({ createdBy: { $in: members }, usedAt: null });

  sendPushToUser(String(partner._id), 'messages', 'Ghép đôi thành công 💕', `${me.displayName} đã kết nối với bạn!`).catch(
    () => undefined,
  );

  res.status(201).json({ coupleId: String(couple._id), restored });
});
