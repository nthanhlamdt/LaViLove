/**
 * Kế hoạch (giai đoạn 6): lịch hẹn hò có nhắc giờ, danh sách muốn làm cùng nhau,
 * gợi ý hẹn hò ngẫu nhiên (lắc điện thoại cũng được), chuyến du lịch có danh sách cần chuẩn bị.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Accelerometer } from 'expo-sensors';
import { Body, Button, Card, DateField, ErrorText, Header, Screen, TextField } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { confirmDelete } from '@/lib/confirm';
import { formatDateTime, formatDay } from '@/lib/format';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

type Tab = 'dates' | 'wishlist' | 'ideas' | 'trips';
type WishKind = 'place' | 'food' | 'movie' | 'goal';
type DateItem = { id: string; title: string; startsAt: string; placeName: string | null; note: string | null; remindMinutesBefore: number; mine: boolean };
type Wish = { id: string; kind: WishKind; title: string; note: string | null; done: boolean; memoryId: string | null; mine: boolean };
type Trip = {
  id: string; title: string; destination: string | null; startDate: string | null; endDate: string | null; mine: boolean;
  checklist: { id: string; text: string; done: boolean; doneByMe: boolean; doneBy: string | null }[];
  progress: { done: number; total: number };
};
type Idea = { index: number; title: string; description: string; kind: WishKind };

const KIND: Record<WishKind, string> = { place: '📍 Địa điểm', food: '🍜 Món ăn', movie: '🎬 Phim', goal: '🎯 Mục tiêu' };
const TABS: { key: Tab; label: string }[] = [
  { key: 'dates', label: '📅 Hẹn hò' }, { key: 'wishlist', label: '📝 Muốn làm' }, { key: 'ideas', label: '🎲 Gợi ý' }, { key: 'trips', label: '✈️ Du lịch' },
];
const REMIND = [{ v: 0, l: 'Không nhắc' }, { v: 60, l: 'Trước 1 giờ' }, { v: 24 * 60, l: 'Trước 1 ngày' }];

export default function Plans() {
  const s = useStyles(makeStyles);
  const params = useLocalSearchParams<{ tab?: Tab }>();
  const [tab, setTab] = useState<Tab>(params.tab ?? 'dates');
  return (
    <Screen>
      <Header title="Kế hoạch" onBack={() => router.back()} />
      <View style={s.tabs}>
        {TABS.map((t) => (
          <Pressable key={t.key} onPress={() => setTab(t.key)} style={[s.tab, tab === t.key && s.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === t.key }}>
            <Text style={[s.tabText, tab === t.key && s.tabTextOn]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
      {tab === 'dates' ? <Dates /> : tab === 'wishlist' ? <Wishlist /> : tab === 'ideas' ? <Ideas onSaved={() => setTab('wishlist')} /> : <Trips />}
    </Screen>
  );
}

/* ---------- Lịch hẹn ---------- */

