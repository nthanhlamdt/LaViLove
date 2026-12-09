/**
 * Thông báo đẩy (bước 2.6): xin quyền, lấy mã Expo Push của điện thoại, gửi lên máy chủ,
 * và khi bấm vào thông báo thì mở đúng màn hình.
 *
 * Lưu ý:
 * - Cần projectId của EAS (chạy `npx eas init` trong thư mục mobile, bước 0.5 của plan.md).
 * - iPhone: chạy được trong Expo Go. Android: Expo Go không nhận thông báo đẩy, cần cài APK.
 * - Máy ảo/trình duyệt không nhận thông báo đẩy.
 */
import { useEffect } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { api } from './api';

// Đang mở app mà có thông báo thì vẫn hiện lên
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let currentToken: string | null = null;

function projectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId;
}

/** Xin quyền và gửi mã thông báo lên máy chủ. Trả về lý do nếu không làm được. */
export async function registerForPush(): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (Platform.OS === 'web') return { ok: false, reason: 'Trình duyệt không hỗ trợ thông báo đẩy' };
  if (!Device.isDevice) return { ok: false, reason: 'Máy ảo không nhận được thông báo đẩy' };
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'LaViLove',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF6F9C',
      });
    }

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return { ok: false, reason: 'Bạn chưa cho phép thông báo' };

    const id = projectId();
    if (!id) return { ok: false, reason: 'Thiếu projectId của EAS (chạy "npx eas init")' };

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: id });
    await api('/me/push-token', { body: { token } });
    currentToken = token;
    return { ok: true };
  } catch (e) {
    // Ví dụ Expo Go trên Android: không hỗ trợ thông báo đẩy từ xa
    return { ok: false, reason: e instanceof Error ? e.message : 'Không đăng ký được thông báo' };
  }
}

/** Đăng xuất: điện thoại này thôi nhận thông báo của tài khoản */
export async function unregisterPush() {
  if (!currentToken) return;
  const token = currentToken;
  currentToken = null;
  await api('/me/push-token', { method: 'DELETE', body: { token } }).catch(() => undefined);
}

/** Màn hình cần mở khi bấm vào thông báo (máy chủ gửi kèm data.screen) */
function openFromNotification(response: Notifications.NotificationResponse | null) {
  const screen = response?.notification.request.content.data?.screen;
  if (screen === 'today') router.navigate('/today');
  else if (screen === 'messages') router.push('/messages');
  else if (screen === 'letters') router.push('/letters');
  else if (screen === 'challenges') router.navigate('/challenges');
  else if (screen === 'badges') router.push('/badges');
  else if (screen === 'journal') router.push('/journal');
  else if (screen === 'game') {
    const id = response?.notification.request.content.data?.id;
    if (typeof id === 'string') router.push({ pathname: '/game', params: { id } });
    else router.navigate('/play');
  } else if (screen === 'play') router.navigate('/play');
  else if (screen === 'garden') router.push('/garden');
  else if (screen === 'plans') router.push('/plans');
  else if (screen === 'memories') router.navigate('/memories');
  else if (screen === 'mood') router.push('/mood');
}

/** Gắn vào app khi đã ghép đôi: đăng ký thông báo và nghe sự kiện bấm vào thông báo */
export function usePushNotifications(enabled: boolean) {
  useEffect(() => {
    if (!enabled || Platform.OS === 'web') return;
    registerForPush().then((r) => {
      if (!r.ok) console.log('🔕 Thông báo đẩy chưa bật:', r.reason);
    });

    // Mở app bằng cách bấm vào thông báo
    openFromNotification(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(openFromNotification);
    return () => sub.remove();
  }, [enabled]);
}
