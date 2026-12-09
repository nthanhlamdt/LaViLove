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
