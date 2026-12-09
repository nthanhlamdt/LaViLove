/**
 * Bản web trên màn hình rộng: đặt app vào một khung cỡ điện thoại ở giữa,
 * hai bên là nền dịu kèm linh vật, để không bị kéo giãn hết bề ngang.
 * Trên điện thoại và màn nhỏ thì app chiếm trọn màn hình như bình thường.
 */
import type { ReactNode } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Bong, May } from '@/components/Mascots';
import { fonts } from '@/theme/colors';
import { useTheme } from '@/theme/theme';

const FRAME_WIDTH = 460;

export function WebFrame({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  const { colors, dark } = useTheme();
  if (Platform.OS !== 'web' || width < 700) return <>{children}</>;

  const tall = height > 760;
  return (
    <View style={[st.page, { backgroundColor: colors.backgroundAlt }]}>
      {width >= 1100 ? (
        <View style={st.side} pointerEvents="none">
          <Bong size={150} />
          <Text style={[st.brand, { color: colors.primary }]}>LaViLove</Text>
          <Text style={[st.tag, { color: colors.textMuted }]}>Góc nhỏ của hai bạn</Text>
        </View>
      ) : null}
      <View
        style={[
          st.frame,
          {
            backgroundColor: colors.background,
            borderColor: colors.border,
            height: tall ? Math.min(height - 48, 940) : '100%',
            borderRadius: tall ? 28 : 0,
            shadowColor: dark ? '#000' : '#B05C7E',
          },
        ]}
      >
        {children}
      </View>
      {width >= 1100 ? (
        <View style={st.side} pointerEvents="none">
          <May size={150} />
          <Text style={[st.tag, { color: colors.textMuted }]}>Mở trên điện thoại và chọn “Thêm vào màn hình chính” để dùng như app</Text>
        </View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 56 },
  frame: {
    width: FRAME_WIDTH, overflow: 'hidden', borderWidth: 1,
    shadowOpacity: 0.18, shadowRadius: 40, shadowOffset: { width: 0, height: 16 },
  },
  side: { width: 220, alignItems: 'center', gap: 10 },
  brand: { fontFamily: fonts.display, fontSize: 30 },
  tag: { fontFamily: fonts.bodySemi, fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
