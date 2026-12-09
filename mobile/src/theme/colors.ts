/**
 * Bảng màu "Kẹo bông", lấy đúng từ bản thiết kế, có bản sáng và bản tối.
 * Màn hình lấy màu qua useTheme() để tự đổi khi bật chế độ tối.
 */
export const lightColors = {
  background: '#FFF5F8', // nền hồng sữa
  backgroundAlt: '#F6F2FF', // nền oải hương
  surface: '#FFFFFF',
  surfaceSoft: '#FFF0F5',

  primary: '#D6336C', // nút chính, chữ nhấn
  primaryPressed: '#A61E4D', // bóng dưới nút
  onPrimary: '#FFFFFF',
  lavender: '#6C4FD8',
  lavenderPressed: '#4B32A8',
  success: '#1F7A57',
  danger: '#C92A2A',

  blush: '#FFD3E1', // phấn hồng
  blushSoft: '#FFE1EB',
  border: '#F5D0DD',
  lilac: '#E3DBFF', // oải hương
  mint: '#CFF3E4', // bạc hà
  butter: '#FFEDB8', // bơ

  text: '#3A2440',
  textMuted: '#6B5470',
  placeholder: '#A08AA5',
} as const;

export type Palette = { [K in keyof typeof lightColors]: string };

export const darkColors: Palette = {
  background: '#1E1522',
  backgroundAlt: '#1B1730',
  surface: '#2A1F30',
  surfaceSoft: '#33263A',

  primary: '#FF6F9C',
  primaryPressed: '#B83A67',
  onPrimary: '#2A0F1C',
  lavender: '#A996FF',
  lavenderPressed: '#6C4FD8',
  success: '#5FD4A3',
  danger: '#FF8A8A',

  blush: '#5A2E44',
  blushSoft: '#43283A',
  border: '#4A3550',
  lilac: '#3A3160',
  mint: '#1E4A3B',
  butter: '#4D3F1E',

  text: '#FBEFF4',
  textMuted: '#C9B5CF',
  placeholder: '#8E7A94',
};

/** Bộ màu mở khoá theo cấp độ: chỉ đổi màu nhấn và nền, giữ nguyên chữ để dễ đọc */
export type ColorPack = 'cotton-candy' | 'peach' | 'mint' | 'ocean' | 'sunset' | 'galaxy';

type Accent = Partial<Palette>;
const PACKS: Record<Exclude<ColorPack, 'cotton-candy'>, { light: Accent; dark: Accent }> = {
  peach: {
    light: { primary: '#D9480F', primaryPressed: '#A63A0C', background: '#FFF6EF', surfaceSoft: '#FFF0E6', blush: '#FFD8BF', blushSoft: '#FFE6D5', border: '#F7D4BC' },
    dark: { primary: '#FF9A62', primaryPressed: '#C0612E', blush: '#5A3526', blushSoft: '#45291F' },
  },
  mint: {
    light: { primary: '#0B7A5A', primaryPressed: '#075A42', lavender: '#1C7C8C', lavenderPressed: '#125965', background: '#F2FBF7', surfaceSoft: '#E8F7F0', blush: '#C9EEDD', blushSoft: '#DDF5EA', border: '#C3E6D6' },
    dark: { primary: '#5FD4A3', primaryPressed: '#2F8F68', onPrimary: '#0E2A20', blush: '#24493B', blushSoft: '#1E3A2F' },
  },
  ocean: {
    light: { primary: '#1864AB', primaryPressed: '#0F4A80', lavender: '#5F3DC4', background: '#F1F7FF', surfaceSoft: '#E7F1FF', blush: '#CFE3FF', blushSoft: '#DFECFF', border: '#C8DBF5' },
    dark: { primary: '#74B6FF', primaryPressed: '#3C7DC4', onPrimary: '#0D2138', blush: '#23395A', blushSoft: '#1D2F49' },
  },
  sunset: {
    light: { primary: '#C2255C', primaryPressed: '#8F1B44', lavender: '#E8590C', lavenderPressed: '#B0430A', background: '#FFF4EE', surfaceSoft: '#FFEDE5', blush: '#FFD1C2', blushSoft: '#FFE2D8', border: '#F6CDBF' },
    dark: { primary: '#FF8787', primaryPressed: '#C24F4F', lavender: '#FFA94D', blush: '#5A2C2C', blushSoft: '#452424' },
  },
  galaxy: {
    light: { primary: '#5F3DC4', primaryPressed: '#432C8C', lavender: '#1971C2', lavenderPressed: '#12528D', background: '#F5F3FF', surfaceSoft: '#EEEAFF', blush: '#DCD3FF', blushSoft: '#E8E2FF', border: '#D5CCF5' },
    dark: { primary: '#B197FC', primaryPressed: '#7950F2', onPrimary: '#1A1033', lavender: '#74C0FC', background: '#14112A', surface: '#1F1A3A', surfaceSoft: '#28214A', blush: '#352A66', blushSoft: '#2B2354', border: '#3B3270' },
  },
};

export function paletteFor(dark: boolean, pack: string | null | undefined): Palette {
  const base = dark ? darkColors : lightColors;
  const p = pack && pack in PACKS ? PACKS[pack as keyof typeof PACKS] : null;
  return p ? { ...base, ...(dark ? p.dark : p.light) } : base;
}

/** Màu cố định của linh vật, giống nhau ở cả hai chế độ */
export const mascot = {
  pink: '#FFB3CB', // Bông
  pinkBelly: '#FFD3E1',
  purple: '#C9BBFF', // Mây
  purpleBelly: '#E3DBFF',
  ink: '#3A2440',
  heart: '#FF6F9C',
  cheek: '#FF7AA2',
  sparkle: '#FFC94D',
} as const;

export const fonts = {
  display: 'Baloo2_800ExtraBold',
  displayBold: 'Baloo2_700Bold',
  body: 'Nunito_400Regular',
  bodySemi: 'Nunito_600SemiBold',
  bodyBold: 'Nunito_700Bold',
  bodyBlack: 'Nunito_800ExtraBold',
} as const;

export const radius = { sm: 14, md: 20, lg: 28, pill: 999 } as const;
