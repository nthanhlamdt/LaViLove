/** Màn hình Chào mừng, theo artboard "Chào mừng" trong bản thiết kế */
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { fonts, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';
import { Bong, May, Heart, Sparkle } from '@/components/Mascots';
import { ServerStatus } from '@/components/ServerStatus';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui';

/** Hiệu ứng nhún lên xuống lặp lại */
function useBob(delay = 0) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1600, delay, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, delay]);
  return v.interpolate({ inputRange: [0, 1], outputRange: [0, -8] });
}

/** Hiệu ứng tim đập */
function useBeat() {
  const [v] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1.15, duration: 400, useNativeDriver: true }),
        Animated.timing(v, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return v;
}

export default function Welcome() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const bob1 = useBob(0);
  const bob2 = useBob(600);
  const beat = useBeat();

  return (
    <SafeAreaView style={s.screen}>
      {/* Các đốm tròn trang trí phía sau */}
      <View style={[s.blob, { width: 300, height: 300, backgroundColor: colors.blushSoft, top: 110, alignSelf: 'center' }]} />
      <View style={[s.blob, { width: 90, height: 90, backgroundColor: colors.lilac, top: 80, right: -20 }]} />
      <View style={[s.blob, { width: 60, height: 60, backgroundColor: colors.mint, top: 380, left: 22 }]} />

      <View style={s.logoRow}>
        <Logo />
        <View style={{ flex: 1 }} />
        <ServerStatus />
      </View>

      <View style={s.hero}>
        <Animated.View style={[s.bigHeart, { transform: [{ scale: beat }] }]}>
          <Heart size={64} />
        </Animated.View>
        <View style={[s.abs, { top: 60, left: 50 }]}><Sparkle /></View>
        <View style={[s.abs, { top: 110, right: 50 }]}><Sparkle size={14} color="#9C86FF" /></View>
        <Animated.View style={{ transform: [{ translateY: bob1 }] }}><Bong size={150} /></Animated.View>
        <Animated.View style={{ marginLeft: -18, transform: [{ translateY: bob2 }] }}><May size={140} /></Animated.View>
      </View>

      <View style={s.copy}>
        <Text style={s.title}>Góc nhỏ của riêng hai đứa mình</Text>
        <Text style={s.subtitle}>Mỗi ngày một câu hỏi, một thử thách và một kỷ niệm để thương nhau nhiều hơn.</Text>
      </View>

      <View style={s.actions}>
        <Button title="Bắt đầu nào  →" onPress={() => router.push('/register')} />
        <Button title="Mình đã có tài khoản" variant="secondary" onPress={() => router.push('/login')} />
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background, paddingHorizontal: 28, paddingBottom: 20, overflow: 'hidden' },
    blob: { position: 'absolute', borderRadius: 999 },
    abs: { position: 'absolute' },
    logoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
    hero: { height: 320, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' },
    bigHeart: { position: 'absolute', top: 30, alignSelf: 'center' },
    copy: { marginTop: 28, gap: 10, alignItems: 'center' },
    title: { fontFamily: fonts.display, fontSize: 32, lineHeight: 38, color: c.text, textAlign: 'center' },
    subtitle: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: c.textMuted, textAlign: 'center' },
    actions: { marginTop: 'auto', gap: 12 },
  });
