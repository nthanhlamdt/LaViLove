/**
 * Hộp thư bí mật / Thư gửi tương lai (bước 2.7).
 * Trước giờ mở, người nhận chỉ thấy phong bì khoá (máy chủ không gửi nội dung về).
 */
import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Body, Button, Card, DateField, EmptyState, ErrorText, Header, IconButton, Screen, TextField } from '@/components/ui';
import { Bong } from '@/components/Mascots';
import { Icon } from '@/components/Icon';
import { useSession } from '@/lib/session';
import { api, errorMessage, type Letter } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

type Preset = 'test' | 'tomorrow' | 'week' | 'month' | 'year' | 'custom';

const PRESETS: { key: Preset; label: string }[] = [
  { key: 'tomorrow', label: 'Ngày mai' },
  { key: 'week', label: '1 tuần' },
  { key: 'month', label: '1 tháng' },
  { key: 'year', label: '1 năm' },
  { key: 'custom', label: 'Chọn ngày' },
  { key: 'test', label: 'Sau 2 phút (thử)' },
];

/** Thư mở lúc 0 giờ của ngày đã chọn (giờ trên điện thoại), riêng "thử" là 2 phút nữa */
function opensAtFor(preset: Preset, custom: Date | null): Date | null {
  const midnight = (addDays: number, addMonths = 0, addYears = 0) => {
    const d = new Date();
    return new Date(d.getFullYear() + addYears, d.getMonth() + addMonths, d.getDate() + addDays);
  };
  switch (preset) {
    case 'test': return new Date(Date.now() + 2 * 60_000);
    case 'tomorrow': return midnight(1);
    case 'week': return midnight(7);
    case 'month': return midnight(0, 1);
    case 'year': return midnight(0, 0, 1);
    case 'custom': return custom;
  }
}

