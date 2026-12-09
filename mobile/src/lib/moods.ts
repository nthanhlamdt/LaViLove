/** Bảy cảm xúc, kèm biểu tượng, tên tiếng Việt và màu tô trên lịch cảm xúc */
import type { MoodKey } from './api';

export const MOOD_LIST: { key: MoodKey; emoji: string; label: string; color: string }[] = [
  { key: 'happy', emoji: '😊', label: 'Vui', color: '#FFE08A' },
  { key: 'loved', emoji: '🥰', label: 'Được yêu', color: '#FFB3CB' },
  { key: 'excited', emoji: '🤩', label: 'Háo hức', color: '#FFC48A' },
  { key: 'calm', emoji: '😌', label: 'Bình yên', color: '#A8E6CF' },
  { key: 'tired', emoji: '😴', label: 'Mệt', color: '#C9BBFF' },
  { key: 'sad', emoji: '😢', label: 'Buồn', color: '#9EC5FF' },
  { key: 'angry', emoji: '😤', label: 'Bực', color: '#FF9A9A' },
];

export const MOOD_BY_KEY = Object.fromEntries(MOOD_LIST.map((m) => [m.key, m])) as Record<MoodKey, (typeof MOOD_LIST)[number]>;
