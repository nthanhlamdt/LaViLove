/**
 * Gọi máy chủ.
 *
 * Địa chỉ máy chủ:
 * - Nếu có EXPO_PUBLIC_API_URL (trong mobile/.env.local) thì dùng nó, ví dụ link Render.
 * - Nếu không, khi đang phát triển: tự lấy địa chỉ Wi-Fi của laptop (cái mà Expo Go đang
 *   kết nối tới) rồi gọi cổng 4000. Điện thoại không dùng được "localhost" vì
 *   với điện thoại, localhost là chính nó chứ không phải laptop.
 */
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const SERVER_PORT = 4000;

function resolveBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');

  if (Platform.OS === 'web') return `http://localhost:${SERVER_PORT}`;

  // hostUri có dạng "192.168.1.5:8081" (máy chủ Expo đang chạy trên laptop)
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (host && !host.includes('exp.direct')) return `http://${host}:${SERVER_PORT}`;

  // Chế độ tunnel: không biết địa chỉ laptop, cần đặt EXPO_PUBLIC_API_URL
  return `http://localhost:${SERVER_PORT}`;
}

export const API_URL = resolveBaseUrl();

/** Lỗi từ máy chủ, message là câu tiếng Việt hiện được cho người dùng */
export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
  }
}

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

/** Khi máy chủ báo hết phiên đăng nhập (401) thì gọi hàm này để đăng xuất */
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: opts.method ?? (opts.body ? 'POST' : 'GET'),
      headers: {
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new ApiError('Không kết nối được máy chủ. Kiểm tra mạng hoặc máy chủ đã bật chưa nhé.', 0);
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    if (res.status === 401 && authToken) onUnauthorized?.();
    throw new ApiError(data.error ?? `Có lỗi xảy ra (${res.status})`, res.status);
  }
  return data as T;
}

export function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : 'Có lỗi xảy ra, thử lại nhé';
}

/* ---------- Kiểu dữ liệu máy chủ trả về ---------- */

export type Health = {
  ok: boolean;
  database: 'connected' | 'connecting' | 'disconnected';
  services: Record<string, string>;
};

export async function getHealth(): Promise<Health> {
  const res = await fetch(`${API_URL}/health`, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as Health;
}

export type ThemePref = 'light' | 'dark' | 'system';

export type NotificationSettings = {
  messages?: boolean; dailyQuestion?: boolean; challenges?: boolean; games?: boolean; dates?: boolean;
  morningTime?: string | null; eveningTime?: string | null;
};

export type User = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  birthday: string | null;
  interests: string[];
  email?: string;
  coupleId?: string | null;
  settings?: {
    theme?: ThemePref;
    moodSharedByDefault?: boolean;
    colorPack?: string;
    notifications?: NotificationSettings;
  };
};

export type UpcomingEvent = {
  kind: 'milestone' | 'anniversary_year' | 'birthday' | 'custom';
  title: string;
  date: string;
  daysLeft: number;
  refId?: string;
};

export type Couple = {
  id: string;
  startDate: string | null;
  nickname: string | null;
  coverPhotoUrl: string | null;
  points: number;
  level: number;
  daysTogether: number | null;
  upcoming: UpcomingEvent[];
};

export type Me = { user: User; couple: Couple | null; partner: User | null };

export type Anniversary = { id: string; title: string; date: string; repeatsYearly: boolean; createdBy: string };

/* ---------- Câu hỏi mỗi ngày (giai đoạn 2) ---------- */

export type DailyQuestion = {
  id: string;
  day: string; // YYYY-MM-DD theo giờ Việt Nam
  question: { id: string; text: string; topic: string };
  mine: { text: string; answeredAt: string } | null;
  /** text chỉ có khi chính mình đã trả lời */
  partner: { answered: boolean; text?: string; answeredAt?: string };
  revealed: boolean;
  canEdit: boolean;
};

export type DailyHistory = { items: DailyQuestion[]; nextBefore: string | null };

/** Tên hiển thị của chủ đề câu hỏi */
export const TOPIC_LABELS: Record<string, string> = {
  'ky-niem': 'Kỷ niệm',
  'tinh-yeu': 'Tình yêu',
  'tuoi-tho': 'Tuổi thơ',
  'uoc-mo': 'Ước mơ',
  'tuong-lai': 'Tương lai',
  'so-thich': 'Sở thích',
  'ban-than': 'Bản thân',
  'gia-dinh': 'Gia đình',
  'vui-ve': 'Vui vẻ',
  general: 'Câu hỏi',
};

