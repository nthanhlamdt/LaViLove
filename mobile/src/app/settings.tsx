/**
 * Hồ sơ & Cài đặt: sửa tên, ảnh, ngày sinh; sáng/tối và bộ màu theo cấp độ; bật/tắt thông báo, giờ chào;
 * đổi mật khẩu; ngắt kết nối; xoá tài khoản; đăng xuất.
 */
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Button, Card, DateField, ErrorText, Header, Label, Screen, TextField } from '@/components/ui';
import { Bong } from '@/components/Mascots';
import { Icon } from '@/components/Icon';
import { useSession } from '@/lib/session';
import { api, errorMessage, type NotificationSettings, type ThemePref, type User } from '@/lib/api';
import { confirmDelete } from '@/lib/confirm';
import { paletteFor } from '@/theme/colors';
import { pickAndUploadImage } from '@/lib/upload';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

const THEMES: { value: ThemePref; label: string }[] = [
  { value: 'light', label: 'Sáng' },
  { value: 'dark', label: 'Tối' },
  { value: 'system', label: 'Theo máy' },
];

export default function Settings() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const { me, setUser, signOut, refresh } = useSession();
  const user = me!.user;
  const [displayName, setDisplayName] = useState(user.displayName);
  const [birthday, setBirthday] = useState<Date | null>(user.birthday ? new Date(user.birthday) : null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const patch = async (body: Record<string, unknown>) => {
    const res = await api<{ user: User }>('/me', { method: 'PATCH', body });
    setUser(res.user);
  };

  const changeAvatar = async () => {
    setError(null);
    setUploading(true);
    try {
      const url = await pickAndUploadImage('avatar');
      if (url) await patch({ avatarUrl: url });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const saveProfile = async () => {
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      await patch({ displayName: displayName.trim(), birthday });
      setMessage('Đã lưu hồ sơ 💖');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const setTheme = (theme: ThemePref) => {
    // Đổi ngay trên máy cho mượt, rồi mới lưu lên máy chủ
    setUser({ ...user, settings: { ...user.settings, theme } });
    patch({ settings: { theme } }).catch((e) => setError(errorMessage(e)));
  };

  const current = user.settings?.theme ?? 'system';

  /* ---------- Bộ màu ---------- */
  const [packs, setPacks] = useState<{ key: string; name: string; minLevel: number; unlocked: boolean }[]>([]);
  useEffect(() => {
    api<{ themes: typeof packs }>('/me/themes').then((r) => setPacks(r.themes)).catch(() => undefined);
  }, []);
  const pack = user.settings?.colorPack ?? 'cotton-candy';
  const setPack = (colorPack: string) => {
    const prev = user;
    setUser({ ...user, settings: { ...user.settings, colorPack } });
    patch({ settings: { colorPack } }).catch((e) => { setUser(prev); setError(errorMessage(e)); });
  };

  /* ---------- Thông báo ---------- */
  const noti: NotificationSettings = { messages: true, dailyQuestion: true, challenges: true, games: true, dates: true, morningTime: '07:30', eveningTime: '22:00', ...user.settings?.notifications };
  const [morning, setMorning] = useState(noti.morningTime ?? '');
  const [evening, setEvening] = useState(noti.eveningTime ?? '');
  const setNoti = (next: NotificationSettings) => {
    const prev = user;
    setUser({ ...user, settings: { ...user.settings, notifications: { ...noti, ...next } } });
    patch({ settings: { notifications: next } }).catch((e) => { setUser(prev); setError(errorMessage(e)); });
  };
  const saveTimes = () => {
    setError(null);
    const ok = (t: string) => t === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
    if (!ok(morning) || !ok(evening)) return setError('Giờ phải có dạng 07:30 (để trống = không nhắc)');
    setNoti({ morningTime: morning || null, eveningTime: evening || null });
    setMessage('Đã lưu giờ chào 💖');
  };

  /* ---------- Tài khoản ---------- */
  const [pwOpen, setPwOpen] = useState(false);
  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNext, setPwNext] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [delOpen, setDelOpen] = useState(false);
  const [delPassword, setDelPassword] = useState('');

  const changePassword = async () => {
    setError(null);
    setMessage(null);
    setBusy('pw');
    try {
      await api('/auth/change-password', { body: { current: pwCurrent, next: pwNext } });
      setPwOpen(false); setPwCurrent(''); setPwNext('');
      setMessage('Đã đổi mật khẩu 🔐');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const disconnect = async () => {
    const name = me?.partner?.displayName ?? 'người ấy';
    if (!(await confirmDelete(`Ngắt kết nối với ${name}? Không gian chung sẽ bị khoá ngay. Dữ liệu được giữ 30 ngày rồi xoá vĩnh viễn.`, 'Ngắt kết nối'))) return;
    setBusy('dc');
    try {
      await api('/couple/disconnect', { body: {} });
      await refresh();
      router.replace('/');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const deleteAccount = async () => {
    setError(null);
    if (!(await confirmDelete('Xoá vĩnh viễn tài khoản? Không thể hoàn tác.', 'Xoá tài khoản'))) return;
    setBusy('del');
    try {
      await api('/me', { method: 'DELETE', body: { password: delPassword } });
      await signOut();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(null);
    }
  };

  return (
    <Screen>
      <Header title="Hồ sơ & cài đặt" />

      <Card style={{ alignItems: 'center', gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Đổi ảnh đại diện" onPress={changeAvatar} disabled={uploading}>
          <Avatar uri={user.avatarUrl} size={96} fallback={<Bong size={80} />} />
          <View style={[s.badge, { backgroundColor: colors.primary, borderColor: colors.surface }]}>
            <Icon name="camera" size={16} color={colors.onPrimary} />
          </View>
        </Pressable>
        <Text style={s.email}>{uploading ? 'Đang tải ảnh…' : user.email}</Text>
      </Card>

      <TextField label="Tên hiển thị" value={displayName} onChangeText={setDisplayName} maxLength={40} />
      <DateField label="Ngày sinh" value={birthday} onChange={setBirthday} />
      {message ? <Text style={s.ok}>{message}</Text> : null}
      <ErrorText>{error}</ErrorText>
      <Button title="Lưu hồ sơ" variant="lavender" onPress={saveProfile} loading={saving} />

      <View style={{ gap: 8, marginTop: 8 }}>
        <Label>Giao diện</Label>
        <View style={s.segment} accessibilityRole="radiogroup">
          {THEMES.map((t) => (
            <Pressable
              key={t.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: current === t.value }}
              onPress={() => setTheme(t.value)}
              style={[s.segItem, current === t.value && s.segActive]}
            >
              <Text style={[s.segText, current === t.value && s.segTextActive]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {packs.length ? (
        <View style={{ gap: 8 }}>
          <Label>Bộ màu (mở thêm khi lên cấp)</Label>
          <View style={s.packs}>
            {packs.map((p) => {
              const pal = paletteFor(false, p.key);
              const on = pack === p.key;
              return (
                <Pressable
                  key={p.key}
                  disabled={!p.unlocked}
                  onPress={() => setPack(p.key)}
                  style={[s.pack, on && { borderColor: colors.primary }, !p.unlocked && { opacity: 0.5 }]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on, disabled: !p.unlocked }}
                  accessibilityLabel={`${p.name}${p.unlocked ? '' : `, mở ở cấp ${p.minLevel}`}`}
                >
                  <View style={s.swatches}>
                    {[pal.primary, pal.lavender, pal.blush].map((c, i) => <View key={i} style={[s.swatch, { backgroundColor: c }]} />)}
                  </View>
                  <Text style={s.packName}>{p.name}</Text>
                  <Text style={s.packSub}>{p.unlocked ? (on ? 'Đang dùng' : 'Đã mở') : `🔒 Cấp ${p.minLevel}`}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <Card style={{ gap: 4 }}>
        <Label>Thông báo</Label>
        {([
          ['messages', 'Tin nhắn, ôm, hôn'],
          ['dailyQuestion', 'Câu hỏi mỗi ngày'],
          ['challenges', 'Thử thách và nhiệm vụ'],
          ['games', 'Trò chơi'],
          ['dates', 'Lịch hẹn, kế hoạch'],
        ] as const).map(([k, label]) => (
          <View key={k} style={s.switchRow}>
            <Text style={s.switchText}>{label}</Text>
            <Switch value={noti[k] !== false} onValueChange={(v) => setNoti({ [k]: v })} trackColor={{ true: colors.primary }} accessibilityLabel={label} />
          </View>
        ))}
        <View style={s.timeRow}>
          <View style={{ flex: 1 }}><TextField label="☀️ Chào sáng" value={morning} onChangeText={setMorning} placeholder="07:30" maxLength={5} keyboardType="numbers-and-punctuation" /></View>
          <View style={{ flex: 1 }}><TextField label="🌙 Chúc ngủ ngon" value={evening} onChangeText={setEvening} placeholder="22:00" maxLength={5} keyboardType="numbers-and-punctuation" /></View>
        </View>
        <Button title="Lưu giờ chào" variant="ghost" onPress={saveTimes} />
      </Card>

      <Card style={{ gap: 10 }}>
        <Label>Tài khoản</Label>
        {pwOpen ? (
          <>
            <TextField label="Mật khẩu hiện tại" value={pwCurrent} onChangeText={setPwCurrent} secureTextEntry autoComplete="current-password" />
            <TextField label="Mật khẩu mới" value={pwNext} onChangeText={setPwNext} secureTextEntry autoComplete="new-password" hint="Ít nhất 8 ký tự" />
            <Button title="Đổi mật khẩu" loading={busy === 'pw'} onPress={changePassword} />
            <Button title="Huỷ" variant="ghost" onPress={() => setPwOpen(false)} />
          </>
        ) : (
          <Button title="🔐 Đổi mật khẩu" variant="secondary" onPress={() => setPwOpen(true)} />
        )}
        {me?.couple ? <Button title="💔 Ngắt kết nối" variant="secondary" loading={busy === 'dc'} onPress={disconnect} /> : null}
        {delOpen ? (
          <>
            <Text style={s.note}>Tài khoản và dữ liệu cá nhân sẽ bị xoá. Nếu đang ghép đôi, cặp đôi sẽ được ngắt kết nối trước.</Text>
            <TextField label="Nhập mật khẩu để xác nhận" value={delPassword} onChangeText={setDelPassword} secureTextEntry />
            <Button title="Xoá vĩnh viễn" variant="danger" loading={busy === 'del'} disabled={!delPassword} onPress={deleteAccount} />
            <Button title="Huỷ" variant="ghost" onPress={() => setDelOpen(false)} />
          </>
        ) : (
          <Button title="Xoá tài khoản" variant="ghost" onPress={() => setDelOpen(true)} />
        )}
      </Card>
      {message ? <Text style={s.ok}>{message}</Text> : null}
      <ErrorText>{error}</ErrorText>
      <Button
        title="Đăng xuất"
        variant="danger"
        icon={<Icon name="logout" size={20} color={colors.danger} />}
        onPress={signOut}
        style={{ marginTop: 'auto' }}
      />
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    badge: {
      position: 'absolute', right: 0, bottom: 0, width: 34, height: 34, borderRadius: 17,
      alignItems: 'center', justifyContent: 'center', borderWidth: 3,
    },
    email: { fontFamily: fonts.bodySemi, fontSize: 14, color: c.textMuted },
    ok: { fontFamily: fonts.bodyBold, fontSize: 14, color: c.success, textAlign: 'center' },
    segment: { flexDirection: 'row', gap: 6, padding: 6, backgroundColor: c.blushSoft, borderRadius: 18 },
    segItem: { flex: 1, height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
    segActive: { backgroundColor: c.surface },
    segText: { fontFamily: fonts.bodyBold, fontSize: 15, color: c.textMuted },
    segTextActive: { fontFamily: fonts.bodyBlack, color: c.primary },
    packs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    pack: { width: '31%', padding: 8, gap: 4, borderRadius: radius.md, borderWidth: 2, borderColor: c.border, backgroundColor: c.surface, alignItems: 'center' },
    swatches: { flexDirection: 'row', gap: 3 },
    swatch: { width: 18, height: 18, borderRadius: 9 },
    packName: { fontFamily: fonts.bodyBlack, fontSize: 12, color: c.text },
    packSub: { fontFamily: fonts.body, fontSize: 11, color: c.textMuted },
    switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
    switchText: { fontFamily: fonts.bodySemi, fontSize: 15, color: c.text },
    timeRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
    note: { fontFamily: fonts.body, fontSize: 13, color: c.textMuted, textAlign: 'center', marginTop: 8 },
  });
