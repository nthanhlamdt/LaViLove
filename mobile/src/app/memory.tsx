/** Chi tiết một khoảnh khắc (bước 4.3): ảnh, mô tả, địa điểm. Chỉ người tạo được sửa/xoá. */
import { useCallback, useState } from 'react';
import { Linking, StyleSheet, Text } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { goBack } from '@/lib/nav';
import { Body, Button, Card, ErrorText, Header, IconButton, Screen } from '@/components/ui';
import { MediaGrid } from '@/components/MediaGrid';
import { PlacesMap } from '@/components/map/PlacesMap';
import { Icon } from '@/components/Icon';
import { useSession } from '@/lib/session';
import { api, errorMessage, type MemoryItem } from '@/lib/api';
import { confirmDelete } from '@/lib/confirm';
import { formatDay } from '@/lib/format';
import { fonts, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

export default function MemoryDetail() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const { me } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [m, setM] = useState<MemoryItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setM((await api<{ memory: MemoryItem }>(`/memories/${id}`)).memory);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const remove = async () => {
    if (!m || !(await confirmDelete(`Xoá khoảnh khắc "${m.title}"? Ảnh vẫn giữ trong album.`))) return;
    try {
      await api(`/memories/${m.id}`, { method: 'DELETE' });
      goBack();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const hasCoords = m?.place?.lat != null && m?.place?.lng != null;

  return (
    <Screen>
      <Header
        title="Khoảnh khắc"
        right={m?.mine ? (
          <IconButton label="Sửa khoảnh khắc" onPress={() => router.push({ pathname: '/memory-edit', params: { id: m.id } })}>
            <Icon name="settings" color={colors.lavender} size={20} />
          </IconButton>
        ) : undefined}
      />
      <ErrorText>{error}</ErrorText>
      {!m ? <Body muted>Đang tải...</Body> : (
        <>
          <Text style={s.date}>{formatDay(m.day)} · {m.mine ? 'Bạn' : me?.partner?.displayName ?? 'Người ấy'} thêm</Text>
          <Text style={s.title}>{m.title}</Text>
          {m.description ? <Body>{m.description}</Body> : null}
          {m.media.length ? <MediaGrid items={m.media} columns={m.media.length === 1 ? 1 : 3} onPress={(x) => router.push({ pathname: '/media/[id]', params: { id: x.id } })} /> : null}
          {m.place ? (
            <Card style={{ gap: 8 }}>
              <Text style={s.place}>📍 {m.place.name ?? 'Địa điểm đã ghim'}</Text>
              {hasCoords ? (
                <>
                  <PlacesMap height={200} pins={[{ id: m.id, title: m.place.name ?? m.title, lat: m.place.lat!, lng: m.place.lng! }]} />
                  <Button title="Mở bằng Google Maps" variant="ghost" onPress={() => Linking.openURL(`https://www.google.com/maps?q=${m.place!.lat},${m.place!.lng}`)} />
                </>
              ) : null}
            </Card>
          ) : null}
          {m.mine ? <Button title="Xoá khoảnh khắc" variant="danger" onPress={remove} /> : null}
        </>
      )}
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    date: { fontFamily: fonts.bodyBlack, fontSize: 13, color: c.primary },
    title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: c.text },
    place: { fontFamily: fonts.bodyBlack, fontSize: 15, color: c.text },
  });
