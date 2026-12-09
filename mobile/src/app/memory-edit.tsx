/**
 * Thêm / sửa khoảnh khắc (bước 4.3, 4.5): tiêu đề, ngày (có thể là ngày cũ), mô tả,
 * ảnh/video, địa điểm (tên + ghim trên bản đồ hoặc vị trí hiện tại).
 */
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { goBack } from '@/lib/nav';
import * as Location from 'expo-location';
import { Body, Button, Card, DateField, ErrorText, Header, Screen, TextField } from '@/components/ui';
import { MapPicker } from '@/components/map/MapPicker';
import type { LatLng } from '@/components/map/types';
import { api, errorMessage, type MediaItem, type MemoryItem } from '@/lib/api';
import { pickAndUploadMedia, type UploadedMedia } from '@/lib/upload';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

/** Date (giờ trên máy) → "YYYY-MM-DD" */
function toDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

type Thumb = { key: string; uri: string; isVideo: boolean; existingId?: string; albumId?: string; upload?: UploadedMedia };

export default function MemoryEdit() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const params = useLocalSearchParams<{
    id?: string; day?: string; title?: string; mediaIds?: string; placeName?: string; lat?: string; lng?: string; wishlistItemId?: string;
  }>();
  const { id } = params;
  const [loaded, setLoaded] = useState(!id);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState<Date | null>(new Date());
  const [description, setDescription] = useState('');
  const [placeName, setPlaceName] = useState('');
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [thumbs, setThumbs] = useState<Thumb[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [busy, setBusy] = useState<'upload' | 'locate' | 'save' | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Tạo từ gợi ý album / từ mục "muốn làm": điền sẵn ngày, tên, ảnh, địa điểm
  useEffect(() => {
    if (id) return;
    if (params.title) setTitle(params.title);
    if (params.day) {
      const [y, mo, d] = params.day.split('-').map(Number);
      setDate(new Date(y, mo - 1, d));
    }
    if (params.placeName) setPlaceName(params.placeName);
    if (params.lat && params.lng) setCoords({ lat: Number(params.lat), lng: Number(params.lng) });
    const ids = params.mediaIds?.split(',').filter(Boolean) ?? [];
    if (ids.length) {
      Promise.all(ids.map((mid) => api<{ media: MediaItem }>(`/media/${mid}`).then((r) => r.media).catch(() => null)))
        .then((list) => setThumbs(list.filter((m): m is MediaItem => m !== null).map((m) => ({ key: m.id, uri: m.thumbUrl, isVideo: m.kind === 'video', albumId: m.id }))));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sửa: điền sẵn dữ liệu cũ
  useEffect(() => {
    if (!id) return;
    api<{ memory: MemoryItem }>(`/memories/${id}`)
      .then(({ memory: m }) => {
        setTitle(m.title);
        const [y, mo, d] = m.day.split('-').map(Number);
        setDate(new Date(y, mo - 1, d));
        setDescription(m.description ?? '');
        setPlaceName(m.place?.name ?? '');
        if (m.place?.lat != null && m.place?.lng != null) setCoords({ lat: m.place.lat, lng: m.place.lng });
        setThumbs(m.media.map((x: MediaItem) => ({ key: x.id, uri: x.thumbUrl, isVideo: x.kind === 'video', existingId: x.id })));
        setLoaded(true);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [id]);

  const addMedia = async () => {
    setError(null);
    if (thumbs.length >= 10) return setError('Tối đa 10 ảnh/video mỗi khoảnh khắc');
    try {
      const f = await pickAndUploadMedia({ purpose: 'couple', crop: false, allowVideo: true, onUploadStart: () => setBusy('upload') });
      if (f) {
        const uri = f.kind === 'video' ? f.url.replace('/upload/', '/upload/so_0,c_fill,w_200,h_200/').replace(/\.[a-z0-9]+$/i, '.jpg') : f.url;
        setThumbs((t) => [...t, { key: f.publicId, uri, isVideo: f.kind === 'video', upload: f }]);
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const removeThumb = (t: Thumb) => {
    setThumbs((list) => list.filter((x) => x.key !== t.key));
    if (t.existingId) setRemoved((r) => [...r, t.existingId!]);
  };

  const useCurrentLocation = async () => {
    setError(null);
    setBusy('locate');
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return setError('Bạn cần cho phép app biết vị trí');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setCoords(c);
      // Gợi ý tên địa điểm nếu chưa nhập
      if (!placeName.trim()) {
        const [addr] = await Location.reverseGeocodeAsync({ latitude: c.lat, longitude: c.lng }).catch(() => []);
        const name = [addr?.name, addr?.district ?? addr?.subregion, addr?.city ?? addr?.region].filter(Boolean).join(', ');
        if (name) setPlaceName(name.slice(0, 120));
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setError(null);
    if (!title.trim()) return setError('Hãy đặt tiêu đề cho khoảnh khắc');
    if (!date) return setError('Ngày chưa hợp lệ');
    if (date > new Date()) return setError('Ngày không thể ở tương lai');
    setBusy('save');
    try {
      const place = placeName.trim() || coords ? { name: placeName.trim() || null, lat: coords?.lat ?? null, lng: coords?.lng ?? null } : null;
      const photos = thumbs.filter((t) => t.upload).map((t) => t.upload!);
      const mediaIds = thumbs.filter((t) => t.albumId).map((t) => t.albumId!);
      const body = {
        title: title.trim(), day: toDay(date), description: description.trim() || null, place, photos,
        ...(mediaIds.length ? { mediaIds } : {}),
        ...(params.wishlistItemId ? { wishlistItemId: params.wishlistItemId } : {}),
      };
      if (id) {
        await api(`/memories/${id}`, { method: 'PATCH', body: { ...body, removeMediaIds: removed } });
        goBack();
      } else {
        const r = await api<{ memory: MemoryItem }>('/memories', { body });
        router.replace({ pathname: '/memory', params: { id: r.memory.id } });
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  if (!loaded) {
    return (
      <Screen>
        <Header title="Sửa khoảnh khắc" />
        <ErrorText>{error}</ErrorText>
        {!error ? <Body muted>Đang tải...</Body> : null}
      </Screen>
    );
  }

  return (
    <Screen>
      <Header title={id ? 'Sửa khoảnh khắc' : 'Thêm khoảnh khắc'} />
      <TextField label="Tiêu đề" value={title} onChangeText={setTitle} placeholder="VD: Lần đầu đi Đà Lạt" maxLength={80} />
      <DateField key={loaded ? 'loaded' : 'loading'} label="Ngày" value={date} onChange={setDate} />
      <TextField label="Kể thêm (không bắt buộc)" value={description} onChangeText={setDescription} multiline maxLength={2000} placeholder="Hôm đó có gì đặc biệt?" style={{ minHeight: 90, paddingTop: 14, textAlignVertical: 'top' }} />

      <Text style={s.label}>Ảnh / video ({thumbs.length}/10)</Text>
      <View style={s.thumbs}>
        {thumbs.map((t) => (
          <View key={t.key} style={s.thumb}>
            <Image source={{ uri: t.uri }} style={s.thumbImg} />
            {t.isVideo ? <Text style={s.play}>▶</Text> : null}
            <Pressable style={s.x} onPress={() => removeThumb(t)} accessibilityLabel="Bỏ ảnh này" hitSlop={8}>
              <Text style={s.xText}>✕</Text>
            </Pressable>
          </View>
        ))}
        <Pressable style={[s.thumb, s.add]} onPress={addMedia} disabled={busy === 'upload'} accessibilityRole="button" accessibilityLabel="Thêm ảnh hoặc video">
          <Text style={s.addText}>{busy === 'upload' ? '...' : '+'}</Text>
        </Pressable>
      </View>

      <Card style={{ gap: 10 }}>
        <Text style={s.label}>Địa điểm (không bắt buộc)</Text>
        <TextField label="Tên nơi" value={placeName} onChangeText={setPlaceName} placeholder="VD: Hồ Xuân Hương" maxLength={120} />
        <MapPicker value={coords} onChange={setCoords} />
        <Text style={s.hint}>Chạm lên bản đồ để cắm ghim. Khoảnh khắc có ghim sẽ hiện trên bản đồ nơi đã đi.</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="📍 Vị trí hiện tại" variant="secondary" style={{ flex: 1 }} loading={busy === 'locate'} onPress={useCurrentLocation} />
          {coords ? <Button title="Bỏ ghim" variant="ghost" onPress={() => setCoords(null)} /> : null}
        </View>
      </Card>

      <ErrorText>{error}</ErrorText>
      <Button title={id ? 'Lưu thay đổi' : 'Lưu khoảnh khắc'} onPress={save} loading={busy === 'save'} disabled={busy === 'upload'} />
      <Text style={[s.hint, { color: colors.textMuted }]}>Chỉ bạn sửa hoặc xoá được khoảnh khắc mình tạo.</Text>
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    label: { fontFamily: fonts.bodyBlack, fontSize: 14, color: c.text },
    hint: { fontFamily: fonts.body, fontSize: 12, color: c.textMuted },
    thumbs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    thumb: { width: 78, height: 78, borderRadius: radius.sm, overflow: 'hidden' },
    thumbImg: { width: '100%', height: '100%', backgroundColor: c.surfaceSoft },
    play: { position: 'absolute', left: 6, bottom: 4, color: '#fff', fontSize: 16 },
    x: { position: 'absolute', right: 4, top: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
    xText: { color: '#fff', fontSize: 12, fontFamily: fonts.bodyBlack },
    add: { borderWidth: 2, borderStyle: 'dashed', borderColor: c.lilac, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface },
    addText: { fontFamily: fonts.display, fontSize: 30, color: c.lavender },
  });
