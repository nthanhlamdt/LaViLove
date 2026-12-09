/**
 * Tâm trạng hôm nay + nhật ký cảm xúc theo tháng (bước 2.4).
 * "Chia sẻ" thì người ấy thấy trên trang chủ; "Chỉ mình tôi" thì người ấy không bao giờ thấy.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Body, Button, Card, ErrorText, Header, IconButton, Screen, TextField } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useSession } from '@/lib/session';
import { api, errorMessage, type Mood, type MoodKey, type MoodMonth } from '@/lib/api';
import { MOOD_BY_KEY, MOOD_LIST } from '@/lib/moods';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

/** Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD */
function vnToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export default function MoodScreen() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const { me } = useSession();
  const today = vnToday();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [data, setData] = useState<MoodMonth | null>(null);
  const [who, setWho] = useState<'mine' | 'partner'>('mine');
  const [picked, setPicked] = useState<MoodKey | null>(null);
  const [note, setNote] = useState('');
  const [shared, setShared] = useState(me?.user.settings?.moodSharedByDefault ?? true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (m: string) => {
    try {
      const r = await api<MoodMonth>(`/moods?month=${m}`);
      setData(r);
      setError(null);
      // Điền sẵn tâm trạng hôm nay nếu đã chọn
      const mineToday = r.mine.find((x) => x.day === today);
      if (mineToday) {
        setPicked(mineToday.mood);
        setNote(mineToday.note ?? '');
        setShared(mineToday.shared);
      }
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [today]);

  useEffect(() => { void load(month); }, [load, month]);

  const save = async () => {
    if (!picked) return setError('Hãy chọn một cảm xúc');
    setSaving(true);
    setError(null);
    try {
      await api<{ mood: Mood }>('/moods/today', { method: 'PUT', body: { mood: picked, note: note.trim() || null, shared } });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      if (month === today.slice(0, 7)) void load(month);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  // Lưới lịch: ô trống cho tới thứ của ngày 1, rồi các ngày trong tháng
  const cells = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); // 0 = CN
    const lead = (first + 6) % 7; // tuần bắt đầu từ thứ 2
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const list = (who === 'mine' ? data?.mine : data?.partner) ?? [];
    const byDay = new Map(list.map((x) => [x.day, x]));
    return [
      ...Array.from({ length: lead }, () => null),
      ...Array.from({ length: days }, (_, i) => {
        const day = `${month}-${String(i + 1).padStart(2, '0')}`;
        return { n: i + 1, day, mood: byDay.get(day) };
      }),
    ];
  }, [data, month, who]);

  const partnerName = me?.partner?.displayName ?? 'Người ấy';
  const [yy, mm] = month.split('-');

  return (
    <Screen>
      <Header title="Tâm trạng" />

      <Card>
        <Text style={s.cardTitle}>Hôm nay bạn thấy thế nào?</Text>
        <View style={s.moodGrid}>
          {MOOD_LIST.map((m) => {
            const on = picked === m.key;
            return (
              <Pressable
                key={m.key}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={m.label}
                onPress={() => setPicked(m.key)}
                style={[s.moodBtn, on && { backgroundColor: m.color, borderColor: colors.primary, transform: [{ scale: 1.06 }] }]}
              >
                <Text style={s.moodEmoji}>{m.emoji}</Text>
                <Text style={s.moodLabel}>{m.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <TextField label="Ghi chú ngắn (không bắt buộc)" value={note} onChangeText={setNote} placeholder="Vì sao vậy nè?" maxLength={300} />
        <View style={s.shareRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.cardTitleSmall}>{shared ? 'Chia sẻ với người ấy' : 'Chỉ mình tôi'}</Text>
            <Text style={s.muted}>{shared ? `${partnerName} sẽ thấy trên trang chủ` : `${partnerName} sẽ không thấy`}</Text>
          </View>
          <Switch value={shared} onValueChange={setShared} trackColor={{ true: colors.primary, false: colors.border }} accessibilityLabel="Chia sẻ tâm trạng" />
        </View>
        <ErrorText>{error}</ErrorText>
        <Button title={saved ? 'Đã lưu 💖' : 'Lưu tâm trạng'} onPress={save} loading={saving} />
      </Card>

      <View style={s.sectionRow}>
        <Text style={s.sectionTitle}>Nhật ký cảm xúc</Text>
      </View>

      <View style={s.tabs}>
        {(['mine', 'partner'] as const).map((k) => (
          <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: who === k }} onPress={() => setWho(k)} style={[s.tab, who === k && s.tabOn]}>
            <Text style={[s.tabText, who === k && { color: colors.onPrimary }]}>{k === 'mine' ? 'Của tôi' : partnerName}</Text>
          </Pressable>
        ))}
      </View>

      <Card>
        <View style={s.monthRow}>
          <IconButton label="Tháng trước" onPress={() => setMonth(shiftMonth(month, -1))}><Icon name="back" color={colors.text} /></IconButton>
          <Text style={s.monthText}>Tháng {Number(mm)}/{yy}</Text>
          <IconButton label="Tháng sau" onPress={() => setMonth(shiftMonth(month, 1))}><Icon name="next" color={colors.text} /></IconButton>
        </View>
        <View style={s.grid}>
          {WEEKDAYS.map((w) => <Text key={w} style={[s.cell, s.weekday]}>{w}</Text>)}
          {cells.map((c, i) =>
            c ? (
              <View
                key={c.day}
                style={[s.cell, s.dayCell, c.mood && { backgroundColor: MOOD_BY_KEY[c.mood.mood].color }, c.day === today && s.todayCell]}
                accessibilityLabel={`Ngày ${c.n}${c.mood ? `: ${MOOD_BY_KEY[c.mood.mood].label}` : ''}`}
              >
                {c.mood ? <Text style={{ fontSize: 16 }}>{MOOD_BY_KEY[c.mood.mood].emoji}</Text> : <Text style={s.dayNum}>{c.n}</Text>}
              </View>
            ) : (
              <View key={`e${i}`} style={s.cell} />
            ),
          )}
        </View>
        {who === 'partner' ? <Body muted style={{ fontSize: 13 }}>Chỉ hiện những ngày {partnerName} chọn chia sẻ.</Body> : null}
      </Card>
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    cardTitle: { fontFamily: fonts.display, fontSize: 20, color: c.text },
    cardTitleSmall: { fontFamily: fonts.bodyBlack, fontSize: 16, color: c.text },
    muted: { fontFamily: fonts.body, fontSize: 13, color: c.textMuted },
    moodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' },
    moodBtn: { width: '23%', aspectRatio: 0.9, borderRadius: radius.sm, borderWidth: 2, borderColor: c.border, backgroundColor: c.surfaceSoft, alignItems: 'center', justifyContent: 'center', gap: 2 },
    moodEmoji: { fontSize: 28 },
    moodLabel: { fontFamily: fonts.bodyBold, fontSize: 11, color: c.text },
    shareRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    sectionRow: { flexDirection: 'row', alignItems: 'center' },
    sectionTitle: { fontFamily: fonts.display, fontSize: 22, color: c.text },
    tabs: { flexDirection: 'row', backgroundColor: c.surface, borderRadius: radius.pill, padding: 4, gap: 4 },
    tab: { flex: 1, paddingVertical: 10, borderRadius: radius.pill, alignItems: 'center' },
    tabOn: { backgroundColor: c.primary },
    tabText: { fontFamily: fonts.bodyBlack, fontSize: 14, color: c.text },
    monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    monthText: { fontFamily: fonts.display, fontSize: 18, color: c.text },
    grid: { flexDirection: 'row', flexWrap: 'wrap' },
    cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', padding: 2 },
    weekday: { fontFamily: fonts.bodyBlack, fontSize: 12, color: c.textMuted, textAlign: 'center', aspectRatio: undefined, paddingVertical: 4 },
    dayCell: { borderRadius: 12, borderWidth: 2, borderColor: 'transparent' },
    todayCell: { borderColor: c.primary },
    dayNum: { fontFamily: fonts.bodySemi, fontSize: 13, color: c.textMuted },
  });
