/**
 * Xem ảnh/video (bước 4.1, 4.2): thả tim, bình luận.
 * Chỉ người đăng thấy nút sửa chú thích và xoá (máy chủ cũng chặn).
 */
import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { goBack } from '@/lib/nav';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Body, Button, Card, ErrorText, Header, IconButton, Screen, TextField } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useSession } from '@/lib/session';
import { api, errorMessage, type MediaItem } from '@/lib/api';
import { confirmDelete } from '@/lib/confirm';
import { saveToPhone } from '@/lib/download';
import { formatDay, timeAgo } from '@/lib/format';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

const ORIGIN: Record<MediaItem['origin'], string> = {
  album: 'Album', challenge: 'Ảnh thử thách', memory: 'Khoảnh khắc', journal: 'Nhật ký', avatar: 'Ảnh đại diện',
};

function Video({ item }: { item: MediaItem }) {
  const player = useVideoPlayer(item.url, (p) => { p.loop = false; });
  const ratio = item.width && item.height ? item.width / item.height : 16 / 9;
  return (
    <VideoView
      player={player}
      style={{ width: '100%', aspectRatio: Math.min(Math.max(ratio, 0.56), 1.8), borderRadius: radius.md, backgroundColor: '#000' }}
      nativeControls
      contentFit="contain"
      fullscreenOptions={{ enable: true }}
    />
  );
}

export default function MediaViewer() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const { me } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [m, setM] = useState<MediaItem | null>(null);
  const [comment, setComment] = useState('');
  const [editing, setEditing] = useState(false);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setM((await api<{ media: MediaItem }>(`/media/${id}`)).media);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  const run = async (fn: () => Promise<{ media: MediaItem }>) => {
    setError(null);
    setBusy(true);
    try {
      setM((await fn()).media);
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!m || !(await confirmDelete(m.kind === 'video' ? 'Xoá video này?' : 'Xoá ảnh này?'))) return;
    try {
      await api(`/media/${m.id}`, { method: 'DELETE' });
      goBack();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const download = async () => {
    if (!m) return;
    setError(null);
    setSaving(true);
    try {
      await saveToPhone(m.url);
      setSaved(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const nameOf = (userId: string) => (userId === me?.user.id ? 'Bạn' : me?.partner?.displayName ?? 'Người ấy');

  return (
    <Screen>
      <Header
        title={m ? ORIGIN[m.origin] : ''}
        right={m?.mine ? (
          <IconButton label="Xoá" onPress={remove}><Icon name="trash" color={colors.danger} size={20} /></IconButton>
        ) : undefined}
      />
      <ErrorText>{error}</ErrorText>
      {!m ? <Body muted>Đang tải...</Body> : (
        <>
          {m.kind === 'video' ? <Video item={m} /> : (
            <Image
              source={{ uri: m.url }}
              style={{ width: '100%', aspectRatio: m.width && m.height ? Math.min(Math.max(m.width / m.height, 0.6), 1.8) : 1, borderRadius: radius.md }}
              resizeMode="contain"
              accessibilityLabel={m.caption ?? 'Ảnh'}
            />
          )}

          <View style={s.metaRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={m.likedByMe ? 'Bỏ tim' : 'Thả tim'}
              onPress={() => run(() => api(`/media/${m.id}/like`, { body: {} }))}
              style={[s.like, m.likedByMe && { backgroundColor: colors.primary }]}
            >
              <Text style={[s.likeText, m.likedByMe && { color: colors.onPrimary }]}>{m.likedByMe ? '♥' : '♡'} {m.likeCount}</Text>
            </Pressable>
            <Text style={s.meta}>{nameOf(m.uploadedBy)} đăng · chụp {formatDay(m.takenAt)}</Text>
          </View>
          {m.place?.name ? <Text style={s.meta}>📍 {m.place.name}</Text> : null}
          <Button title={saved ? 'Đã lưu vào máy ✅' : '⬇️ Lưu về máy'} variant="ghost" loading={saving} disabled={saved} onPress={download} />

          {editing ? (
            <Card>
              <TextField label="Chú thích" value={caption} onChangeText={setCaption} maxLength={300} placeholder="Viết gì đó về khoảnh khắc này..." />
              <Button title="Lưu" loading={busy} onPress={async () => { if (await run(() => api(`/media/${m.id}`, { method: 'PATCH', body: { caption: caption.trim() || null } }))) setEditing(false); }} />
              <Button title="Huỷ" variant="ghost" onPress={() => setEditing(false)} />
            </Card>
          ) : (
            <Pressable disabled={!m.mine} onPress={() => { setCaption(m.caption ?? ''); setEditing(true); }} accessibilityRole={m.mine ? 'button' : undefined}>
              <Text style={[s.caption, !m.caption && { color: colors.textMuted }]}>
                {m.caption ?? (m.mine ? 'Chạm để thêm chú thích ✏️' : '')}
              </Text>
            </Pressable>
          )}

          <Text style={s.section}>Bình luận ({m.comments?.length ?? 0})</Text>
          {m.comments?.map((c) => (
            <View key={c.id} style={[s.comment, c.mine ? s.commentMine : null]}>
              <View style={{ flex: 1 }}>
                <Text style={s.commentName}>{nameOf(c.userId)} · {timeAgo(c.createdAt)}</Text>
                <Text style={s.commentText}>{c.text}</Text>
              </View>
              {c.mine ? (
                <Pressable hitSlop={10} accessibilityLabel="Xoá bình luận" onPress={() => run(() => api(`/media/${m.id}/comments/${c.id}`, { method: 'DELETE' }))}>
                  <Icon name="trash" color={colors.textMuted} size={16} />
                </Pressable>
              ) : null}
            </View>
          ))}
          <TextField label="Viết bình luận" value={comment} onChangeText={setComment} maxLength={500} placeholder="Dễ thương quá..." />
          <Button
            title="Gửi bình luận"
            variant="lavender"
            loading={busy}
            disabled={!comment.trim()}
            onPress={async () => { if (await run(() => api(`/media/${m.id}/comments`, { body: { text: comment.trim() } }))) setComment(''); }}
          />
        </>
      )}
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    like: { borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: c.blushSoft },
    likeText: { fontFamily: fonts.bodyBlack, fontSize: 16, color: c.primary },
    meta: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 13, color: c.textMuted },
    caption: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 23, color: c.text },
    section: { fontFamily: fonts.display, fontSize: 20, color: c.text },
    comment: { flexDirection: 'row', gap: 10, backgroundColor: c.surface, borderRadius: radius.md, padding: 12 },
    commentMine: { backgroundColor: c.blushSoft },
    commentName: { fontFamily: fonts.bodyBlack, fontSize: 12, color: c.textMuted },
    commentText: { fontFamily: fonts.bodySemi, fontSize: 15, color: c.text },
  });
