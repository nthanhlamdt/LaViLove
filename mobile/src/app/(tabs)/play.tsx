/**
 * Tab Chơi (giai đoạn 5): 8 trò chơi lần lượt, ván đang chờ, lịch sử.
 * Lối vào Vườn tình yêu, Kế hoạch hẹn hò và Trợ lý AI cũng nằm ở đây.
 */
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Body, Card, ErrorText } from '@/components/ui';
import { useSession } from '@/lib/session';
import { api, errorMessage, type Game, type GameCatalogItem, type GameType } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import { resultLine } from '@/lib/games';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

export default function Play() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const { me } = useSession();
  const partnerName = me?.partner?.displayName ?? 'Người ấy';
  const [catalog, setCatalog] = useState<GameCatalogItem[]>([]);
  const [waiting, setWaiting] = useState<Game[]>([]);
  const [history, setHistory] = useState<Game[]>([]);
  const [starting, setStarting] = useState<GameType | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ catalog: GameCatalogItem[]; waiting: Game[]; history: Game[] }>('/games');
      setCatalog(r.catalog);
      setWaiting(r.waiting);
      setHistory(r.history);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const start = async (type: GameType) => {
    setError(null);
    setStarting(type);
    try {
      const r = await api<{ game: Game }>('/games', { body: { type } });
      router.push({ pathname: '/game', params: { id: r.game.id } });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setStarting(null);
    }
  };

  const myTurn = waiting.filter((g) => g.myTurn);
  const theirTurn = waiting.filter((g) => !g.myTurn);

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={colors.primary} />}
      >
        <Text style={s.title}>Chơi cùng nhau</Text>

        <View style={s.quickRow}>
          {[
            { emoji: '🌳', label: 'Vườn tình yêu', href: '/garden' as const },
            { emoji: '📅', label: 'Kế hoạch', href: '/plans' as const },
            { emoji: '✨', label: 'Trợ lý AI', href: '/ai' as const },
          ].map((q) => (
            <Card key={q.href} style={s.quick} onPress={() => router.push(q.href)}>
              <Text style={{ fontSize: 26 }}>{q.emoji}</Text>
              <Text style={s.quickText}>{q.label}</Text>
            </Card>
          ))}
        </View>

        <ErrorText>{error}</ErrorText>

        {myTurn.length > 0 ? <Text style={s.section}>Đến lượt bạn 🎯</Text> : null}
        {myTurn.map((g) => (
          <Card key={g.id} style={[s.row, { borderColor: colors.primary, borderWidth: 2 }]} onPress={() => router.push({ pathname: '/game', params: { id: g.id } })}>
            <Text style={s.emoji}>{g.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{g.title}</Text>
              <Text style={s.muted}>{g.partnerDone ? `${partnerName} đã chơi xong, chờ bạn!` : 'Bạn chưa chơi phần của mình'}</Text>
            </View>
            <Text style={s.go}>Chơi ›</Text>
          </Card>
        ))}
        {theirTurn.length > 0 ? <Text style={s.section}>Chờ {partnerName}</Text> : null}
        {theirTurn.map((g) => (
          <Card key={g.id} style={s.row} onPress={() => router.push({ pathname: '/game', params: { id: g.id } })}>
            <Text style={s.emoji}>{g.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{g.title}</Text>
              <Text style={s.muted}>Bạn xong rồi · chờ {partnerName} chơi</Text>
            </View>
          </Card>
        ))}

        <Text style={s.section}>Trò chơi</Text>
        {catalog.length === 0 && !error ? <Body muted>Đang tải...</Body> : null}
        <View style={s.grid}>
          {catalog.map((c) => (
            <Pressable key={c.type} style={s.gameCard} onPress={() => start(c.type)} disabled={!!starting} accessibilityRole="button" accessibilityLabel={c.title}>
              <Text style={s.gameEmoji}>{starting === c.type ? '⏳' : c.emoji}</Text>
              <Text style={s.gameTitle}>{c.title}</Text>
              <Text style={s.gameDesc} numberOfLines={3}>{c.description}</Text>
            </Pressable>
          ))}
        </View>

        {history.length > 0 ? <Text style={s.section}>Đã chơi</Text> : null}
        {history.map((g) => (
          <Card key={g.id} style={s.row} onPress={() => router.push({ pathname: '/game', params: { id: g.id } })}>
            <Text style={s.emoji}>{g.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{g.title}</Text>
              <Text style={s.muted}>{resultLine(g, partnerName)} · {timeAgo(g.updatedAt)}</Text>
            </View>
            <Text style={s.points}>+{g.pointsAwarded}</Text>
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { padding: 20, gap: 12, paddingBottom: 32 },
    title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: c.text },
    section: { fontFamily: fonts.display, fontSize: 20, color: c.text, marginTop: 6 },
    muted: { fontFamily: fonts.bodySemi, fontSize: 13, color: c.textMuted },
    quickRow: { flexDirection: 'row', gap: 10 },
    quick: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 14, paddingHorizontal: 6 },
    quickText: { fontFamily: fonts.bodyBlack, fontSize: 13, color: c.text, textAlign: 'center' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    emoji: { fontSize: 30 },
    rowTitle: { fontFamily: fonts.bodyBlack, fontSize: 16, color: c.text },
    go: { fontFamily: fonts.bodyBlack, fontSize: 14, color: c.primary },
    points: { fontFamily: fonts.bodyBlack, fontSize: 14, color: c.primary },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    gameCard: { width: '48%', backgroundColor: c.surface, borderRadius: radius.lg, padding: 14, gap: 6, borderWidth: 2, borderColor: c.border },
    gameEmoji: { fontSize: 32 },
    gameTitle: { fontFamily: fonts.bodyBlack, fontSize: 15, color: c.text },
    gameDesc: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: c.textMuted },
  });
