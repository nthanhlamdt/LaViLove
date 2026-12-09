/** Trang chủ (bước 1.6): ảnh đôi, số ngày yêu, kỷ niệm sắp tới */
import { useCallback, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Avatar, Button, Card, EmptyState } from '@/components/ui';
import { Bong, Heart, May, Sparkle } from '@/components/Mascots';
import { Icon, type IconName } from '@/components/Icon';
import { useSession } from '@/lib/session';
import type { UpcomingEvent } from '@/lib/api';
import { formatDay } from '@/lib/format';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

const EVENT_ICON: Record<UpcomingEvent['kind'], IconName> = {
  milestone: 'flag',
  anniversary_year: 'heart',
  birthday: 'heart',
  custom: 'calendar',
};

export default function Home() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const { me, refresh } = useSession();
  const [refreshing, setRefreshing] = useState(false);

  // Mỗi lần quay lại trang chủ thì tải lại cho mới
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  if (!me?.couple) return null;
  const { user, partner, couple } = me;
  const names = couple.nickname || `${user.displayName} & ${partner?.displayName ?? 'người ấy'}`;

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Thanh trên: tên cặp + nút cài đặt */}
        <View style={s.topRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.hello}>Chào {user.displayName} 👋</Text>
            <Text style={s.names} numberOfLines={1}>{names}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Hồ sơ và cài đặt" onPress={() => router.push('/settings')}>
            <Avatar uri={user.avatarUrl} size={48} fallback={<Bong size={40} />} />
          </Pressable>
        </View>

        {/* Thẻ ảnh đôi + số ngày yêu */}
        <View style={s.hero}>
          {couple.coverPhotoUrl ? (
            <Image source={{ uri: couple.coverPhotoUrl }} style={StyleSheet.absoluteFill} accessibilityLabel="Ảnh đôi" />
          ) : (
            <View style={s.heroArt}>
              <Bong size={92} />
              <View style={{ marginLeft: -14 }}><May size={86} /></View>
            </View>
          )}
          <View style={[s.heroOverlay, couple.coverPhotoUrl && s.heroOverlayPhoto]}>
            <View style={s.avatars}>
              <Avatar uri={user.avatarUrl} size={44} fallback={<Bong size={36} />} />
              <View style={s.heartBubble}><Heart size={18} /></View>
              <Avatar uri={partner?.avatarUrl} size={44} fallback={<May size={36} />} />
            </View>
            {couple.daysTogether ? (
              <>
                <Text style={[s.daysBig, couple.coverPhotoUrl && { color: '#fff' }]}>{couple.daysTogether}</Text>
                <Text style={[s.daysLabel, couple.coverPhotoUrl && { color: '#fff' }]}>ngày bên nhau</Text>
              </>
            ) : (
              <Button title="Nhập ngày bắt đầu yêu" variant="lavender" onPress={() => router.push('/couple-setup')} />
            )}
          </View>
        </View>

        {/* Kỷ niệm sắp tới */}
        <View style={s.sectionRow}>
          <Text style={s.sectionTitle}>Sắp tới</Text>
          <Button title="Ngày kỷ niệm" variant="ghost" onPress={() => router.push('/anniversaries')} />
        </View>

        {couple.upcoming.length === 0 ? (
          <Card>
            <EmptyState
              art={<Sparkle size={64} />}
              title="Chưa có ngày nào"
              description="Thêm ngày bắt đầu yêu, sinh nhật hoặc một ngày đặc biệt để app nhắc hai bạn."
              action={<Button title="Thêm ngày kỷ niệm" onPress={() => router.push('/anniversaries')} />}
            />
          </Card>
        ) : (
          couple.upcoming.map((e, i) => (
            <Card key={`${e.kind}-${e.date}-${i}`} style={s.eventRow}>
              <View style={[s.eventIcon, { backgroundColor: i % 2 ? colors.lilac : colors.blush }]}>
                {e.kind === 'birthday' ? <Sparkle size={22} /> : <Icon name={EVENT_ICON[e.kind]} color={colors.primary} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.eventTitle} numberOfLines={1}>{e.title}</Text>
                <Text style={s.eventDate}>{formatDay(e.date)}</Text>
              </View>
              <View style={s.pill}>
                <Text style={s.pillText} numberOfLines={1}>{e.daysLeft === 0 ? 'Hôm nay!' : `còn ${e.daysLeft} ngày`}</Text>
              </View>
            </Card>
          ))
        )}

        {/* Lối tắt */}
        <View style={s.quickRow}>
          <Card style={s.quick} onPress={() => router.push('/couple-setup')}>
            <Icon name="camera" color={colors.lavender} />
            <Text style={s.quickText}>Thông tin cặp đôi</Text>
          </Card>
          <Card style={s.quick} onPress={() => router.push('/settings')}>
            <Icon name="settings" color={colors.lavender} />
            <Text style={s.quickText}>Cài đặt</Text>
          </Card>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { padding: 20, gap: 14, paddingBottom: 32 },
    topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    hello: { fontFamily: fonts.bodyBold, fontSize: 15, color: c.textMuted },
    names: { fontFamily: fonts.display, fontSize: 26, color: c.text },
    hero: { height: 260, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: c.blushSoft },
    heroArt: { position: 'absolute', top: 18, alignSelf: 'center', flexDirection: 'row', alignItems: 'flex-end', opacity: 0.9 },
    heroOverlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', padding: 18, gap: 2 },
    heroOverlayPhoto: { backgroundColor: 'rgba(58,36,64,0.35)' },
    avatars: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
    heartBubble: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', marginHorizontal: -6, zIndex: 1 },
    daysBig: { fontFamily: fonts.display, fontSize: 48, lineHeight: 54, color: c.primary },
    daysLabel: { fontFamily: fonts.bodyBlack, fontSize: 15, color: c.text },
    sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    sectionTitle: { fontFamily: fonts.display, fontSize: 22, color: c.text },
    eventRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
    eventIcon: { width: 44, height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
    eventTitle: { fontFamily: fonts.bodyBlack, fontSize: 16, color: c.text },
    eventDate: { fontFamily: fonts.bodySemi, fontSize: 13, color: c.textMuted },
    pill: { backgroundColor: c.butter, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6, flexShrink: 0 },
    pillText: { fontFamily: fonts.bodyBlack, fontSize: 13, color: c.text },
    quickRow: { flexDirection: 'row', gap: 12 },
    quick: { flex: 1, alignItems: 'flex-start', gap: 8 },
    quickText: { fontFamily: fonts.bodyBlack, fontSize: 15, color: c.text },
  });
