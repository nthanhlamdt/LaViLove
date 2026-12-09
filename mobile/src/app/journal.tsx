/** Nhật ký tình yêu (bước 4.4): danh sách bài viết của cả hai, đọc trọn bài, viết/sửa bài */
import { useCallback, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Body, Button, Card, EmptyState, ErrorText, Header, Screen, TextField } from '@/components/ui';
import { May } from '@/components/Mascots';
import { useSession } from '@/lib/session';
import { api, errorMessage, type JournalEntry } from '@/lib/api';
import { pickAndUploadPhoto, type UploadedMedia } from '@/lib/upload';
import { confirmDelete } from '@/lib/confirm';
import { formatDateTime } from '@/lib/format';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles } from '@/theme/theme';

type Mode = { kind: 'list' } | { kind: 'read'; entry: JournalEntry } | { kind: 'write'; entry?: JournalEntry };

export default function Journal() {
  const s = useStyles(makeStyles);
  const { me } = useSession();
  const params = useLocalSearchParams<{ id?: string }>();
  const [mode, setMode] = useState<Mode>({ kind: 'list' });
  const [items, setItems] = useState<JournalEntry[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [photos, setPhotos] = useState<UploadedMedia[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (before?: string) => {
    try {
      const r = await api<{ items: JournalEntry[]; nextBefore: string | null }>(`/journal${before ? `?before=${encodeURIComponent(before)}` : ''}`);
      setItems((p) => (before && p ? [...p, ...r.items] : r.items));
      setNext(r.nextBefore);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  const open = useCallback(async (id: string) => {
    setError(null);
    try {
      setMode({ kind: 'read', entry: (await api<{ entry: JournalEntry }>(`/journal/${id}`)).entry });
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void load();
    if (params.id) void open(params.id);
  }, [load, open, params.id]));

  const startWrite = (entry?: JournalEntry) => {
    setTitle(entry?.title ?? '');
    setBody(entry?.body ?? '');
    setPhotos([]);
    setError(null);
    setMode({ kind: 'write', entry });
  };

  const addPhoto = async () => {
    setError(null);
    try {
      const p = await pickAndUploadPhoto({ purpose: 'couple', crop: false, onUploadStart: () => setBusy(true) });
      if (p) setPhotos((x) => [...x, p]);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (mode.kind !== 'write') return;
    setError(null);
    if (!title.trim() || !body.trim()) return setError('Hãy viết tiêu đề và nội dung');
    setBusy(true);
    try {
      const r = mode.entry
        ? await api<{ entry: JournalEntry }>(`/journal/${mode.entry.id}`, { method: 'PATCH', body: { title: title.trim(), body: body.trim() } })
        : await api<{ entry: JournalEntry }>('/journal', { body: { title: title.trim(), body: body.trim(), photos } });
      setMode({ kind: 'read', entry: r.entry });
      void load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (e: JournalEntry) => {
    if (!(await confirmDelete(`Xoá bài "${e.title}"?`))) return;
    try {
      await api(`/journal/${e.id}`, { method: 'DELETE' });
      setMode({ kind: 'list' });
      void load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const author = (e: JournalEntry) => (e.mine ? 'Bạn' : me?.partner?.displayName ?? 'Người ấy');

  if (mode.kind === 'write') {
    return (
      <Screen>
        <Header title={mode.entry ? 'Sửa bài viết' : 'Viết nhật ký'} onBack={() => setMode(mode.entry ? { kind: 'read', entry: mode.entry } : { kind: 'list' })} />
        <TextField label="Tiêu đề" value={title} onChangeText={setTitle} maxLength={120} placeholder="VD: Chuyến đi đầu tiên" />
        <TextField label="Nội dung" value={body} onChangeText={setBody} multiline maxLength={20000} placeholder="Hôm nay..." style={{ minHeight: 260, paddingTop: 14, textAlignVertical: 'top' }} />
        {!mode.entry ? (
          <>
            {photos.length ? (
              <View style={s.photos}>{photos.map((p) => <Image key={p.publicId} source={{ uri: p.url }} style={s.photo} />)}</View>
            ) : null}
            {photos.length < 5 ? <Button title="🖼️ Thêm ảnh" variant="secondary" loading={busy} onPress={addPhoto} /> : null}
          </>
        ) : null}
        <ErrorText>{error}</ErrorText>
        <Button title="Lưu bài viết" loading={busy} onPress={save} />
      </Screen>
    );
  }

  if (mode.kind === 'read') {
    const e = mode.entry;
    return (
      <Screen>
        <Header title="Nhật ký" onBack={() => setMode({ kind: 'list' })} />
        <Text style={s.meta}>{author(e)} · {formatDateTime(e.createdAt)}</Text>
        <Text style={s.readTitle}>{e.title}</Text>
        {e.media.map((m) => (
          <Image key={m.id} source={{ uri: m.url }} style={[s.big, m.width && m.height ? { aspectRatio: m.width / m.height } : null]} resizeMode="cover" />
        ))}
        <Text style={s.readBody}>{e.body}</Text>
        <ErrorText>{error}</ErrorText>
        {e.mine ? (
          <>
            <Button title="Sửa bài" variant="secondary" onPress={() => startWrite(e)} />
            <Button title="Xoá bài" variant="danger" onPress={() => remove(e)} />
          </>
        ) : null}
      </Screen>
    );
  }

  return (
    <Screen>
      <Header title="Nhật ký tình yêu" />
      <Button title="✍️ Viết bài mới" onPress={() => startWrite()} />
      <ErrorText>{error}</ErrorText>
      {items && items.length === 0 ? (
        <EmptyState art={<May size={120} />} title="Chưa có bài nào" description="Viết lại một ngày đáng nhớ của hai bạn nhé." />
      ) : null}
      {!items ? <Body muted>Đang tải...</Body> : null}
      {items?.map((e) => (
        <Card key={e.id} onPress={() => open(e.id)} style={{ gap: 6 }}>
          <Text style={s.meta}>{author(e)} · {formatDateTime(e.createdAt)}</Text>
          <Text style={s.title}>{e.title}</Text>
          {e.media[0] ? <Image source={{ uri: e.media[0].thumbUrl }} style={s.cover} /> : null}
          <Text style={s.excerpt} numberOfLines={3}>{e.body}{e.truncated ? '…' : ''}</Text>
        </Card>
      ))}
      {next ? <Button title="Xem thêm" variant="ghost" onPress={() => load(next)} /> : null}
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    meta: { fontFamily: fonts.bodyBlack, fontSize: 12, color: c.primary },
    title: { fontFamily: fonts.bodyBlack, fontSize: 18, color: c.text },
    excerpt: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: c.textMuted },
    cover: { width: '100%', height: 150, borderRadius: radius.sm, backgroundColor: c.surfaceSoft },
    readTitle: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: c.text },
    readBody: { fontFamily: fonts.body, fontSize: 16, lineHeight: 26, color: c.text },
    big: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md, backgroundColor: c.surfaceSoft },
    photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    photo: { width: 78, height: 78, borderRadius: radius.sm },
  });
