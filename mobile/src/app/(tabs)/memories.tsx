/**
 * Tab Kỷ niệm (giai đoạn 4): album chung (lọc theo tháng, đăng ảnh/video ≤ 60 giây)
 * và dòng thời gian; lối vào nhật ký, bản đồ, thêm khoảnh khắc.
 */
import { useCallback, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Body, Button, Card, EmptyState, ErrorText } from '@/components/ui';
import { MediaGrid } from '@/components/MediaGrid';
import { May } from '@/components/Mascots';
import { Icon } from '@/components/Icon';
import { api, errorMessage, type MediaItem, type TimelineItem } from '@/lib/api';
import { pickAndUploadMedia } from '@/lib/upload';
import { formatDay } from '@/lib/format';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

type Tab = 'album' | 'timeline';

export default function Memories() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const [tab, setTab] = useState<Tab>('album');
  const [month, setMonth] = useState<string | null>(null);
  const [months, setMonths] = useState<{ month: string; count: number }[]>([]);
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<TimelineItem[] | null>(null);
  const [timelineNext, setTimelineNext] = useState<string | null>(null);
  const [uploading, setUploading] = useState<'library' | 'camera' | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAlbum = useCallback(async (m: string | null, before?: string) => {
    try {
      const q = new URLSearchParams();
      if (m) q.set('month', m);
      if (before) q.set('before', before);
      const [r, ms] = await Promise.all([
        api<{ items: MediaItem[]; nextBefore: string | null }>(`/media?${q.toString()}`),
        before ? Promise.resolve(null) : api<{ months: { month: string; count: number }[] }>('/media/months'),
      ]);
      setItems((prev) => (before && prev ? [...prev, ...r.items] : r.items));
      setNextBefore(r.nextBefore);
      if (ms) setMonths(ms.months);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  const loadTimeline = useCallback(async (before?: string) => {
    try {
      const r = await api<{ items: TimelineItem[]; nextBefore: string | null }>(`/memories/timeline${before ? `?before=${encodeURIComponent(before)}` : ''}`);
      setTimeline((prev) => (before && prev ? [...prev, ...r.items] : r.items));
      setTimelineNext(r.nextBefore);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useFocusEffect(useCallback(() => {
    if (tab === 'album') void loadAlbum(month);
    else void loadTimeline();
  }, [tab, month, loadAlbum, loadTimeline]));

  const onRefresh = async () => {
    setRefreshing(true);
    await (tab === 'album' ? loadAlbum(month) : loadTimeline());
    setRefreshing(false);
  };

  const upload = async (source: 'library' | 'camera') => {
    setError(null);
    try {
      const file = await pickAndUploadMedia({ purpose: 'couple', source, crop: false, allowVideo: true, onUploadStart: () => setUploading(source) });
      if (!file) return;
      await api('/media', { body: file });
      setMonth(null);
      await loadAlbum(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setUploading(null);
    }
  };

  const openMedia = (m: MediaItem) => router.push({ pathname: '/media/[id]', params: { id: m.id } });

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <Text style={s.title}>Kỷ niệm</Text>

        <View style={s.quickRow}>
          <Card style={s.quick} onPress={() => router.push('/memory-edit')}>
            <Icon name="plus" color={colors.primary} />
            <Text style={s.quickText}>Khoảnh khắc</Text>
          </Card>
          <Card style={s.quick} onPress={() => router.push('/journal')}>
            <Text style={{ fontSize: 20 }}>📖</Text>
            <Text style={s.quickText}>Nhật ký</Text>
          </Card>
          <Card style={s.quick} onPress={() => router.push('/places')}>
            <Text style={{ fontSize: 20 }}>📍</Text>
            <Text style={s.quickText}>Bản đồ</Text>
          </Card>
        </View>

        <View style={s.tabs}>
          {(['album', 'timeline'] as const).map((k) => (
            <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => setTab(k)} style={[s.tab, tab === k && s.tabOn]}>
              <Text style={[s.tabText, tab === k && { color: colors.onPrimary }]}>{k === 'album' ? 'Album chung' : 'Dòng thời gian'}</Text>
            </Pressable>
          ))}
        </View>
        <ErrorText>{error}</ErrorText>

        {tab === 'album' ? (
          <>
            <View style={s.row}>
              <Button title="🖼️ Đăng ảnh/video" style={{ flex: 1 }} loading={uploading === 'library'} disabled={!!uploading} onPress={() => upload('library')} />
              <Button title="📷" variant="lavender" style={{ width: 64, paddingHorizontal: 0 }} loading={uploading === 'camera'} disabled={!!uploading} onPress={() => upload('camera')} />
            </View>
            <Body muted style={{ fontSize: 13 }}>Video tối đa 60 giây. Ảnh thử thách đã duyệt tự vào album.</Body>

            {months.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {[{ month: null as string | null, label: 'Tất cả' }, ...months.map((m) => ({ month: m.month, label: `${Number(m.month.slice(5))}/${m.month.slice(0, 4)} (${m.count})` }))].map((m) => (
                  <Pressable key={m.month ?? 'all'} onPress={() => setMonth(m.month)} style={[s.chip, month === m.month && s.chipOn]} accessibilityRole="button" accessibilityState={{ selected: month === m.month }}>
                    <Text style={[s.chipText, month === m.month && { color: colors.onPrimary }]}>{m.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}

            {items && items.length === 0 ? (
              <EmptyState art={<May size={120} />} title="Album còn trống" description="Đăng tấm ảnh đầu tiên của hai bạn nhé!" />
            ) : null}
            {items ? <MediaGrid items={items} onPress={openMedia} /> : <Body muted>Đang tải...</Body>}
            {nextBefore ? <Button title="Xem thêm" variant="ghost" onPress={() => loadAlbum(month, nextBefore)} /> : null}
          </>
        ) : (
          <>
            {timeline && timeline.length === 0 ? (
              <EmptyState
                art={<May size={120} />}
                title="Chưa có khoảnh khắc"
                description="Thêm khoảnh khắc đầu tiên, kể cả những ngày đã qua."
                action={<Button title="Thêm khoảnh khắc" onPress={() => router.push('/memory-edit')} />}
              />
            ) : null}
            {timeline?.map((it, i) => <TimelineRow key={`${it.type}-${i}`} item={it} />)}
            {timelineNext ? <Button title="Xem thêm" variant="ghost" onPress={() => loadTimeline(timelineNext)} /> : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function TimelineRow({ item }: { item: TimelineItem }) {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const date = formatDay(item.type === 'memory' ? item.memory.day : item.at);
  let icon = '✨', title = '', sub = '', photo: string | null = null, onPress: (() => void) | undefined;
  if (item.type === 'memory') {
    icon = '💗';
    title = item.memory.title;
    sub = item.memory.place?.name ?? item.memory.description ?? '';
    photo = item.memory.media[0]?.thumbUrl ?? null;
    onPress = () => router.push({ pathname: '/memory', params: { id: item.memory.id } });
  } else if (item.type === 'challenge') {
    icon = '🎯';
    title = `Hoàn thành: ${item.challenge.title}`;
    photo = item.challenge.photo?.thumbUrl ?? null;
    const photoId = item.challenge.photo?.id;
    onPress = photoId ? () => router.push({ pathname: '/media/[id]', params: { id: photoId } }) : undefined;
  } else {
    icon = '💌';
    title = item.letter.title ?? 'Lá thư hẹn giờ';
    sub = item.letter.fromMe ? 'Người ấy đã mở thư của bạn' : 'Bạn đã mở thư của người ấy';
    onPress = () => router.push('/letters');
  }
  return (
    <View style={s.tlRow}>
      <View style={s.tlRail}>
        <View style={[s.tlDot, { backgroundColor: item.type === 'memory' ? colors.primary : colors.lavender }]} />
        <View style={s.tlLine} />
      </View>
      <Card style={s.tlCard} onPress={onPress}>
        <Text style={s.tlDate}>{icon} {date}</Text>
        <Text style={s.tlTitle} numberOfLines={2}>{title}</Text>
        {sub ? <Text style={s.tlSub} numberOfLines={2}>{sub}</Text> : null}
        {photo ? <Image source={{ uri: photo }} style={s.tlPhoto} /> : null}
      </Card>
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { padding: 20, gap: 14, paddingBottom: 32 },
    title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: c.text },
    quickRow: { flexDirection: 'row', gap: 10 },
    quick: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 14, paddingHorizontal: 8 },
    quickText: { fontFamily: fonts.bodyBlack, fontSize: 13, color: c.text },
    tabs: { flexDirection: 'row', backgroundColor: c.surface, borderRadius: radius.pill, padding: 4, gap: 4 },
    tab: { flex: 1, paddingVertical: 10, borderRadius: radius.pill, alignItems: 'center' },
    tabOn: { backgroundColor: c.primary },
    tabText: { fontFamily: fonts.bodyBlack, fontSize: 14, color: c.text },
    row: { flexDirection: 'row', gap: 10 },
    chip: { borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: c.surface, borderWidth: 2, borderColor: c.border },
    chipOn: { backgroundColor: c.lavender, borderColor: c.lavender },
    chipText: { fontFamily: fonts.bodyBlack, fontSize: 13, color: c.text },
    tlRow: { flexDirection: 'row', gap: 10 },
    tlRail: { width: 16, alignItems: 'center' },
    tlDot: { width: 14, height: 14, borderRadius: 7, marginTop: 18 },
    tlLine: { flex: 1, width: 2, backgroundColor: c.border, marginTop: 4 },
    tlCard: { flex: 1, gap: 4 },
    tlDate: { fontFamily: fonts.bodyBlack, fontSize: 12, color: c.primary },
    tlTitle: { fontFamily: fonts.bodyBlack, fontSize: 16, color: c.text },
    tlSub: { fontFamily: fonts.body, fontSize: 13, color: c.textMuted },
    tlPhoto: { width: '100%', height: 160, borderRadius: radius.sm, marginTop: 6, backgroundColor: c.surfaceSoft },
  });
