/**
 * Vườn tình yêu (giai đoạn 7): tưới cây mỗi ngày, hộp quà mỗi ngày, trang trí, ôm/hôn ảo.
 */
import { randomInt } from 'node:crypto';
import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { CoupleItem, Garden, Message, User } from '../models/index.js';
import { requireAuth, requireCouple } from '../middleware/auth.js';
import { HttpError, parseBody } from '../utils/http.js';
import { todayKey } from '../utils/day.js';
import { logActivity, notify } from '../services/activity.js';
import { awardPoints } from '../services/points.js';
import { trackQuest } from '../services/quests.js';
import { emitToUser, isOnline } from '../services/realtime.js';
import { gardenItems, RARITY_WEIGHT, TREE_STAGES } from '../seed/garden.js';

export const gardenRoutes = Router();
gardenRoutes.use(requireAuth, requireCouple);

const WATER_GROWTH = 10;
const BOTH_WATERED_BONUS = 5;
const MAX_PLACED = 40;
const itemByKey = new Map(gardenItems.map((i) => [i.key, i]));

type GardenDoc = InstanceType<typeof Garden>;

async function getGarden(coupleId: string) {
  return (await Garden.findOneAndUpdate({ coupleId }, { $setOnInsert: { coupleId } }, { upsert: true, returnDocument: 'after' }).catch(async (e: { code?: number }) => {
    if (e.code === 11000) return Garden.findOne({ coupleId });
    throw e;
  }))!;
}

function stageFor(growth: number) {
  return [...TREE_STAGES].reverse().find((s) => growth >= s.growthNeeded)!;
}

function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

async function view(g: GardenDoc, userId: string, partnerId: string) {
  const today = todayKey();
  const items = await CoupleItem.find({ coupleId: g.coupleId, quantity: { $gt: 0 } });
  const placedCount = new Map<string, number>();
  for (const p of g.placedItems) placedCount.set(p.itemKey, (placedCount.get(p.itemKey) ?? 0) + 1);
  const stage = stageFor(g.growth);
  const next = TREE_STAGES.find((s) => s.stage === stage.stage + 1) ?? null;
  const lastDay = g.lastWatered.map((w) => w.day).sort().at(-1) ?? null;
  const daysDry = lastDay ? daysBetween(lastDay, today) : null;
  const watered = (id: string) => g.lastWatered.some((w) => String(w.userId) === id && w.day === today);
  return {
    tree: { ...stage, growth: g.growth, next: next ? { name: next.name, emoji: next.emoji, growthNeeded: next.growthNeeded } : null },
    // Hai ngày không ai tưới thì cây héo
    thirsty: daysDry === null ? false : daysDry >= 2,
    wateredToday: { me: watered(userId), partner: watered(partnerId) },
    giftOpenedToday: g.giftDays.some((d) => String(d.userId) === userId && d.day === today),
    inventory: items.map((i) => {
      const def = itemByKey.get(i.itemKey);
      return { key: i.itemKey, name: def?.name ?? i.itemKey, emoji: def?.emoji ?? '❓', rarity: def?.rarity ?? 'common', quantity: i.quantity, placed: placedCount.get(i.itemKey) ?? 0 };
    }),
    placed: g.placedItems.map((p) => ({ id: String(p._id), key: p.itemKey, emoji: itemByKey.get(p.itemKey)?.emoji ?? '❓', x: p.x ?? 0.5, y: p.y ?? 0.5 })),
  };
}

/** GET /garden */
gardenRoutes.get('/', async (req, res) => {
  res.json({ garden: await view(await getGarden(req.coupleId!), req.userId!, req.partnerId!) });
});