/* ---------- Tâm trạng, lời nhắn, thư hẹn giờ, trang chủ (giai đoạn 2) ---------- */

export type MoodKey = 'happy' | 'loved' | 'calm' | 'tired' | 'sad' | 'angry' | 'excited';

export type Mood = {
  id: string;
  userId: string;
  day: string;
  mood: MoodKey;
  note: string | null;
  shared: boolean;
  updatedAt: string;
};

export type MoodMonth = { month: string; mine: Mood[]; partner: Mood[] };

export type MessageKind = 'love' | 'good_morning' | 'good_night';

export type LoveMessage = {
  id: string;
  senderId: string;
  kind: MessageKind;
  text: string;
  seenAt: string | null;
  createdAt: string;
};

export type Letter = {
  id: string;
  authorId: string;
  mine: boolean;
  title: string | null;
  opensAt: string;
  openedAt: string | null;
  createdAt: string;
  locked: boolean;
  body?: string; // chỉ có khi được phép đọc
};

export type Activity = {
  id: string;
  type: string;
  summary: string;
  actorId: string;
  mine: boolean;
  createdAt: string;
};

export type HomeFeed = {
  moods: { mine: Mood | null; partner: Mood | null };
  messages: { unseenCount: number; latest: LoveMessage | null };
  letters: { waiting: number; readyToOpen: number };
  activities: Activity[];
  onThisDay: OnThisDayItem[];
  quests: { mine: { done: number; total: number }; partner: { done: number; total: number }; streak: Streak };
};

/* ---------- Thử thách & điểm (giai đoạn 3) ---------- */

export type ChallengeCategory = 'care' | 'understanding' | 'creative' | 'date' | 'photo' | 'cooking' | 'explore';
export type ChallengeStatus = 'in_progress' | 'pending_review' | 'completed' | 'rejected';

export const CATEGORY_LABELS: Record<ChallengeCategory, { label: string; emoji: string }> = {
  care: { label: 'Quan tâm', emoji: '🤗' },
  understanding: { label: 'Thấu hiểu', emoji: '💭' },
  creative: { label: 'Sáng tạo', emoji: '🎨' },
  date: { label: 'Hẹn hò', emoji: '💑' },
  photo: { label: 'Chụp ảnh', emoji: '📸' },
  cooking: { label: 'Nấu ăn', emoji: '🍳' },
  explore: { label: 'Khám phá', emoji: '🧭' },
};

export type CoupleChallenge = {
  id: string;
  day: string | null;
  seriesId: string | null;
  seriesStep: number | null;
  status: ChallengeStatus;
  /** couple: chuỗi thử thách; together: thử thách chung (cả hai đều nộp); personal: thử thách riêng của assignee */
  kind: 'couple' | 'together' | 'personal';
  assignee: string | null;
  /** personal: có phải thử thách của mình không */
  mine: boolean;
  challenge: { id: string; title: string; description: string; category: ChallengeCategory; points: number };
  proof: ChallengePhoto | null;
  parts: {
    mine: { photo: ChallengePhoto | null; note: string | null; at: string } | null;
    partnerDone: boolean;
    partner: { photo: ChallengePhoto | null; note: string | null; at: string } | null;
  } | null;
  submittedBy: string | null;
  submittedByMe: boolean;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  canSubmit: boolean;
  canReview: boolean;
};

export type LevelInfo = { points: number; level: number; levelStart: number; nextLevelAt: number; progress: number };

export type ChallengePhoto = { id: string; url: string; width: number | null; height: number | null };

export type Streak = { current: number; best: number; doneToday: boolean; atRisk: boolean };

export type ChallengeToday = {
  together: CoupleChallenge;
  mine: CoupleChallenge;
  partner: CoupleChallenge;
  toReview: CoupleChallenge[];
  level: LevelInfo;
  streak: Streak;
};

export type Quest = { key: string; title: string; emoji: string; screen: string | null; target: number; progress: number; done: boolean };

export type QuestToday = {
  mine: { quests: Quest[]; doneCount: number; total: number; allDone: boolean };
  partner: { doneCount: number; total: number; allDone: boolean };
  streak: Streak;
  rewards: { quest: number; teamwork: number; streakBonus: Record<string, number> };
  canNudge: boolean;
};

export type NewBadge = { key: string; title: string; emoji: string; description: string };

