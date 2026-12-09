/**
 * Tab Thử thách: cấp độ, chuỗi đồng lòng, nhiệm vụ hôm nay, thử thách chung + riêng, bài chờ mình duyệt,
 * chuỗi 7/30 ngày, huy hiệu. Có huy hiệu mới chưa xem thì hiện hiệu ứng ăn mừng.
 */
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Body, Button, Card, EmptyState, ErrorText } from '@/components/ui';
import { ChallengeCard } from '@/components/ChallengeCard';
import { Celebration, celebrationsFrom, type CelebrationItem } from '@/components/Celebration';
import { LevelBar } from '@/components/LevelBar';
import { QuestList, StreakCard } from '@/components/DailyQuests';
import { Bong } from '@/components/Mascots';
import { Icon } from '@/components/Icon';
import { useSession } from '@/lib/session';
import {
  api, errorMessage, type BadgeItem, type ChallengeToday, type CoupleChallenge, type QuestToday, type ReviewResult, type SeriesSummary,
} from '@/lib/api';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

export default function Challenges() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const { me, refresh } = useSession();
  const [data, setData] = useState<ChallengeToday | null>(null);
  const [quests, setQuests] = useState<QuestToday | null>(null);
  const [series, setSeries] = useState<SeriesSummary[]>([]);
  const [celebrate, setCelebrate] = useState<CelebrationItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [today, q, ser, badges] = await Promise.all([
        api<ChallengeToday>('/challenges/today'),
        api<QuestToday>('/quests/today'),
        api<{ series: SeriesSummary[] }>('/challenges/series'),
        api<{ badges: BadgeItem[]; unseen: string[] }>('/challenges/badges'),
      ]);
      setData(today);
      setQuests(q);
      setSeries(ser.series);
      setError(null);
      // Huy hiệu mở lúc mình không mở app (ví dụ người ấy duyệt bài của mình)
      const fresh = badges.badges.filter((b) => badges.unseen.includes(b.key));
      if (fresh.length) setCelebrate(fresh.map((b) => ({ emoji: b.emoji, title: b.title, description: b.description })));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const closeCelebration = () => {
    setCelebrate([]);
    api('/challenges/badges/seen', { body: {} }).catch(() => undefined);
  };

  const replace = (next: CoupleChallenge) =>
    setData((d) => d && {
      ...d,
      together: d.together.id === next.id ? next : d.together,
      mine: d.mine.id === next.id ? next : d.mine,
      partner: d.partner.id === next.id ? next : d.partner,
      toReview: d.toReview.filter((x) => x.id !== next.id || next.canReview),
    });

  const onReviewed = (r: ReviewResult) => {
    setData((d) => d && { ...d, level: r.level });
    api<QuestToday>('/quests/today').then(setQuests).catch(() => undefined);
    const items = celebrationsFrom(r);
    if (items.length) setCelebrate(items);
    if (r.levelUp) void refresh(); // cấp độ mới trên trang chủ
  };

  const partnerName = me?.partner?.displayName ?? 'Người ấy';

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <Text style={s.title}>Thử thách</Text>

        {data ? <LevelBar level={data.level} onPress={() => router.push('/points')} /> : null}

        {quests ? (
          <>
            <StreakCard data={quests} partnerName={partnerName} onNudged={() => setQuests((q) => q && { ...q, canNudge: false })} />
            <Text style={s.section}>Nhiệm vụ hôm nay</Text>
            <QuestList data={quests} />
          </>
        ) : null}

        {!data && !error ? <Body muted>Đang tải thử thách...</Body> : null}
        {!data && error ? (
          <EmptyState
            art={<Bong size={130} mood="sleepy" />}
            title="Chưa tải được thử thách"
            description={error}
            action={<Button title="Thử lại" variant="secondary" onPress={load} />}
          />
        ) : null}

        {data && data.toReview.length > 0 ? (
          <>
            <Text style={s.section}>Chờ bạn duyệt ({data.toReview.length})</Text>
            {data.toReview.map((c) => (
              <ChallengeCard key={c.id} item={c} partnerName={partnerName} onChange={replace} onReviewed={onReviewed} />
            ))}
          </>
        ) : null}

        {data ? (
          <>
            <Text style={s.section}>Thử thách chung</Text>
            <Text style={s.muted}>Hai bạn cùng làm, mỗi người nộp một ảnh phần của mình. Thiếu một người là chưa xong!</Text>
            <ChallengeCard item={data.together} partnerName={partnerName} onChange={replace} onReviewed={onReviewed} />
            <Text style={s.section}>Thử thách riêng</Text>
            <Text style={s.muted}>Mỗi người một thử thách dành cho người kia. Người kia là người duyệt.</Text>
            <ChallengeCard item={data.mine} partnerName={partnerName} onChange={replace} onReviewed={onReviewed} />
            <ChallengeCard item={data.partner} partnerName={partnerName} onChange={replace} onReviewed={onReviewed} compact />
          </>
        ) : null}
        {data ? <ErrorText>{error}</ErrorText> : null}

        {series.length > 0 ? <Text style={s.section}>Chuỗi thử thách</Text> : null}
        {series.map((x) => {
          const pct = x.completed / x.lengthDays;
          return (
            <Card key={x.id} onPress={() => router.push({ pathname: '/challenge-series', params: { id: x.id } })} style={{ gap: 8 }}>
              <View style={s.seriesTop}>
                <View style={[s.seriesBadge, { backgroundColor: x.lengthDays === 7 ? colors.blush : colors.lilac }]}>
                  <Text style={s.seriesDays}>{x.lengthDays}</Text>
                  <Text style={s.seriesDaysLabel}>ngày</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.seriesTitle}>{x.title}</Text>
                  <Text style={s.muted}>
                    {x.started ? `Đã xong ${x.completed}/${x.lengthDays} · đã mở ${x.unlocked} bước` : `Thưởng ${x.bonusPoints} điểm khi xong cả chuỗi`}
                  </Text>
                </View>
                <Icon name="next" color={colors.textMuted} size={20} />
              </View>
              {x.started ? (
                <View style={s.track}><View style={[s.fill, { width: `${Math.round(pct * 100)}%` }]} /></View>
              ) : null}
            </Card>
          );
        })}

        <Card onPress={() => router.push('/badges')} style={s.linkRow}>
          <Text style={{ fontSize: 22 }}>🏅</Text>
          <Text style={s.linkText}>Bộ sưu tập huy hiệu</Text>
          <Icon name="next" color={colors.textMuted} size={20} />
        </Card>
      </ScrollView>

      <Celebration items={celebrate} onClose={closeCelebration} />
    </SafeAreaView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { padding: 20, gap: 14, paddingBottom: 32 },
    title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: c.text },
    section: { fontFamily: fonts.display, fontSize: 22, color: c.text, marginTop: 4 },
    muted: { fontFamily: fonts.bodySemi, fontSize: 13, color: c.textMuted },
    seriesTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    seriesBadge: { width: 52, height: 52, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
    seriesDays: { fontFamily: fonts.display, fontSize: 20, lineHeight: 22, color: c.text },
    seriesDaysLabel: { fontFamily: fonts.bodyBold, fontSize: 10, color: c.textMuted },
    seriesTitle: { fontFamily: fonts.bodyBlack, fontSize: 16, color: c.text },
    track: { height: 10, borderRadius: 5, backgroundColor: c.surfaceSoft, overflow: 'hidden' },
    fill: { height: '100%', backgroundColor: c.primary, borderRadius: 5 },
    linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    linkText: { flex: 1, fontFamily: fonts.bodyBlack, fontSize: 16, color: c.text },
  });
