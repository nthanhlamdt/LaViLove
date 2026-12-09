/** Tạo hồ sơ: ảnh đại diện + ngày sinh (bước 1.3). Có thể bỏ qua. */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Body, Button, DateField, ErrorText, Screen, Title } from '@/components/ui';
import { Bong } from '@/components/Mascots';
import { Icon } from '@/components/Icon';
import { useSession } from '@/lib/session';
import { api, errorMessage, type User } from '@/lib/api';
import { pickAndUploadImage } from '@/lib/upload';
import { fonts } from '@/theme/colors';
import { useTheme } from '@/theme/theme';

export default function Onboarding() {
  const { me, setUser, signOut } = useSession();
  const { colors } = useTheme();
  const user = me?.user;
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? null);
  const [birthday, setBirthday] = useState<Date | null>(user?.birthday ? new Date(user.birthday) : null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chooseAvatar = async () => {
    setError(null);
    setUploading(true);
    try {
      const url = await pickAndUploadImage('avatar');
      if (url) setAvatarUrl(url);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      const res = await api<{ user: User }>('/me', { method: 'PATCH', body: { avatarUrl, birthday } });
      setUser(res.user);
      router.push('/pair');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ fontFamily: fonts.bodyBold, color: colors.textMuted }}>Bước 1 / 2</Text>
        <Button title="Bỏ qua" variant="ghost" onPress={() => router.push('/pair')} />
      </View>
      <Title>Chào {user?.displayName}!</Title>
      <Body muted>Thêm ảnh và ngày sinh để người ấy nhận ra bạn, và app nhắc sinh nhật cho cả hai.</Body>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Chọn ảnh đại diện"
        onPress={chooseAvatar}
        disabled={uploading}
        style={styles.avatarWrap}
      >
        <Avatar uri={avatarUrl} size={128} fallback={<Bong size={100} />} />
        <View style={[styles.cameraBadge, { backgroundColor: colors.primary, borderColor: colors.surface }]}>
          <Icon name="camera" size={18} color={colors.onPrimary} />
        </View>
      </Pressable>
      <Text style={{ textAlign: 'center', fontFamily: fonts.bodyBold, color: colors.textMuted }}>
        {uploading ? 'Đang tải ảnh lên…' : 'Chạm để chọn ảnh'}
      </Text>

      <DateField label="Ngày sinh" value={birthday} onChange={setBirthday} />

      <ErrorText>{error}</ErrorText>
      <Button title="Tiếp tục" onPress={save} loading={saving} disabled={uploading} style={{ marginTop: 'auto' }} />
      <Button title="Đăng xuất" variant="ghost" onPress={signOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatarWrap: { alignSelf: 'center', marginTop: 8 },
  cameraBadge: {
    position: 'absolute', right: 4, bottom: 4, width: 40, height: 40, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center', borderWidth: 3,
  },
});