export type ReviewResult = {
  challenge: CoupleChallenge;
  level: LevelInfo;
  levelUp: number | null;
  seriesBonus: number | null;
  newBadges: NewBadge[];
};

export type SeriesSummary = {
  id: string;
  title: string;
  description: string;
  lengthDays: 7 | 30;
  bonusPoints: number;
  started: boolean;
  startDay: string | null;
  unlocked: number;
  completed: number;
};

export type SeriesStep = CoupleChallenge | { seriesStep: number; locked: true; opensOn: string | null };

export type SeriesDetail = {
  series: Omit<SeriesSummary, 'unlocked' | 'completed'>;
  steps: SeriesStep[];
};

export type BadgeItem = { key: string; title: string; description: string; emoji: string; unlockedAt: string | null };

export type PointLogItem = { id: string; amount: number; reason: string; userId: string | null; createdAt: string };

export const POINT_REASONS: Record<string, string> = {
  daily_question: 'Trả lời câu hỏi hôm nay',
  challenge: 'Hoàn thành thử thách',
  series_bonus: 'Thưởng hoàn thành chuỗi',
  game: 'Trò chơi',
  garden: 'Vườn tình yêu',
  gift: 'Hộp quà',
  badge: 'Huy hiệu',
  quest: 'Hoàn thành nhiệm vụ',
  teamwork: 'Cả hai cùng xong nhiệm vụ',
  streak_bonus: 'Thưởng chuỗi đồng lòng',
};

/* ---------- Kho kỷ niệm (giai đoạn 4) ---------- */

export type MediaItem = {
  id: string;
  kind: 'image' | 'video';
  url: string;
  thumbUrl: string;
  posterUrl: string | null;
  width: number | null;
  height: number | null;
  durationSec: number | null;
  caption: string | null;
  takenAt: string;
  origin: 'album' | 'challenge' | 'memory' | 'journal' | 'avatar';
  place: Place | null;
  uploadedBy: string;
  mine: boolean;
  likeCount: number;
  likedByMe: boolean;
  commentCount: number;
  comments?: { id: string; userId: string; mine: boolean; text: string; createdAt: string }[];
};

export type Place = { name: string | null; lat: number | null; lng: number | null };

export type MemoryItem = {
  id: string;
  title: string;
  description: string | null;
  day: string;
  createdBy: string;
  mine: boolean;
  media: MediaItem[];
  place: Place | null;
  createdAt: string;
};

export type OnThisDayItem = MemoryItem & { yearsAgo: number };

export type TimelineItem =
  | { type: 'memory'; at: string; memory: MemoryItem }
  | { type: 'challenge'; at: string; challenge: { id: string; title: string; photo: MediaItem | null } }
  | { type: 'letter'; at: string; letter: { id: string; title: string | null; fromMe: boolean } };

export type JournalEntry = {
  id: string;
  title: string;
  body: string;
  truncated: boolean;
  authorId: string;
  mine: boolean;
  media: MediaItem[];
  createdAt: string;
  updatedAt: string;
};

export type PlaceGroup = { name: string; count: number; lastAt: string; coverUrl: string; lat: number | null; lng: number | null };

export type MemorySuggestion = {
  day: string; count: number; placeName: string | null; lat: number | null; lng: number | null; mediaIds: string[]; covers: string[];
};

/* ---------- Trò chơi (giai đoạn 5) ---------- */

export type GameType = 'guess_answer' | 'who_knows_better' | 'this_or_that' | 'true_false' | 'similarity_quiz' | 'love_wheel' | 'situation' | 'memory_test';

export type GameCatalogItem = { type: GameType; title: string; description: string; emoji: string; mode: 'guess' | 'similar' | 'open' | 'memory' };

export type GameItem = {
  prompt: string;
  options: string[] | null;
  about: 'me' | 'partner' | null;
  applies: boolean;
  myAnswer?: number | string | null;
  partnerAnswer?: number | string | null;
  correct?: number | null;
};

export type Game = {
  id: string;
  type: GameType;
  title: string;
  emoji: string;
  mode: GameCatalogItem['mode'];
  status: 'waiting' | 'finished';
  startedByMe: boolean;
  items: GameItem[];
  wheel: { labels: string[]; index: number } | null;
  myDone: boolean;
  partnerDone: boolean;
  myTurn: boolean;
  result: { similarityPercent: number | null; myScore: number | null; partnerScore: number | null; outOf: number | null } | null;
  pointsAwarded: number;
  createdAt: string;
  updatedAt: string;
};