/** POST /garden/water: mỗi người tưới 1 lần/ngày */
gardenRoutes.post('/water', async (req, res) => {
  const today = todayKey();
  const me = new Types.ObjectId(req.userId);
  const g = await getGarden(req.coupleId!);
  if (g.lastWatered.some((w) => String(w.userId) === req.userId && w.day === today)) throw new HttpError(409, 'Hôm nay bạn tưới rồi, mai tưới tiếp nhé 💧');

  const partnerWatered = g.lastWatered.some((w) => String(w.userId) === req.partnerId && w.day === today);
  const growth = WATER_GROWTH + (partnerWatered ? BOTH_WATERED_BONUS : 0);
  await Garden.updateOne({ _id: g._id, lastWatered: { $not: { $elemMatch: { userId: me, day: today } } } }, { $pull: { lastWatered: { userId: me } } });
  const updated = await Garden.findOneAndUpdate(
    { _id: g._id, 'lastWatered.userId': { $ne: me } },
    { $push: { lastWatered: { userId: me, day: today } }, $inc: { growth } },
    { returnDocument: 'after' },
  );
  if (!updated) throw new HttpError(409, 'Hôm nay bạn tưới rồi, mai tưới tiếp nhé 💧');

  const before = stageFor(g.growth).stage;
  const after = stageFor(updated.growth);
  if (after.stage !== updated.stage) await Garden.updateOne({ _id: g._id }, { $set: { stage: after.stage } });
  await awardPoints({ coupleId: req.coupleId!, userId: req.userId!, amount: 2, reason: 'garden', refId: updated._id });
  await logActivity({ coupleId: req.coupleId!, actorId: req.userId!, type: 'watered_garden', summary: partnerWatered ? 'đã tưới cây, hôm nay cả hai cùng tưới 💧' : 'đã tưới cây, đến lượt bạn 💧' });
  await trackQuest(req.userId!, req.coupleId!, 'water_garden');
  if (after.stage > before) {
    notify(req.partnerId!, 'challenges', `Cây đã lớn: ${after.name} ${after.emoji}`, 'Vườn tình yêu vừa lên giai đoạn mới!', { screen: 'garden' });
  } else if (!partnerWatered) {
    notify(req.partnerId!, 'challenges', 'Người ấy vừa tưới cây 💧', 'Tưới thêm để cây lớn nhanh hơn (cùng tưới trong ngày được thưởng thêm)', { screen: 'garden' });
  }
  res.json({ garden: await view(updated, req.userId!, req.partnerId!), growth, stageUp: after.stage > before ? after : null });
});

/** Rút một vật phẩm theo tỉ lệ hiếm */
function rollItem() {
  const total = gardenItems.reduce((s, i) => s + RARITY_WEIGHT[i.rarity], 0);
  let r = randomInt(total);
  for (const i of gardenItems) {
    r -= RARITY_WEIGHT[i.rarity];
    if (r < 0) return i;
  }
  return gardenItems[0];
}

/** POST /garden/gift: mở hộp quà mỗi ngày (mỗi người 1 lần) */
gardenRoutes.post('/gift', async (req, res) => {
  const today = todayKey();
  const me = new Types.ObjectId(req.userId);
  const g = await getGarden(req.coupleId!);
  await Garden.updateOne({ _id: g._id, giftDays: { $not: { $elemMatch: { userId: me, day: today } } } }, { $pull: { giftDays: { userId: me } } });
  const claimed = await Garden.findOneAndUpdate(
    { _id: g._id, 'giftDays.userId': { $ne: me } },
    { $push: { giftDays: { userId: me, day: today } } },
    { returnDocument: 'after' },
  );
  if (!claimed) throw new HttpError(409, 'Hôm nay bạn mở quà rồi, mai quay lại nhé 🎁');

  const item = rollItem();
  await CoupleItem.updateOne({ coupleId: req.coupleId, itemKey: item.key }, { $inc: { quantity: 1 } }, { upsert: true });
  await awardPoints({ coupleId: req.coupleId!, userId: req.userId!, amount: 3, reason: 'gift' });
  await logActivity({ coupleId: req.coupleId!, actorId: req.userId!, type: 'opened_gift', summary: `đã mở hộp quà và nhận được ${item.emoji} ${item.name}` });
  await trackQuest(req.userId!, req.coupleId!, 'open_gift');
  res.json({ item, garden: await view(claimed, req.userId!, req.partnerId!) });
});

