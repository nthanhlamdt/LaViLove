/** Vật phẩm trang trí vườn (bước 7.2) và bộ giao diện mở theo cấp (bước 7.4) */
export type Rarity = 'common' | 'rare' | 'epic';
export const gardenItems: { key: string; name: string; emoji: string; rarity: Rarity }[] = [
  { key: 'flower-pink', name: 'Hoa hồng phấn', emoji: '🌸', rarity: 'common' },
  { key: 'tulip', name: 'Tulip', emoji: '🌷', rarity: 'common' },
  { key: 'sunflower', name: 'Hướng dương', emoji: '🌻', rarity: 'common' },
  { key: 'mushroom', name: 'Nấm nhỏ', emoji: '🍄', rarity: 'common' },
  { key: 'clover', name: 'Cỏ bốn lá', emoji: '🍀', rarity: 'common' },
  { key: 'stone', name: 'Viên sỏi', emoji: '🪨', rarity: 'common' },
  { key: 'butterfly', name: 'Bướm xinh', emoji: '🦋', rarity: 'rare' },
  { key: 'bunny', name: 'Thỏ con', emoji: '🐰', rarity: 'rare' },
  { key: 'cat', name: 'Mèo lười', emoji: '🐱', rarity: 'rare' },
  { key: 'bench', name: 'Ghế đá đôi', emoji: '🪑', rarity: 'rare' },
  { key: 'lantern', name: 'Đèn lồng', emoji: '🏮', rarity: 'rare' },
  { key: 'swing', name: 'Xích đu', emoji: '🎠', rarity: 'epic' },
  { key: 'rainbow', name: 'Cầu vồng', emoji: '🌈', rarity: 'epic' },
  { key: 'castle', name: 'Lâu đài tình yêu', emoji: '🏰', rarity: 'epic' },
  { key: 'unicorn', name: 'Kỳ lân', emoji: '🦄', rarity: 'epic' },
];

/** Tỉ lệ rơi: thường 70%, hiếm 25%, cực hiếm 5% */
export const RARITY_WEIGHT: Record<Rarity, number> = { common: 70, rare: 25, epic: 5 };

/** Cây lớn qua 5 giai đoạn theo "điểm lớn" (mỗi lần tưới +10, cả hai cùng tưới trong ngày thưởng thêm) */
export const TREE_STAGES = [
  { stage: 1, name: 'Hạt mầm', emoji: '🌰', growthNeeded: 0 },
  { stage: 2, name: 'Chồi non', emoji: '🌱', growthNeeded: 40 },
  { stage: 3, name: 'Cây nhỏ', emoji: '🪴', growthNeeded: 120 },
  { stage: 4, name: 'Cây lớn', emoji: '🌳', growthNeeded: 260 },
  { stage: 5, name: 'Cây tình yêu nở hoa', emoji: '🌸', growthNeeded: 480 },
];

/** Bộ màu giao diện, mở khi cặp đôi đạt cấp tương ứng */
export const THEME_PACKS = [
  { key: 'cotton-candy', name: 'Kẹo bông', minLevel: 1 },
  { key: 'peach', name: 'Đào chín', minLevel: 2 },
  { key: 'mint', name: 'Bạc hà', minLevel: 3 },
  { key: 'ocean', name: 'Biển xanh', minLevel: 4 },
  { key: 'sunset', name: 'Hoàng hôn', minLevel: 5 },
  { key: 'galaxy', name: 'Dải ngân hà', minLevel: 7 },
] as const;
export type ThemeKey = (typeof THEME_PACKS)[number]['key'];
