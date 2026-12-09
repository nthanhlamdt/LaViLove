/** Chọn địa điểm, bản web: không có bản đồ, chỉ dùng vị trí hiện tại (nút ở màn cha) */
import { Text } from 'react-native';
import { fonts } from '@/theme/colors';
import { useTheme } from '@/theme/theme';
import type { LatLng } from './types';

export function MapPicker({ value }: { value: LatLng | null; onChange: (v: LatLng) => void }) {
  const { colors } = useTheme();
  return (
    <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>
      {value ? `Đã chọn: ${value.lat.toFixed(4)}, ${value.lng.toFixed(4)}` : 'Chọn trên bản đồ chỉ có trên điện thoại.'}
    </Text>
  );
}
