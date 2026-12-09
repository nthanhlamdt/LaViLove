/**
 * Logo "LaViLove": Lâm + Vi (đọc như "la vie" = cuộc sống) + Love.
 * Trái tim chứa chữ L và V, cạnh đó là chữ hai màu hồng và tím.
 */
import { Text, View } from 'react-native';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { fonts } from '@/theme/colors';
import { useTheme } from '@/theme/theme';

export function LogoMark({ size = 36 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" accessibilityLabel="Logo LaViLove">
      <Path d="M20 36S4 26.5 4 15.5A8.5 8.5 0 0 1 20 10a8.5 8.5 0 0 1 16 5.5C36 26.5 20 36 20 36z" fill={colors.primary} />
      <SvgText x={20} y={24} fontSize={12} fontWeight="900" fill="#fff" textAnchor="middle" fontFamily={fonts.display}>
        LV
      </SvgText>
    </Svg>
  );
}

export function Logo({ size = 26 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessible accessibilityLabel="LaViLove">
      <LogoMark size={size * 1.3} />
      <Text style={{ fontFamily: fonts.display, fontSize: size, color: colors.primary }}>
        LaVi<Text style={{ color: colors.lavender }}>Love</Text>
      </Text>
    </View>
  );
}
