/**
 * Chấm nhỏ cho biết điện thoại có gọi được máy chủ không.
 * Chỉ hiện khi đang phát triển (__DEV__), bản thật sẽ ẩn đi.
 * Bấm vào để thử lại.
 */
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { API_URL, getHealth } from '@/lib/api';
import { fonts, type Palette } from '@/theme/colors';
import { useStyles } from '@/theme/theme';

type State = 'checking' | 'ok' | 'no-db' | 'offline';

const LABEL: Record<State, string> = {
  checking: 'Đang kiểm tra…',
  ok: 'Máy chủ OK',
  'no-db': 'Máy chủ OK, chưa có DB',
  offline: 'Chưa thấy máy chủ',
};
const DOT: Record<State, string> = { checking: '#C9BBFF', ok: '#2FB380', 'no-db': '#FFB020', offline: '#E5484D' };

export function ServerStatus() {
  const styles = useStyles(makeStyles);
  const [state, setState] = useState<State>('checking');

  // Gọi /health rồi cập nhật chấm màu khi có kết quả
  const fetchStatus = useCallback(() => {
    getHealth()
      .then((h) => setState(h.database === 'connected' ? 'ok' : 'no-db'))
      .catch(() => setState('offline'));
  }, []);

  useEffect(fetchStatus, [fetchStatus]);

  const check = () => {
    setState('checking');
    fetchStatus();
  };

  if (!__DEV__) return null;

  return (
    <Pressable onPress={check} accessibilityRole="button" accessibilityLabel={`${LABEL[state]}. ${API_URL}. Bấm để thử lại`}>
      <View style={styles.pill}>
        <View style={[styles.dot, { backgroundColor: DOT[state] }]} />
        <Text style={styles.text}>{LABEL[state]}</Text>
      </View>
    </Pressable>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 30, borderRadius: 999,
    backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted },
});
