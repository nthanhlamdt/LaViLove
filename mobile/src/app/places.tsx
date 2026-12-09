/** Bản đồ nơi đã đi (bước 4.5): ghim mọi khoảnh khắc có địa điểm */
import { useCallback, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Body, Button, Card, EmptyState, ErrorText, Header, Screen } from '@/components/ui';
import { PlacesMap } from '@/components/map/PlacesMap';
import { May } from '@/components/Mascots';
import { api, errorMessage, type MemoryItem } from '@/lib/api';
import { formatDay } from '@/lib/format';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles } from '@/theme/theme';

export default function Places() {
  const s = useStyles(makeStyles);
  const [places, setPlaces] = useState<MemoryItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    api<{ places: MemoryItem[] }>('/memories/places').then((r) => setPlaces(r.places)).catch((e) => setError(errorMessage(e)));
  }, []));

  const openMemory = (id: string) => router.push({ pathname: '/memory', params: { id } });

  return (
    <Screen>
      <Header title="Nơi đã đi cùng nhau" />
      <ErrorText>{error}</ErrorText>
      {!places ? <Body muted>Đang tải...</Body> : places.length === 0 ? (
        <EmptyState
          art={<May size={120} />}
          title="Chưa có ghim nào"
          description="Thêm địa điểm khi tạo khoảnh khắc để cắm ghim lên bản đồ."
          action={<Button title="Thêm khoảnh khắc" onPress={() => router.push('/memory-edit')} />}
        />
      ) : (
        <>
          <Text style={s.count}>{places.length} nơi đã đi 📍</Text>
          <PlacesMap
            pins={places.map((p) => ({ id: p.id, title: p.place?.name ?? p.title, subtitle: `${p.title} · ${formatDay(p.day)}`, lat: p.place!.lat!, lng: p.place!.lng! }))}
            onPressPin={openMemory}
          />
          {places.map((p) => (
            <Card key={p.id} onPress={() => openMemory(p.id)} style={s.row}>
              {p.media[0] ? <Image source={{ uri: p.media[0].thumbUrl }} style={s.thumb} /> : <Text style={{ fontSize: 28 }}>📍</Text>}
              <View style={{ flex: 1 }}>
                <Text style={s.name} numberOfLines={1}>{p.place?.name ?? p.title}</Text>
                <Text style={s.sub} numberOfLines={1}>{p.title} · {formatDay(p.day)}</Text>
              </View>
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    count: { fontFamily: fonts.bodyBlack, fontSize: 15, color: c.primary },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    thumb: { width: 52, height: 52, borderRadius: radius.sm },
    name: { fontFamily: fonts.bodyBlack, fontSize: 15, color: c.text },
    sub: { fontFamily: fonts.body, fontSize: 13, color: c.textMuted },
  });
