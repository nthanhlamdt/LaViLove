/**
 * Vườn tình yêu (giai đoạn 7): mỗi người tưới cây mỗi ngày cho cây lớn dần,
 * mở quà mỗi ngày nhận vật phẩm trang trí, chạm vào vườn để đặt vật phẩm, gửi ôm / hôn.
 */
import { useCallback, useRef, useState } from 'react';
import { Animated, type GestureResponderEvent, type HostInstance, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useFocusEffect } from 'expo-router';
import { Body, Button, Card, ErrorText, Header, Screen } from '@/components/ui';
import { useSession } from '@/lib/session';
import { api, errorMessage } from '@/lib/api';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

type Garden = {
  tree: { stage: number; name: string; emoji: string; growth: number; growthNeeded: number; next: { name: string; emoji: string; growthNeeded: number } | null };
  thirsty: boolean;
  wateredToday: { me: boolean; partner: boolean };
  giftOpenedToday: boolean;
  inventory: { key: string; name: string; emoji: string; rarity: 'common' | 'rare' | 'epic'; quantity: number; placed: number }[];
  placed: { id: string; key: string; emoji: string; x: number; y: number }[];
};

const RARITY = { common: 'Thường', rare: 'Hiếm ✨', epic: 'Cực hiếm 🌟' };

