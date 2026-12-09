/** Thiết lập cặp đôi (bước 1.5): ngày bắt đầu yêu, ảnh đôi, tên gọi của cặp */
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Body, Button, DateField, ErrorText, Header, Screen, TextField } from '@/components/ui';
import { Bong, May } from '@/components/Mascots';
import { Icon } from '@/components/Icon';
import { useSession } from '@/lib/session';
import { api, errorMessage } from '@/lib/api';
import { pickAndUploadImage } from '@/lib/upload';
import { fonts, radius } from '@/theme/colors';
import { useTheme } from '@/theme/theme';

export default function CoupleSetup() {
  const { me, refresh } = useSession();
  const { colors } = useTheme();
  const couple = me?.couple;
  const [startDate, setStartDate] = useState<Date | null>(couple?.startDate ? new Date(couple.startDate) : null);
  const [nickname, setNickname] = useState(couple?.nickname ?? '');
  const [cover, setCover] = useState(couple?.coverPhotoUrl ?? null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chooseCover = async () => {
    setError(null);
    setUploading(true);
    try {
      const url = await pickAndUploadImage('couple', [4, 3]);
      if (url) setCover(url);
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
      await api('/couple', { method: 'PATCH', body: { startDate, nickname: nickname.trim() || null, coverPhotoUrl: cover } });
      await refresh();
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <Header title="Thông tin cặp đôi" />
      <Body muted>Cả hai đều sửa được. Thay đổi hiện ngay trên máy người ấy.</Body>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Chọn ảnh đôi"
        onPress={chooseCover}
        disabled={uploading}
        style={[styles.cover, { backgroundColor: colors.blushSoft, borderColor: colors.border }]}
      >
        {cover ? (
          <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} />
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
            <Bong size={80} />
            <View style={{ marginLeft: -12 }}><May size={74} /></View>
          </View>
        )}
        <View style={[styles.coverBadge, { backgroundColor: colors.surface }]}>
          <Icon name="camera" size={18} color={colors.primary} />
          <Text style={{ fontFamily: fonts.bodyBlack, color: colors.primary }}>
            {uploading ? 'Đang tải…' : cover ? 'Đổi ảnh đôi' : 'Thêm ảnh đôi'}
          </Text>
        </View>
      </Pressable>

      <DateField label="Ngày bắt đầu yêu" value={startDate} onChange={setStartDate} />
      <TextField label="Tên gọi của cặp" value={nickname} onChangeText={setNickname} placeholder="VD: Cún & Mèo" maxLength={40} />

      <ErrorText>{error}</ErrorText>
      <Button title="Lưu" onPress={save} loading={saving} disabled={uploading} style={{ marginTop: 'auto' }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  cover: { height: 190, borderRadius: radius.lg, borderWidth: 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  coverBadge: {
    position: 'absolute', bottom: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill,
  },
});
