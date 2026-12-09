/**
 * Bản đồ nơi đã đi, bản web: thư viện bản đồ không chạy trên trình duyệt,
 * nên hiện danh sách địa điểm kèm nút mở Google Maps.
 */
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles } from '@/theme/theme';
import type { MapPin } from './types';

export function PlacesMap({ pins, onPressPin }: { pins: MapPin[]; onPressPin?: (id: string) => void; height?: number }) {
  const s = useStyles(makeStyles);
  return (
    <View style={s.box}>
      <Text style={s.note}>Bản đồ chỉ hiện trên điện thoại. Trên web, bấm để mở Google Maps.</Text>
      {pins.map((p) => (
        <Pressable key={p.id} style={s.row} onPress={() => onPressPin?.(p.id)} accessibilityRole="button">
          <Text style={s.title}>📍 {p.title}</Text>
          <Text style={s.link} onPress={() => Linking.openURL(`https://www.google.com/maps?q=${p.lat},${p.lng}`)}>Mở bản đồ</Text>
        </Pressable>
      ))}
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    box: { backgroundColor: c.surface, borderRadius: radius.lg, padding: 16, gap: 10 },
    note: { fontFamily: fonts.body, fontSize: 13, color: c.textMuted },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    title: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 15, color: c.text },
    link: { fontFamily: fonts.bodyBlack, fontSize: 13, color: c.lavender },
  });
