/**
 * Hiệu ứng ăn mừng (bước 3.5): huy hiệu mới, lên cấp, xong chuỗi.
 * Biểu tượng nảy lên + các ngôi sao bay quanh, bấm để đóng.
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui';
import { Sparkle } from '@/components/Mascots';
import type { ReviewResult } from '@/lib/api';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles } from '@/theme/theme';

export type CelebrationItem = { emoji: string; title: string; description: string };

/** Từ kết quả duyệt → danh sách điều đáng ăn mừng */
export function celebrationsFrom(r: ReviewResult): CelebrationItem[] {
  const out: CelebrationItem[] = [];
  if (r.seriesBonus) out.push({ emoji: '🎯', title: 'Xong cả chuỗi!', description: `Thưởng thêm ${r.seriesBonus} điểm` });
  if (r.levelUp) out.push({ emoji: '🎉', title: `Lên cấp ${r.levelUp}!`, description: 'Tình yêu của hai bạn vừa lớn thêm một bậc' });
  for (const b of r.newBadges) out.push({ emoji: b.emoji, title: b.title, description: b.description });
  return out;
}

export function Celebration({ items, onClose }: { items: CelebrationItem[]; onClose: () => void }) {
  const s = useStyles(makeStyles);
  const pop = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const visible = items.length > 0;
  const first = items[0];

  useEffect(() => {
    if (!visible) return;
    pop.setValue(0);
    spin.setValue(0);
    Animated.parallel([
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 80, useNativeDriver: true }),
      Animated.loop(Animated.timing(spin, { toValue: 1, duration: 6000, easing: Easing.linear, useNativeDriver: true })),
    ]).start();
  }, [visible, first?.title, pop, spin]);

  if (!first) return null;
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel="Đóng">
        <Pressable style={s.card} onPress={() => undefined}>
          <View style={s.stage}>
            <Animated.View style={[StyleSheet.absoluteFill, s.ring, { transform: [{ rotate }] }]}>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <View key={i} style={[s.star, { transform: [{ rotate: `${i * 60}deg` }, { translateY: -78 }] }]}>
                  <Sparkle size={i % 2 ? 16 : 22} />
                </View>
              ))}
            </Animated.View>
            <Animated.Text style={[s.emoji, { transform: [{ scale: pop }] }]}>{first.emoji}</Animated.Text>
          </View>
          <Text style={s.kicker}>{items.length > 1 ? `Bạn mở được ${items.length} điều mới!` : 'Chúc mừng hai bạn!'}</Text>
          <Text style={s.title}>{first.title}</Text>
          <Text style={s.desc}>{first.description}</Text>
          {items.length > 1 ? (
            <Text style={s.more}>{items.slice(1).map((x) => `${x.emoji} ${x.title}`).join('  ·  ')}</Text>
          ) : null}
          <Button title="Tuyệt quá! 💖" onPress={onClose} style={{ alignSelf: 'stretch' }} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(30,21,34,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
    card: { width: '100%', maxWidth: 360, backgroundColor: c.surface, borderRadius: radius.lg, padding: 24, alignItems: 'center', gap: 8 },
    stage: { width: 180, height: 180, alignItems: 'center', justifyContent: 'center' },
    ring: { alignItems: 'center', justifyContent: 'center' },
    star: { position: 'absolute' },
    emoji: { fontSize: 84 },
    kicker: { fontFamily: fonts.bodyBlack, fontSize: 14, color: c.primary },
    title: { fontFamily: fonts.display, fontSize: 28, color: c.text, textAlign: 'center' },
    desc: { fontFamily: fonts.body, fontSize: 15, color: c.textMuted, textAlign: 'center', marginBottom: 8 },
    more: { fontFamily: fonts.bodyBold, fontSize: 13, color: c.lavender, textAlign: 'center', marginBottom: 8 },
  });
