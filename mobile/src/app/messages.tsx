/**
 * Lời yêu thương, chào sáng/tối (bước 2.5).
 * Mở màn này thì mọi lời nhắn của người ấy được đánh dấu "đã xem".
 */
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, EmptyState, ErrorText, Header, Screen, TextField } from '@/components/ui';
import { May } from '@/components/Mascots';
import { useSession } from '@/lib/session';
import { api, errorMessage, type LoveMessage, type MessageKind } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles } from '@/theme/theme';

const TEMPLATES = [
  'Nhớ em/anh quá 🥺',
  'Hôm nay cố lên nha, thương lắm 💪',
  'Ăn uống đầy đủ chưa đó?',
  'Cảm ơn vì luôn ở bên mình 💞',
  'Tối nay gặp nhau không?',
];

const KIND_LABEL: Record<MessageKind, string> = {
  love: '💌 Lời yêu thương',
  good_morning: '☀️ Chào buổi sáng',
  good_night: '🌙 Chúc ngủ ngon',
};

export default function Messages() {
  const s = useStyles(makeStyles);
  const { me } = useSession();
  const [items, setItems] = useState<LoveMessage[] | null>(null);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState<MessageKind | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (before?: string) => {
    try {
      const r = await api<{ items: LoveMessage[]; nextBefore: string | null }>(`/messages${before ? `?before=${encodeURIComponent(before)}` : ''}`);
      setItems((prev) => (before && prev ? [...prev, ...r.items] : r.items));
      setNextBefore(r.nextBefore);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    void load();
    api('/messages/seen', { body: {} }).catch(() => undefined);
  }, [load]);

  const send = async (kind: MessageKind) => {
    setError(null);
    if (kind === 'love' && !text.trim()) return setError('Hãy viết lời nhắn hoặc chọn một mẫu nhé');
    setSending(kind);
    try {
      const r = await api<{ message: LoveMessage }>('/messages', { body: { kind, text: kind === 'love' ? text.trim() : text.trim() || undefined } });
      setItems((prev) => [r.message, ...(prev ?? [])]);
      setText('');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSending(null);
    }
  };

  const myId = me?.user.id;
  const partnerName = me?.partner?.displayName ?? 'Người ấy';

  return (
    <Screen>
      <Header title="Lời yêu thương" />

      <Card>
        <View style={s.quickRow}>
          <Button title="☀️ Chào sáng" variant="secondary" style={{ flex: 1 }} loading={sending === 'good_morning'} onPress={() => send('good_morning')} />
          <Button title="🌙 Ngủ ngon" variant="secondary" style={{ flex: 1 }} loading={sending === 'good_night'} onPress={() => send('good_night')} />
        </View>
        <TextField label="Lời nhắn" value={text} onChangeText={setText} placeholder="Viết gì đó thật ngọt..." multiline maxLength={500} style={{ minHeight: 80, paddingTop: 14, textAlignVertical: 'top' }} />
        <View style={s.templates}>
          {TEMPLATES.map((t) => (
            <Pressable key={t} accessibilityRole="button" onPress={() => setText(t)} style={s.template}>
              <Text style={s.templateText}>{t}</Text>
            </Pressable>
          ))}
        </View>
        <ErrorText>{error}</ErrorText>
        <Button title="Gửi lời yêu thương 💌" onPress={() => send('love')} loading={sending === 'love'} />
      </Card>

      {items && items.length === 0 ? (
        <EmptyState art={<May size={120} />} title="Chưa có lời nhắn nào" description="Gửi một lời chào buổi sáng để bắt đầu ngày mới thật vui nhé!" />
      ) : null}

      {items?.map((m) => {
        const mine = m.senderId === myId;
        return (
          <View key={m.id} style={[s.bubble, mine ? s.mine : s.theirs]}>
            <Text style={s.kind}>{KIND_LABEL[m.kind]} · {mine ? 'Bạn' : partnerName}</Text>
            <Text style={s.text}>{m.text}</Text>
            <Text style={s.time}>{timeAgo(m.createdAt)}{mine && m.seenAt ? ' · đã xem' : ''}</Text>
          </View>
        );
      })}

      {nextBefore ? <Button title="Xem thêm" variant="ghost" onPress={() => load(nextBefore)} /> : null}
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    quickRow: { flexDirection: 'row', gap: 10 },
    templates: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    template: { backgroundColor: c.lilac, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
    templateText: { fontFamily: fonts.bodyBold, fontSize: 13, color: c.lavender },
    bubble: { maxWidth: '85%', borderRadius: radius.md, padding: 14, gap: 4 },
    mine: { alignSelf: 'flex-end', backgroundColor: c.blush, borderBottomRightRadius: 6 },
    theirs: { alignSelf: 'flex-start', backgroundColor: c.surface, borderBottomLeftRadius: 6 },
    kind: { fontFamily: fonts.bodyBlack, fontSize: 12, color: c.textMuted },
    text: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 23, color: c.text },
    time: { fontFamily: fonts.body, fontSize: 12, color: c.textMuted },
  });