const placeSchema = z.object({ itemKey: z.string().min(1).max(40), x: z.number().min(0).max(1), y: z.number().min(0).max(1) });

/** POST /garden/place: đặt vật phẩm lên vườn (x, y từ 0 đến 1) */
gardenRoutes.post('/place', async (req, res) => {
  const { itemKey, x, y } = parseBody(placeSchema, req);
  const g = await getGarden(req.coupleId!);
  const owned = await CoupleItem.findOne({ coupleId: req.coupleId, itemKey });
  const placed = g.placedItems.filter((p) => p.itemKey === itemKey).length;
  if (!owned || owned.quantity <= placed) throw new HttpError(400, 'Hai bạn không còn vật phẩm này để đặt');
  if (g.placedItems.length >= MAX_PLACED) throw new HttpError(400, `Vườn chỉ đặt được tối đa ${MAX_PLACED} món`);
  const updated = await Garden.findByIdAndUpdate(g._id, { $push: { placedItems: { itemKey, x, y } } }, { returnDocument: 'after' });
  res.json({ garden: await view(updated!, req.userId!, req.partnerId!) });
});

/** PATCH /garden/place/:id: kéo sang chỗ khác */
gardenRoutes.patch('/place/:id', async (req, res) => {
  const { x, y } = parseBody(placeSchema.pick({ x: true, y: true }), req);
  const updated = await Garden.findOneAndUpdate(
    { coupleId: req.coupleId, 'placedItems._id': req.params.id },
    { $set: { 'placedItems.$.x': x, 'placedItems.$.y': y } },
    { returnDocument: 'after' },
  ).catch(() => null);
  if (!updated) throw new HttpError(404, 'Không tìm thấy vật phẩm này trong vườn');
  res.json({ garden: await view(updated, req.userId!, req.partnerId!) });
});

/** DELETE /garden/place/:id: cất vật phẩm về túi */
gardenRoutes.delete('/place/:id', async (req, res) => {
  const updated = await Garden.findOneAndUpdate({ coupleId: req.coupleId }, { $pull: { placedItems: { _id: req.params.id } } }, { returnDocument: 'after' }).catch(() => null);
  if (!updated) throw new HttpError(404, 'Không tìm thấy vườn');
  res.json({ garden: await view(updated, req.userId!, req.partnerId!) });
});

const hugSchema = z.object({ kind: z.enum(['hug', 'kiss']) });
const HUG_TEXT = { hug: 'Gửi bạn một cái ôm thật chặt 🤗', kiss: 'Gửi bạn một nụ hôn 😘' };

/** POST /garden/hug: ôm/hôn ảo. Người kia đang mở app → hiệu ứng bay tới ngay; không thì thông báo đẩy */
gardenRoutes.post('/hug', async (req, res) => {
  const { kind } = parseBody(hugSchema, req);
  const me = await User.findById(req.userId).select('displayName');
  const m = await Message.create({ coupleId: req.coupleId, senderId: req.userId, kind, text: HUG_TEXT[kind] });
  const online = await isOnline(req.partnerId!);
  emitToUser(req.partnerId!, 'love:hug', { id: String(m._id), kind, from: me?.displayName ?? 'Người ấy', at: m.get('createdAt') });
  if (!online) notify(req.partnerId!, 'messages', kind === 'hug' ? `${me?.displayName ?? 'Người ấy'} gửi bạn một cái ôm 🤗` : `${me?.displayName ?? 'Người ấy'} gửi bạn một nụ hôn 😘`, HUG_TEXT[kind], { screen: 'messages' });
  await trackQuest(req.userId!, req.coupleId!, 'send_hug');
  res.status(201).json({ delivered: online ? 'live' : 'push' });
});
