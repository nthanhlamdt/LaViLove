/** Thanh cấp độ tình yêu (bước 3.3): cấp hiện tại, điểm, còn bao nhiêu để lên cấp */
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/ui';
import { Heart } from '@/components/Mascots';
import type { LevelInfo } from '@/lib/api';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles } from '@/theme/theme';

export function LevelBar({ level, onPress }: { level: LevelInfo; onPress?: () => void }) {
  const s = useStyles(makeStyles);
  const width = useRef(new Animated.Value(0)).current;

  // Thanh nhích lên mượt khi điểm thay đổi
  useEffect(() => {
    Animated.timing(width, { toValue: Math.min(1, Math.max(0, level.progress)), duration: 700, useNativeDriver: false }).start();
  }, [level.progress, width]);

  return (
    <Card onPress={onPress} style={s.card}>
      <View style={s.row}>
        <View style={s.badge}>
          <Heart size={20} />
          <Text style={s.levelNum}>{level.level}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Cấp độ tình yêu {level.level}</Text>
          <Text style={s.muted}>{level.points} điểm · còn {level.nextLevelAt - level.points} điểm lên cấp {level.level + 1}</Text>
        </View>
      </View>
      <View style={s.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(level.progress * 100) }}>
        <Animated.View style={[s.fill, { width: width.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
      </View>
    </Card>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    card: { gap: 12, backgroundColor: c.surface, borderWidth: 2, borderColor: c.blush },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    badge: { width: 52, height: 52, borderRadius: 26, backgroundColor: c.blushSoft, alignItems: 'center', justifyContent: 'center' },
    levelNum: { position: 'absolute', bottom: 2, right: 4, fontFamily: fonts.display, fontSize: 16, color: c.primary },
    title: { fontFamily: fonts.display, fontSize: 19, color: c.text },
    muted: { fontFamily: fonts.bodySemi, fontSize: 13, color: c.textMuted },
    track: { height: 14, borderRadius: radius.pill, backgroundColor: c.surfaceSoft, overflow: 'hidden' },
    fill: { height: '100%', borderRadius: radius.pill, backgroundColor: c.primary },
  });