export default function GardenScreen() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const { me } = useSession();
  const partnerName = me?.partner?.displayName ?? 'Người ấy';
  const [g, setG] = useState<Garden | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [size, setSize] = useState({ w: 1, h: 1 });
  const gardenRef = useRef<HostInstance>(null);
  const bounce = useRef(new Animated.Value(1)).current;
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => api<{ garden: Garden }>('/garden').then((r) => setG(r.garden)).catch((e) => setError(errorMessage(e))), []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const run = async (key: string, fn: () => Promise<void>) => {
    setError(null);
    setMsg(null);
    setBusy(key);
    try { await fn(); } catch (e) { setError(errorMessage(e)); } finally { setBusy(null); }
  };

  const water = () => run('water', async () => {
    const r = await api<{ garden: Garden; growth: number; stageUp: { name: string; emoji: string } | null }>('/garden/water', { body: {} });
    setG(r.garden);
    bounce.setValue(0.8);
    Animated.spring(bounce, { toValue: 1, friction: 3, tension: 120, useNativeDriver: true }).start();
    setMsg(r.stageUp ? `Cây đã lớn thành ${r.stageUp.emoji} ${r.stageUp.name}!` : `Cây lớn thêm ${r.growth} 💧${r.growth > 10 ? ' (cả hai cùng tưới nên được thưởng)' : ''}`);
  });

  const gift = () => run('gift', async () => {
    const r = await api<{ item: { emoji: string; name: string; rarity: keyof typeof RARITY }; garden: Garden }>('/garden/gift', { body: {} });
    setG(r.garden);
    setMsg(`🎁 Bạn nhận được ${r.item.emoji} ${r.item.name} (${RARITY[r.item.rarity]}). Chọn nó rồi chạm vào vườn để đặt nhé!`);
  });

  const hug = (kind: 'hug' | 'kiss') => run(kind, async () => {
    const r = await api<{ delivered: 'live' | 'push' }>('/garden/hug', { body: { kind } });
    setMsg(r.delivered === 'live' ? `${partnerName} đang mở app và đã nhận được ngay! 💞` : `Đã gửi thông báo tới ${partnerName} 💌`);
  });

  const place = (e: GestureResponderEvent) => {
    if (!selected || !gardenRef.current) return;
    // Toạ độ chạm so với khung vườn (pageX/pageY có trên cả điện thoại lẫn web)
    const { pageX, pageY } = e.nativeEvent;
    gardenRef.current.measureInWindow((gx, gy, w, h) => {
      const x = Math.min(Math.max((pageX - gx) / (w || 1), 0.05), 0.95);
      const y = Math.min(Math.max((pageY - gy) / (h || 1), 0.05), 0.95);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      placeAt(x, y);
    });
  };

  const placeAt = (x: number, y: number) => {
    if (!selected) return;
    void run('place', async () => {
      const r = await api<{ garden: Garden }>('/garden/place', { body: { itemKey: selected, x, y } });
      setG(r.garden);
      const item = r.garden.inventory.find((i) => i.key === selected);
      if (!item || item.quantity <= item.placed) setSelected(null);
    });
  };

  const unplace = (id: string) => run('place', async () => {
    setG((await api<{ garden: Garden }>(`/garden/place/${id}`, { method: 'DELETE' })).garden);
  });

  if (!g) {
    return (
      <Screen>
        <Header title="Vườn tình yêu" />
        {error ? <ErrorText>{error}</ErrorText> : <Body muted>Đang tải...</Body>}
      </Screen>
    );
  }

  const pct = g.tree.next ? (g.tree.growth - g.tree.growthNeeded) / (g.tree.next.growthNeeded - g.tree.growthNeeded) : 1;
  return (
    <Screen>
      <Header title="Vườn tình yêu" />

      <Pressable
        ref={gardenRef}
        style={s.garden}
        onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        onPress={place}
        accessibilityLabel={selected ? 'Chạm để đặt vật phẩm' : 'Khu vườn'}
      >
        <Svg width={size.w} height={size.h} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={g.thirsty ? colors.butter : colors.lilac} />
              <Stop offset="1" stopColor={colors.blushSoft} />
            </LinearGradient>
            <LinearGradient id="hill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={g.thirsty ? '#D9C79A' : '#A8E6C9'} />
              <Stop offset="1" stopColor={g.thirsty ? '#C2AE7E' : '#7FD3AE'} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={size.w} height={size.h} fill="url(#sky)" />
          <Circle cx={size.w * 0.84} cy={size.h * 0.18} r={26} fill="#FFE08A" opacity={0.9} />
          <Ellipse cx={size.w * 0.2} cy={size.h * 0.2} rx={34} ry={12} fill="#FFFFFF" opacity={0.8} />
          <Ellipse cx={size.w * 0.32} cy={size.h * 0.16} rx={24} ry={10} fill="#FFFFFF" opacity={0.8} />
          <Ellipse cx={size.w * 0.5} cy={size.h * 1.08} rx={size.w * 0.8} ry={size.h * 0.42} fill="url(#hill)" />
        </Svg>
        <Animated.Text style={[s.tree, g.thirsty && { opacity: 0.6 }, { transform: [{ scale: bounce }] }]}>{g.tree.emoji}</Animated.Text>
        {g.placed.map((p) => (
          <Pressable key={p.id} onLongPress={() => unplace(p.id)} style={[s.placed, { left: p.x * size.w - 18, top: p.y * size.h - 18 }]} accessibilityLabel="Giữ để cất vật phẩm">
            <Text style={{ fontSize: 30 }}>{p.emoji}</Text>
          </Pressable>
        ))}
        {selected ? <Text style={s.hintTop}>Chạm vào vườn để đặt · giữ lâu một món để cất</Text> : null}
      </Pressable>

      <Card style={{ gap: 8 }}>
        <Text style={s.treeName}>{g.tree.name}{g.thirsty ? ' · đang khát nước 🥀' : ''}</Text>
        <View style={s.track}><View style={[s.fill, { width: `${Math.round(pct * 100)}%` }]} /></View>
        <Text style={s.small}>{g.tree.next ? `Còn ${g.tree.next.growthNeeded - g.tree.growth} điểm nữa thành ${g.tree.next.emoji} ${g.tree.next.name}` : 'Cây đã lớn nhất rồi! 🌸'}</Text>
        <Text style={s.small}>Hôm nay: bạn {g.wateredToday.me ? 'đã tưới ✅' : 'chưa tưới'} · {partnerName} {g.wateredToday.partner ? 'đã tưới ✅' : 'chưa tưới'}</Text>
      </Card>

      <View style={s.row}>
        <Button title={g.wateredToday.me ? 'Đã tưới 💧' : '💧 Tưới cây'} style={{ flex: 1 }} disabled={g.wateredToday.me || !!busy} loading={busy === 'water'} onPress={water} />
        <Button title={g.giftOpenedToday ? 'Mai mở tiếp 🎁' : '🎁 Mở quà'} variant="lavender" style={{ flex: 1 }} disabled={g.giftOpenedToday || !!busy} loading={busy === 'gift'} onPress={gift} />
      </View>
      <View style={s.row}>
        <Button title="🤗 Gửi ôm" variant="secondary" style={{ flex: 1 }} loading={busy === 'hug'} disabled={!!busy} onPress={() => hug('hug')} />
        <Button title="😘 Gửi hôn" variant="secondary" style={{ flex: 1 }} loading={busy === 'kiss'} disabled={!!busy} onPress={() => hug('kiss')} />
      </View>
      {msg ? <Card style={{ backgroundColor: colors.surfaceSoft }}><Text style={s.msg}>{msg}</Text></Card> : null}
      <ErrorText>{error}</ErrorText>

      <Text style={s.section}>Kho đồ ({g.inventory.length})</Text>
      {g.inventory.length === 0 ? <Body muted>Mở quà mỗi ngày để nhận đồ trang trí cho vườn nhé!</Body> : null}
      <View style={s.inv}>
        {g.inventory.map((i) => {
          const left = i.quantity - i.placed;
          const on = selected === i.key;
          return (
            <Pressable key={i.key} disabled={left <= 0} onPress={() => setSelected(on ? null : i.key)} style={[s.invItem, on && { borderColor: colors.primary }, left <= 0 && { opacity: 0.45 }]} accessibilityLabel={`${i.name}, còn ${left}`}>
              <Text style={{ fontSize: 28 }}>{i.emoji}</Text>
              <Text style={s.invName} numberOfLines={1}>{i.name}</Text>
              <Text style={s.small}>{left}/{i.quantity} · {RARITY[i.rarity]}</Text>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    garden: { height: 300, borderRadius: radius.lg, backgroundColor: c.mint, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 34 },
    tree: { fontSize: 120 },
    placed: { position: 'absolute', width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
    hintTop: { position: 'absolute', top: 8, fontFamily: fonts.bodyBold, fontSize: 12, color: c.text },
    treeName: { fontFamily: fonts.display, fontSize: 20, color: c.text },
    track: { height: 10, borderRadius: 5, backgroundColor: c.surfaceSoft, overflow: 'hidden' },
    fill: { height: '100%', backgroundColor: c.primary },
    small: { fontFamily: fonts.body, fontSize: 12, color: c.textMuted },
    row: { flexDirection: 'row', gap: 10 },
    msg: { fontFamily: fonts.bodySemi, fontSize: 14, color: c.text, lineHeight: 20 },
    section: { fontFamily: fonts.display, fontSize: 20, color: c.text },
    inv: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    invItem: { width: '30%', alignItems: 'center', gap: 2, padding: 8, borderRadius: radius.md, borderWidth: 2, borderColor: c.border, backgroundColor: c.surface },
    invName: { fontFamily: fonts.bodyBlack, fontSize: 12, color: c.text },
  });
