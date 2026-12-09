/** Hồ sơ & Cài đặt (bản đầu): sửa tên, ảnh, ngày sinh; chọn sáng/tối; đăng xuất */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar, Button, Card, DateField, ErrorText, Header, Label, Screen, TextField } from '@/components/ui';
import { Bong } from '@/components/Mascots';
import { Icon } from '@/components/Icon';
import { useSession } from '@/lib/session';
import { api, errorMessage, type ThemePref, type User } from '@/lib/api';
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
  const { me, setUser, signOut } = useSession();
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

      <Text style={s.note}>Thông báo, đổi mật khẩu, ngắt kết nối và xoá tài khoản sẽ có ở giai đoạn 9.</Text>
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
    note: { fontFamily: fonts.body, fontSize: 13, color: c.textMuted, textAlign: 'center', marginTop: 8 },
  });
