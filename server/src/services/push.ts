/**
 * Thông báo đẩy qua Expo Push: chạy được với Expo Go trên iPhone và APK trên Android.
 */
import { Expo, type ExpoPushMessage } from 'expo-server-sdk';
import { env } from '../config/env.js';
import { User } from '../models/index.js';

const expo = new Expo({ accessToken: env.EXPO_ACCESS_TOKEN });

export type PushKind = 'messages' | 'dailyQuestion' | 'challenges' | 'games' | 'dates';

/** Gửi thông báo tới tất cả điện thoại của một người, nếu họ đang bật loại thông báo đó */
export async function sendPushToUser(
  userId: string,
  kind: PushKind,
  title: string,
  body: string,
  data: Record<string, unknown> = {},
) {
  const user = await User.findById(userId).select('pushTokens settings.notifications');
  if (!user) return { sent: 0 };
  if (user.settings?.notifications?.[kind] === false) return { sent: 0, skipped: 'turned_off' };

  const messages: ExpoPushMessage[] = user.pushTokens
    .filter((t) => Expo.isExpoPushToken(t))
    .map((to) => ({ to, title, body, data: { kind, ...data }, sound: 'default' }));
  if (messages.length === 0) return { sent: 0 };

  let sent = 0;
  const badTokens: string[] = [];
  for (const chunk of expo.chunkPushNotifications(messages)) {
    const tickets = await expo.sendPushNotificationsAsync(chunk);
    tickets.forEach((ticket, i) => {
      if (ticket.status === 'ok') sent++;
      else if (ticket.details?.error === 'DeviceNotRegistered') badTokens.push(chunk[i].to as string);
    });
  }

  // Điện thoại đã gỡ app → bỏ mã đó đi
  if (badTokens.length) await User.updateOne({ _id: userId }, { $pull: { pushTokens: { $in: badTokens } } });
  return { sent };
}

export { Expo };
