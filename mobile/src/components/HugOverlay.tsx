/**
 * Lớp phủ hiện lên khi người ấy gửi một cái ôm / nụ hôn (lúc đang mở app).
 * Gắn ở layout gốc, tự kết nối Socket.IO khi đã đăng nhập và ghép đôi.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';
import { connectRealtime, disconnectRealtime, type HugEvent } from '@/lib/realtime';
import { fonts } from '@/theme/colors';

export function HugOverlay({ token, enabled }: { token: string | null; enabled: boolean }) {
  const [hug, setHug] = useState<HugEvent | null>(null);
  const scale = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!token || !enabled) return;
    const s = connectRealtime(token);
    s.on('love:hug', (e: HugEvent) => setHug(e));
    return () => disconnectRealtime();
  }, [token, enabled]);

  useEffect(() => {
    if (!hug) return;
    scale.setValue(0);
    Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }).start();
    const t = setTimeout(() => setHug(null), 4000);
    return () => clearTimeout(t);
  }, [hug, scale]);

  if (!hug) return null;
  return (
    <Pressable style={st.backdrop} onPress={() => setHug(null)} accessibilityRole="alert">
      <Animated.View style={{ alignItems: 'center', transform: [{ scale }] }}>
        <Text style={{ fontSize: 120 }}>{hug.kind === 'hug' ? '🤗' : '😘'}</Text>
        <Text style={st.text}>{hug.from} gửi bạn {hug.kind === 'hug' ? 'một cái ôm' : 'một nụ hôn'}!</Text>
      </Animated.View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(40,20,50,0.55)', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  text: { fontFamily: fonts.display, fontSize: 24, color: '#fff', textAlign: 'center', marginTop: 12, paddingHorizontal: 24 },
});