function confirm(message: string) {
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm?.(message) ?? true);
  return new Promise<boolean>((resolve) =>
    Alert.alert('Xác nhận', message, [
      { text: 'Huỷ', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Xoá', style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

export default function Letters() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const { me } = useSession();
  const [data, setData] = useState<{ received: Letter[]; sent: Letter[] } | null>(null);
  const [mode, setMode] = useState<'list' | 'compose' | 'read'>('list');
  const [reading, setReading] = useState<Letter | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [preset, setPreset] = useState<Preset>('tomorrow');
  const [custom, setCustom] = useState<Date | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<{ received: Letter[]; sent: Letter[] }>('/letters'));
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const partnerName = me?.partner?.displayName ?? 'Người ấy';

  const open = async (l: Letter) => {
    setError(null);
    if (l.locked) return setError(`Thư này mở được lúc ${formatDateTime(l.opensAt)} nhé!`);
    try {
      const r = await api<{ letter: Letter }>(`/letters/${l.id}`);
      setReading(r.letter);
      setMode('read');
      void load(); // cập nhật "đã mở"
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const send = async () => {
    setError(null);
    if (!body.trim()) return setError('Thư chưa có nội dung');
    const opensAt = opensAtFor(preset, custom);
    if (!opensAt) return setError('Ngày mở chưa hợp lệ');
    setBusy(true);
    try {
      await api('/letters', { body: { title: title.trim() || null, body: body.trim(), opensAt } });
      setTitle(''); setBody(''); setPreset('tomorrow'); setCustom(null);
      setMode('list');
      void load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (l: Letter) => {
    if (!(await confirm('Xoá lá thư này? Người ấy sẽ không nhận được nữa.'))) return;
    try {
      await api(`/letters/${l.id}`, { method: 'DELETE' });
      setMode('list');
      void load();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  /* ---------- Đọc thư ---------- */
  if (mode === 'read' && reading) {
    return (
      <Screen>
        <Header title={reading.mine ? 'Thư bạn đã gửi' : `Thư từ ${partnerName}`} onBack={() => { setMode('list'); setReading(null); }} />
        <Card style={s.paper}>
          {reading.title ? <Text style={s.paperTitle}>{reading.title}</Text> : null}
          <Text style={s.paperBody}>{reading.body}</Text>
          <Text style={s.meta}>Viết lúc {formatDateTime(reading.createdAt)} · mở từ {formatDateTime(reading.opensAt)}</Text>
        </Card>
        {reading.mine ? (
          <Body muted>{reading.openedAt ? `${partnerName} đã mở lúc ${formatDateTime(reading.openedAt)} 💞` : `${partnerName} chưa mở thư này.`}</Body>
        ) : null}
        <ErrorText>{error}</ErrorText>
        {reading.mine && !reading.openedAt ? <Button title="Xoá thư" variant="danger" onPress={() => remove(reading)} /> : null}
      </Screen>
    );
  }

  /* ---------- Viết thư ---------- */
  if (mode === 'compose') {
    return (
      <Screen>
        <Header title="Viết thư hẹn giờ" onBack={() => { setMode('list'); setError(null); }} />
        <TextField label="Tiêu đề (người ấy thấy trên phong bì)" value={title} onChangeText={setTitle} placeholder="VD: Mở khi nhớ anh" maxLength={80} />
        <TextField label="Nội dung" value={body} onChangeText={setBody} placeholder={`Gửi ${partnerName} của tương lai...`} multiline maxLength={10000} style={{ minHeight: 180, paddingTop: 14, textAlignVertical: 'top' }} />
        <Text style={s.label}>Khi nào người ấy được mở?</Text>
        <View style={s.presets}>
          {PRESETS.map((p) => (
            <Pressable key={p.key} accessibilityRole="button" accessibilityState={{ selected: preset === p.key }} onPress={() => setPreset(p.key)} style={[s.preset, preset === p.key && s.presetOn]}>
              <Text style={[s.presetText, preset === p.key && { color: colors.onPrimary }]}>{p.label}</Text>
            </Pressable>
          ))}
        </View>
        {preset === 'custom' ? <DateField label="Ngày mở thư" value={custom} onChange={setCustom} /> : null}
        {opensAtFor(preset, custom) ? <Body muted>Mở được từ {formatDateTime(opensAtFor(preset, custom)!.toISOString())}</Body> : null}
        <ErrorText>{error}</ErrorText>
        <Button title="Gửi thư 💌" onPress={send} loading={busy} style={{ marginTop: 'auto' }} />
      </Screen>
    );
  }

  /* ---------- Danh sách ---------- */
  const envelope = (l: Letter) => {
    const ready = !l.locked;
    return (
      <Card key={l.id} style={s.row} onPress={() => open(l)}>
        <View style={[s.envIcon, { backgroundColor: l.locked ? colors.lilac : colors.blush }]}>
          <Icon name={l.locked ? 'key' : 'mail'} color={l.locked ? colors.lavender : colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.rowTitle} numberOfLines={1}>{l.title || (l.mine ? 'Thư không tiêu đề' : `Thư từ ${partnerName}`)}</Text>
          <Text style={s.meta}>
            {l.mine
              ? l.openedAt ? 'Người ấy đã mở 💞' : `Mở từ ${formatDateTime(l.opensAt)}`
              : l.locked ? `🔒 Mở được lúc ${formatDateTime(l.opensAt)}` : l.openedAt ? 'Đã đọc' : 'Đã tới giờ mở! ✨'}
          </Text>
        </View>
        {!l.mine && ready && !l.openedAt ? <View style={s.dot} /> : null}
      </Card>
    );
  };

  const empty = data && data.received.length === 0 && data.sent.length === 0;

  return (
    <Screen>
      <Header
        title="Thư hẹn giờ"
        right={<IconButton label="Viết thư mới" onPress={() => setMode('compose')}><Icon name="plus" color={colors.primary} /></IconButton>}
      />
      <ErrorText>{error}</ErrorText>
      {empty ? (
        <EmptyState
          art={<Bong size={130} mood="wow" />}
          title="Hộp thư trống"
          description="Viết một lá thư cho người ấy, chọn ngày được mở. Trước ngày đó người ấy chỉ thấy phong bì khoá."
          action={<Button title="Viết lá thư đầu tiên" onPress={() => setMode('compose')} />}
        />
      ) : null}
      {data && data.received.length > 0 ? <Text style={s.section}>Thư nhận được</Text> : null}
      {data?.received.map(envelope)}
      {data && data.sent.length > 0 ? <Text style={s.section}>Thư đã gửi</Text> : null}
      {data?.sent.map(envelope)}
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    label: { fontFamily: fonts.bodyBlack, fontSize: 14, color: c.text },
    presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    preset: { borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: c.surface, borderWidth: 2, borderColor: c.border },
    presetOn: { backgroundColor: c.primary, borderColor: c.primary },
    presetText: { fontFamily: fonts.bodyBlack, fontSize: 13, color: c.text },
    section: { fontFamily: fonts.display, fontSize: 20, color: c.text, marginTop: 4 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
    envIcon: { width: 44, height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
    rowTitle: { fontFamily: fonts.bodyBlack, fontSize: 16, color: c.text },
    meta: { fontFamily: fonts.bodySemi, fontSize: 13, color: c.textMuted },
    dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: c.primary },
    paper: { backgroundColor: c.surfaceSoft, borderWidth: 2, borderColor: c.blush, padding: 20, gap: 12 },
    paperTitle: { fontFamily: fonts.display, fontSize: 22, color: c.primary },
    paperBody: { fontFamily: fonts.bodySemi, fontSize: 17, lineHeight: 27, color: c.text },
  });