function Dates() {
  const s = useStyles(makeStyles);
  const [data, setData] = useState<{ upcoming: DateItem[]; past: DateItem[] } | null>(null);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [day, setDay] = useState<Date | null>(null);
  const [time, setTime] = useState('19:00');
  const [placeName, setPlaceName] = useState('');
  const [remind, setRemind] = useState(60);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => api<{ upcoming: DateItem[]; past: DateItem[] }>('/plans/dates').then(setData).catch((e) => setError(errorMessage(e))), []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const save = async () => {
    setError(null);
    const m = time.match(/^(\d{1,2}):(\d{2})$/);
    if (!title.trim()) return setError('Hãy đặt tên buổi hẹn');
    if (!day) return setError('Hãy nhập ngày hẹn');
    if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return setError('Giờ hẹn dạng 19:30');
    const startsAt = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Number(m[1]), Number(m[2]));
    setBusy(true);
    try {
      await api('/plans/dates', { body: { title: title.trim(), startsAt: startsAt.toISOString(), placeName: placeName.trim() || null, remindMinutesBefore: remind } });
      setAdding(false); setTitle(''); setDay(null); setPlaceName('');
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (d: DateItem) => {
    if (!(await confirmDelete(`Xoá buổi hẹn "${d.title}"?`))) return;
    await api(`/plans/dates/${d.id}`, { method: 'DELETE' }).catch((e) => setError(errorMessage(e)));
    await load();
  };

  return (
    <>
      {adding ? (
        <Card style={{ gap: 12 }}>
          <TextField label="Buổi hẹn" value={title} onChangeText={setTitle} placeholder="VD: Ăn tối kỷ niệm" maxLength={80} />
          <DateField label="Ngày" value={day} onChange={setDay} />
          <TextField label="Giờ" value={time} onChangeText={setTime} placeholder="19:30" keyboardType="numbers-and-punctuation" maxLength={5} />
          <TextField label="Địa điểm (không bắt buộc)" value={placeName} onChangeText={setPlaceName} maxLength={120} />
          <View style={s.chips}>
            {REMIND.map((r) => (
              <Pressable key={r.v} onPress={() => setRemind(r.v)} style={[s.chip, remind === r.v && s.chipOn]}>
                <Text style={[s.chipText, remind === r.v && s.tabTextOn]}>🔔 {r.l}</Text>
              </Pressable>
            ))}
          </View>
          <Button title="Lưu buổi hẹn" loading={busy} onPress={save} />
          <Button title="Huỷ" variant="ghost" onPress={() => setAdding(false)} />
        </Card>
      ) : (
        <Button title="＋ Thêm buổi hẹn" onPress={() => setAdding(true)} />
      )}
      <ErrorText>{error}</ErrorText>
      {data && data.upcoming.length === 0 && !adding ? <Body muted>Chưa có buổi hẹn nào sắp tới. Lên lịch một buổi đi!</Body> : null}
      {data?.upcoming.map((d) => (
        <Card key={d.id} style={s.item}>
          <Text style={{ fontSize: 28 }}>💑</Text>
          <View style={{ flex: 1 }}>
            <Text style={s.itemTitle}>{d.title}</Text>
            <Text style={s.muted}>{formatDateTime(d.startsAt)}{d.placeName ? ` · ${d.placeName}` : ''}</Text>
            {d.remindMinutesBefore ? <Text style={s.small}>🔔 Nhắc {d.remindMinutesBefore >= 1440 ? 'trước 1 ngày' : `trước ${Math.round(d.remindMinutesBefore / 60)} giờ`}</Text> : null}
          </View>
          {d.mine ? <Pressable onPress={() => remove(d)} accessibilityLabel="Xoá"><Text style={{ fontSize: 18 }}>🗑️</Text></Pressable> : null}
        </Card>
      ))}
      {data && data.past.length > 0 ? <Text style={s.section}>Đã qua</Text> : null}
      {data?.past.map((d) => (
        <Card key={d.id} style={[s.item, { opacity: 0.7 }]}>
          <Text style={{ fontSize: 22 }}>🕰️</Text>
          <View style={{ flex: 1 }}>
            <Text style={s.itemTitle}>{d.title}</Text>
            <Text style={s.muted}>{formatDateTime(d.startsAt)}</Text>
          </View>
        </Card>
      ))}
    </>
  );
}

/* ---------- Danh sách muốn làm ---------- */

function Wishlist() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const [items, setItems] = useState<Wish[] | null>(null);
  const [kind, setKind] = useState<WishKind>('place');
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => api<{ items: Wish[] }>('/plans/wishlist').then((r) => setItems(r.items)).catch((e) => setError(errorMessage(e))), []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const add = async () => {
    setError(null);
    if (!title.trim()) return;
    try {
      await api('/plans/wishlist', { body: { kind, title: title.trim() } });
      setTitle('');
      await load();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const toggle = async (w: Wish) => {
    try {
      const r = await api<{ item: Wish; suggestMemory: { title: string; wishlistItemId: string } | null }>(`/plans/wishlist/${w.id}`, { method: 'PATCH', body: { done: !w.done } });
      setItems((list) => list?.map((x) => (x.id === w.id ? r.item : x)) ?? null);
      if (r.suggestMemory) {
        router.push({ pathname: '/memory-edit', params: { title: r.suggestMemory.title, wishlistItemId: r.suggestMemory.wishlistItemId } });
      }
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const remove = async (w: Wish) => {
    if (!(await confirmDelete(`Xoá "${w.title}"?`))) return;
    await api(`/plans/wishlist/${w.id}`, { method: 'DELETE' }).catch((e) => setError(errorMessage(e)));
    await load();
  };

  const open = items?.filter((w) => !w.done) ?? [];
  const done = items?.filter((w) => w.done) ?? [];
  return (
    <>
      <Card style={{ gap: 10 }}>
        <View style={s.chips}>
          {(Object.keys(KIND) as WishKind[]).map((k) => (
            <Pressable key={k} onPress={() => setKind(k)} style={[s.chip, kind === k && s.chipOn]}>
              <Text style={[s.chipText, kind === k && s.tabTextOn]}>{KIND[k]}</Text>
            </Pressable>
          ))}
        </View>
        <View style={s.addRow}>
          <TextInput style={s.input} value={title} onChangeText={setTitle} placeholder="Hai bạn muốn cùng làm gì?" placeholderTextColor={colors.placeholder} maxLength={120} onSubmitEditing={add} />
          <Button title="Thêm" onPress={add} />
        </View>
      </Card>
      <ErrorText>{error}</ErrorText>
      {items && items.length === 0 ? <Body muted>Danh sách trống. Thêm nơi muốn đi, món muốn ăn, phim muốn xem nhé!</Body> : null}
      {open.map((w) => <WishRow key={w.id} w={w} onToggle={toggle} onRemove={remove} />)}
      {done.length ? <Text style={s.section}>Đã làm cùng nhau ✅ ({done.length})</Text> : null}
      {done.map((w) => <WishRow key={w.id} w={w} onToggle={toggle} onRemove={remove} />)}
    </>
  );
}

function WishRow({ w, onToggle, onRemove }: { w: Wish; onToggle: (w: Wish) => void; onRemove: (w: Wish) => void }) {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  return (
    <Card style={s.item}>
      <Pressable onPress={() => onToggle(w)} style={[s.check, w.done && { backgroundColor: colors.mint, borderColor: colors.mint }]} accessibilityRole="checkbox" accessibilityState={{ checked: w.done }}>
        <Text>{w.done ? '✔️' : ''}</Text>
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={[s.itemTitle, w.done && { textDecorationLine: 'line-through', color: colors.textMuted }]}>{w.title}</Text>
        <Text style={s.small}>{KIND[w.kind]}</Text>
      </View>
      {w.memoryId ? (
        <Pressable onPress={() => router.push({ pathname: '/memory', params: { id: w.memoryId! } })}><Text style={s.link}>Kỷ niệm ›</Text></Pressable>
      ) : null}
      {w.mine ? <Pressable onPress={() => onRemove(w)} accessibilityLabel="Xoá"><Text style={{ fontSize: 16 }}>🗑️</Text></Pressable> : null}
    </Card>
  );
}

/* ---------- Gợi ý ngẫu nhiên ---------- */

function Ideas({ onSaved }: { onSaved: () => void }) {
  const s = useStyles(makeStyles);
  const [idea, setIdea] = useState<Idea | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const last = useRef<number | null>(null);
  const lastShake = useRef(0);

  const roll = useCallback(async () => {
    setError(null);
    try {
      const r = await api<{ idea: Idea }>(`/plans/ideas/random${last.current !== null ? `?not=${last.current}` : ''}`);
      last.current = r.idea.index;
      setIdea(r.idea);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => { void roll(); }, [roll]);

  // Lắc điện thoại để đổi gợi ý
  useEffect(() => {
    if (Platform.OS === 'web') return;
    Accelerometer.setUpdateInterval(200);
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      const force = Math.sqrt(x * x + y * y + z * z);
      if (force > 2.2 && Date.now() - lastShake.current > 1500) {
        lastShake.current = Date.now();
        void roll();
      }
    });
    return () => sub.remove();
  }, [roll]);

  const save = async () => {
    if (!idea) return;
    setBusy(true);
    try {
      await api('/plans/wishlist', { body: { kind: idea.kind, title: idea.title, note: idea.description } });
      onSaved();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Card style={s.idea}>
        <Text style={{ fontSize: 48 }}>🎲</Text>
        {idea ? (
          <>
            <Text style={s.small}>{KIND[idea.kind]}</Text>
            <Text style={s.ideaTitle}>{idea.title}</Text>
            <Text style={s.ideaDesc}>{idea.description}</Text>
          </>
        ) : <Body muted>Đang nghĩ...</Body>}
      </Card>
      <Button title="🎲 Gợi ý khác" variant="secondary" onPress={roll} />
      <Button title="📝 Thêm vào danh sách muốn làm" loading={busy} disabled={!idea} onPress={save} />
      <Button title="✨ Nhờ AI gợi ý theo sở thích" variant="ghost" onPress={() => router.push('/ai')} />
      {Platform.OS !== 'web' ? <Body muted style={{ textAlign: 'center' }}>Mẹo: lắc điện thoại để đổi gợi ý</Body> : null}
      <ErrorText>{error}</ErrorText>
    </>
  );
}

/* ---------- Du lịch ---------- */

function Trips() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [start, setStart] = useState<Date | null>(null);
  const [newItem, setNewItem] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => api<{ trips: Trip[] }>('/plans/trips').then((r) => setTrips(r.trips)).catch((e) => setError(errorMessage(e))), []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const replace = (t: Trip) => setTrips((list) => list?.map((x) => (x.id === t.id ? t : x)) ?? null);

  const create = async () => {
    setError(null);
    try {
      const r = await api<{ trip: Trip }>('/plans/trips', {
        body: {
          title: title.trim(), destination: destination.trim() || null, startDate: start ? start.toISOString() : null,
          checklist: ['Đặt phòng', 'Vé đi lại', 'Sạc dự phòng', 'Thuốc men', 'Máy ảnh'],
        },
      });
      setAdding(false); setTitle(''); setDestination(''); setStart(null);
      setTrips((list) => [r.trip, ...(list ?? [])]);
      setOpenId(r.trip.id);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const tick = async (t: Trip, itemId: string, done: boolean) => {
    try {
      replace((await api<{ trip: Trip }>(`/plans/trips/${t.id}/items/${itemId}`, { method: 'PATCH', body: { done } })).trip);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const addItem = async (t: Trip) => {
    if (!newItem.trim()) return;
    try {
      replace((await api<{ trip: Trip }>(`/plans/trips/${t.id}/items`, { body: { text: newItem.trim() } })).trip);
      setNewItem('');
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const remove = async (t: Trip) => {
    if (!(await confirmDelete(`Xoá chuyến đi "${t.title}"?`))) return;
    await api(`/plans/trips/${t.id}`, { method: 'DELETE' }).catch((e) => setError(errorMessage(e)));
    await load();
  };

  return (
    <>
      {adding ? (
        <Card style={{ gap: 12 }}>
          <TextField label="Tên chuyến đi" value={title} onChangeText={setTitle} placeholder="VD: Đà Lạt mùa hoa" maxLength={80} />
          <TextField label="Nơi đến" value={destination} onChangeText={setDestination} maxLength={120} />
          <DateField label="Ngày đi (không bắt buộc)" value={start} onChange={setStart} />
          <Button title="Tạo chuyến đi" onPress={create} disabled={!title.trim()} />
          <Button title="Huỷ" variant="ghost" onPress={() => setAdding(false)} />
        </Card>
      ) : (
        <Button title="＋ Lên kế hoạch chuyến đi" onPress={() => setAdding(true)} />
      )}
      <ErrorText>{error}</ErrorText>
      {trips && trips.length === 0 && !adding ? <Body muted>Chưa có chuyến đi nào. Cùng lên kế hoạch nhé!</Body> : null}
      {trips?.map((t) => {
        const open = openId === t.id;
        return (
          <Card key={t.id} style={{ gap: 10 }} onPress={open ? undefined : () => setOpenId(t.id)}>
            <View style={s.item}>
              <Text style={{ fontSize: 28 }}>✈️</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.itemTitle}>{t.title}</Text>
                <Text style={s.muted}>{[t.destination, t.startDate ? formatDay(t.startDate) : null].filter(Boolean).join(' · ') || 'Chưa chọn ngày'}</Text>
              </View>
              <Text style={s.small}>{t.progress.done}/{t.progress.total}</Text>
            </View>
            <View style={s.track}><View style={[s.fill, { width: `${t.progress.total ? (t.progress.done / t.progress.total) * 100 : 0}%` }]} /></View>
            {open ? (
              <>
                {t.checklist.map((c) => (
                  <Pressable key={c.id} style={s.item} onPress={() => tick(t, c.id, !c.done)} accessibilityRole="checkbox" accessibilityState={{ checked: c.done }}>
                    <View style={[s.check, c.done && { backgroundColor: colors.mint, borderColor: colors.mint }]}><Text>{c.done ? '✔️' : ''}</Text></View>
                    <Text style={[s.itemText, c.done && { textDecorationLine: 'line-through', color: colors.textMuted }]}>{c.text}</Text>
                    {c.done ? <Text style={s.small}>{c.doneByMe ? 'bạn' : 'người ấy'}</Text> : null}
                  </Pressable>
                ))}
                <View style={s.addRow}>
                  <TextInput style={s.input} value={newItem} onChangeText={setNewItem} placeholder="Thêm việc cần chuẩn bị" placeholderTextColor={colors.placeholder} maxLength={120} onSubmitEditing={() => addItem(t)} />
                  <Button title="＋" onPress={() => addItem(t)} />
                </View>
                <View style={s.addRow}>
                  <Button title="Thu gọn" variant="ghost" style={{ flex: 1 }} onPress={() => setOpenId(null)} />
                  {t.mine ? <Button title="Xoá" variant="ghost" style={{ flex: 1 }} onPress={() => remove(t)} /> : null}
                </View>
              </>
            ) : null}
          </Card>
        );
      })}
    </>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    tabs: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
    tab: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: c.surfaceSoft },
    tabOn: { backgroundColor: c.primary },
    tabText: { fontFamily: fonts.bodyBlack, fontSize: 13, color: c.text },
    tabTextOn: { color: c.onPrimary },
    chips: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
    chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: c.surfaceSoft },
    chipOn: { backgroundColor: c.lavender },
    chipText: { fontFamily: fonts.bodyBold, fontSize: 12, color: c.text },
    section: { fontFamily: fonts.display, fontSize: 18, color: c.text, marginTop: 6 },
    item: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    itemTitle: { fontFamily: fonts.bodyBlack, fontSize: 16, color: c.text },
    itemText: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 15, color: c.text },
    muted: { fontFamily: fonts.bodySemi, fontSize: 13, color: c.textMuted },
    small: { fontFamily: fonts.body, fontSize: 12, color: c.textMuted },
    link: { fontFamily: fonts.bodyBlack, fontSize: 13, color: c.lavender },
    check: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: c.border, alignItems: 'center', justifyContent: 'center' },
    addRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    input: { flex: 1, borderWidth: 2, borderColor: c.border, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.bodySemi, fontSize: 15, color: c.text, backgroundColor: c.surface },
    idea: { alignItems: 'center', gap: 8, paddingVertical: 24 },
    ideaTitle: { fontFamily: fonts.display, fontSize: 24, color: c.text, textAlign: 'center' },
    ideaDesc: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: c.text, textAlign: 'center' },
    track: { height: 8, borderRadius: 4, backgroundColor: c.surfaceSoft, overflow: 'hidden' },
    fill: { height: '100%', backgroundColor: c.primary },
  });
