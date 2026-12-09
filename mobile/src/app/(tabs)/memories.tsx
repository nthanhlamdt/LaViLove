/**
 * Tab Kỷ niệm (giai đoạn 4): album chung (lọc theo tháng, đăng ảnh/video ≤ 60 giây)
 * và dòng thời gian; lối vào nhật ký, bản đồ, thêm khoảnh khắc.
 */
import { useCallback, useState } from 'react';
import { Image, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Body, Button, Card, EmptyState, ErrorText } from '@/components/ui';
import { MediaGrid } from '@/components/MediaGrid';
import { May } from '@/components/Mascots';
import { Icon } from '@/components/Icon';
import { api, errorMessage, type MediaItem, type MemorySuggestion, type PlaceGroup, type TimelineItem } from '@/lib/api';
import { pickAndUploadMany, pickAndUploadMedia } from '@/lib/upload';
import { formatDay } from '@/lib/format';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

type Tab = 'album' | 'timeline';
type AlbumView = 'month' | 'places';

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
  const [uploading, setUploading] = useState<'library' | 'files' | 'camera' | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState<AlbumView>('month');
  const [place, setPlace] = useState<string | null>(null);
  const [places, setPlaces] = useState<PlaceGroup[]>([]);
  const [suggestions, setSuggestions] = useState<MemorySuggestion[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAlbum = useCallback(async (m: string | null, before?: string, pl: string | null = null) => {
    try {
      const q = new URLSearchParams();
      if (m) q.set('month', m);
      if (pl) q.set('place', pl);
      if (before) q.set('before', before);
      const [r, ms, ps, sg] = await Promise.all([
        api<{ items: MediaItem[]; nextBefore: string | null }>(`/media?${q.toString()}`),
        before ? Promise.resolve(null) : api<{ months: { month: string; count: number }[] }>('/media/months'),
        before ? Promise.resolve(null) : api<{ places: PlaceGroup[] }>('/media/places'),
        before ? Promise.resolve(null) : api<{ suggestions: MemorySuggestion[] }>('/media/suggestions'),
      ]);
      setItems((prev) => (before && prev ? [...prev, ...r.items] : r.items));
      setNextBefore(r.nextBefore);
      if (ms) setMonths(ms.months);
      if (ps) setPlaces(ps.places);
      if (sg) setSuggestions(sg.suggestions);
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
    if (tab === 'album') void loadAlbum(month, undefined, place);
    else void loadTimeline();
  }, [tab, month, place, loadAlbum, loadTimeline]));

  const onRefresh = async () => {
    setRefreshing(true);
    await (tab === 'album' ? loadAlbum(month, undefined, place) : loadTimeline());
    setRefreshing(false);
  };

  const reloadFresh = async () => {
    setMonth(null);
    setPlace(null);
    await loadAlbum(null);
  };

  /** Chụp 1 tấm */
  const shoot = async () => {
    setError(null);
    setNotice(null);
    try {
      const file = await pickAndUploadMedia({ purpose: 'couple', source: 'camera', crop: false, allowVideo: true, onUploadStart: () => setUploading('camera') });
      if (!file) return;
      await api('/media', { body: file });
      await reloadFresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setUploading(null);
    }
  };

  /** Nhập nhiều ảnh: tự nhận ngày chụp và nơi chụp */
  const importMany = async (source: 'library' | 'files') => {
    setError(null);
    setNotice(null);
    setUploading(source);
    try {
      const r = await pickAndUploadMany({ source, onProgress: (d, t) => setProgress(`Đang tải lên ${d}/${t}...`) });
      if (!r) return;
      let saved = 0;
      let detected = { withDate: 0, withPlace: 0 };
      if (r.uploaded.length) {
        const res = await api<{ items: MediaItem[]; failed: { error: string }[]; detected: { withDate: number; withPlace: number } }>('/media/batch', { body: { items: r.uploaded } });
        saved = res.items.length;
        detected = res.detected;
        r.failed.push(...res.failed.map((f) => f.error));
      }
      setNotice(
        `Đã thêm ${saved} ảnh/video · ${detected.withDate} tự nhận ngày chụp · ${detected.withPlace} có vị trí` +
        (r.failed.length ? `\n${r.failed.length} file lỗi: ${r.failed.slice(0, 2).join('; ')}` : ''),
      );
      await reloadFresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setUploading(null);
      setProgress(null);
    }
  };

  const randomMemory = async () => {
    try {
      const r = await api<{ media: MediaItem | null }>('/media/random');
      if (r.media) router.push({ pathname: '/media/[id]', params: { id: r.media.id } });
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const fromSuggestion = (sg: MemorySuggestion) =>
    router.push({
      pathname: '/memory-edit',
      params: {
        day: sg.day, mediaIds: sg.mediaIds.join(','), title: sg.placeName ? `Một ngày ở ${sg.placeName}` : '',
        placeName: sg.placeName ?? '', lat: sg.lat != null ? String(sg.lat) : '', lng: sg.lng != null ? String(sg.lng) : '',
      },
    });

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
              <Button title={Platform.OS === 'web' ? '🖼️ Tải ảnh/video lên' : '📱 Từ điện thoại'} style={{ flex: 1 }} loading={uploading === 'library'} disabled={!!uploading} onPress={() => importMany('library')} />
              {Platform.OS !== 'web' ? (
                <Button title="📷" variant="lavender" style={{ width: 64, paddingHorizontal: 0 }} loading={uploading === 'camera'} disabled={!!uploading} onPress={shoot} />
              ) : null}
            </View>
            {Platform.OS !== 'web' ? (
              <Button title="☁️ Từ Google Drive / Tệp" variant="secondary" loading={uploading === 'files'} disabled={!!uploading} onPress={() => importMany('files')} />
            ) : null}
            {progress ? <Text style={s.progress}>{progress}</Text> : null}
            {notice ? <Card style={s.notice}><Text style={s.noticeText}>✨ {notice}</Text></Card> : null}
            <Body muted style={{ fontSize: 13 }}>Chọn nhiều ảnh một lúc: app tự đọc ngày chụp và nơi chụp trong ảnh để xếp đúng chỗ. Video tối đa 60 giây.</Body>

            {suggestions.length > 0 ? (
              <>
                <Text style={s.subTitle}>✨ Gợi ý khoảnh khắc</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                  {suggestions.map((sg) => (
                    <Card key={sg.day} style={s.sugCard} onPress={() => fromSuggestion(sg)}>
                      <View style={s.sugCovers}>
                        {sg.covers.slice(0, 4).map((c, i) => <Image key={i} source={{ uri: c }} style={s.sugCover} />)}
                      </View>
                      <Text style={s.sugTitle} numberOfLines={1}>{formatDay(sg.day)}{sg.placeName ? ` · ${sg.placeName}` : ''}</Text>
                      <Text style={s.sugSub}>{sg.count} ảnh · Tạo khoảnh khắc ›</Text>
                    </Card>
                  ))}
                </ScrollView>
              </>
            ) : null}

            <View style={s.row}>
              {(['month', 'places'] as const).map((v) => (
                <Pressable key={v} onPress={() => setView(v)} style={[s.chip, view === v && s.chipOn]} accessibilityRole="tab" accessibilityState={{ selected: view === v }}>
                  <Text style={[s.chipText, view === v && { color: colors.onPrimary }]}>{v === 'month' ? '🗓️ Theo tháng' : `📍 Nơi chốn (${places.length})`}</Text>
                </Pressable>
              ))}
              <Pressable onPress={randomMemory} style={s.chip} accessibilityRole="button">
                <Text style={s.chipText}>🎲</Text>
              </Pressable>
            </View>

            {view === 'places' ? (
              places.length === 0 ? (
                <Body muted>Chưa có ảnh nào có vị trí. Nhập ảnh từ điện thoại để app tự nhận nơi chụp nhé.</Body>
              ) : (
                <View style={s.placeGrid}>
                  {places.map((p) => (
                    <Pressable key={p.name} style={s.placeCell} onPress={() => { setPlace(p.name); setMonth(null); setView('month'); }} accessibilityRole="button" accessibilityLabel={`${p.name}, ${p.count} ảnh`}>
                      <Image source={{ uri: p.coverUrl }} style={s.placeCover} />
                      <View style={s.placeShade}>
                        <Text style={s.placeName} numberOfLines={1}>{p.name}</Text>
                        <Text style={s.placeCount}>{p.count} ảnh</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              )
            ) : null}

            {view === 'month' && place ? (
              <Pressable onPress={() => setPlace(null)} style={[s.chip, s.chipOn, { alignSelf: 'flex-start' }]} accessibilityRole="button">
                <Text style={[s.chipText, { color: colors.onPrimary }]}>📍 {place}  ✕</Text>
              </Pressable>
            ) : null}

            {view === 'month' && months.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {[{ month: null as string | null, label: 'Tất cả' }, ...months.map((m) => ({ month: m.month, label: `${Number(m.month.slice(5))}/${m.month.slice(0, 4)} (${m.count})` }))].map((m) => (
                  <Pressable key={m.month ?? 'all'} onPress={() => { setMonth(m.month); setPlace(null); }} style={[s.chip, month === m.month && s.chipOn]} accessibilityRole="button" accessibilityState={{ selected: month === m.month }}>
                    <Text style={[s.chipText, month === m.month && { color: colors.onPrimary }]}>{m.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}

            {view === 'month' && items && items.length === 0 ? (
              <EmptyState art={<May size={120} />} title="Album còn trống" description="Nhập những tấm ảnh đầu tiên của hai bạn nhé!" />
            ) : null}
            {view === 'month' ? (items ? <MediaGrid items={items} onPress={openMedia} /> : <Body muted>Đang tải...</Body>) : null}
            {view === 'month' && nextBefore ? <Button title="Xem thêm" variant="ghost" onPress={() => loadAlbum(month, nextBefore, place)} /> : null}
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
    progress: { fontFamily: fonts.bodyBlack, fontSize: 14, color: c.lavender, textAlign: 'center' },
    notice: { backgroundColor: c.surfaceSoft },
    noticeText: { fontFamily: fonts.bodySemi, fontSize: 14, color: c.text, lineHeight: 20 },
    subTitle: { fontFamily: fonts.display, fontSize: 18, color: c.text },
    sugCard: { width: 190, gap: 6, padding: 10 },
    sugCovers: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, borderRadius: radius.sm, overflow: 'hidden' },
    sugCover: { width: 83, height: 60, backgroundColor: c.surfaceSoft },
    sugTitle: { fontFamily: fonts.bodyBlack, fontSize: 14, color: c.text },
    sugSub: { fontFamily: fonts.bodySemi, fontSize: 12, color: c.primary },
    placeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    placeCell: { width: '48%', aspectRatio: 1.2, borderRadius: radius.md, overflow: 'hidden', backgroundColor: c.surfaceSoft },
    placeCover: { width: '100%', height: '100%' },
    placeShade: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 10, backgroundColor: 'rgba(0,0,0,0.45)' },
    placeName: { fontFamily: fonts.bodyBlack, fontSize: 15, color: '#fff' },
    placeCount: { fontFamily: fonts.bodySemi, fontSize: 12, color: '#fff' },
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
