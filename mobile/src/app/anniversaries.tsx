/** Ngày kỷ niệm (bước 1.6): danh sách, thêm, sửa, xoá (chỉ người tạo) */
import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Body, Button, Card, DateField, EmptyState, ErrorText, Header, IconButton, Screen, TextField } from '@/components/ui';
import { Bong } from '@/components/Mascots';
import { Icon } from '@/components/Icon';
import { useSession } from '@/lib/session';
import { api, errorMessage, type Anniversary } from '@/lib/api';
import { formatDay } from '@/lib/format';
import { fonts, radius } from '@/theme/colors';
import { useTheme } from '@/theme/theme';

type Draft = { id?: string; title: string; date: Date | null; repeatsYearly: boolean };

function confirm(message: string) {
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm?.(message) ?? true);
  return new Promise<boolean>((resolve) =>
    Alert.alert('Xác nhận', message, [
      { text: 'Huỷ', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Xoá', style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

export default function Anniversaries() {
  const { me, refresh } = useSession();
  const { colors } = useTheme();
  const [list, setList] = useState<Anniversary[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<{ anniversaries: Anniversary[] }>('/couple/anniversaries')
      .then((r) => setList(r.anniversaries))
      .catch((e) => setError(errorMessage(e)));
  }, []);

  useEffect(load, [load]);

  const save = async () => {
    if (!draft) return;
    setError(null);
    if (!draft.title.trim()) return setError('Hãy đặt tên cho ngày này');
    if (!draft.date) return setError('Ngày chưa hợp lệ');
    setSaving(true);
    try {
      const body = { title: draft.title.trim(), date: draft.date, repeatsYearly: draft.repeatsYearly };
      if (draft.id) await api(`/couple/anniversaries/${draft.id}`, { method: 'PATCH', body });
      else await api('/couple/anniversaries', { body });
      setDraft(null);
      load();
      void refresh(); // để trang chủ cập nhật "sắp tới"
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (a: Anniversary) => {
    if (!(await confirm(`Xoá "${a.title}"?`))) return;
    try {
      await api(`/couple/anniversaries/${a.id}`, { method: 'DELETE' });
      load();
      void refresh();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  if (draft) {
    return (
      <Screen>
        <Header title={draft.id ? 'Sửa ngày kỷ niệm' : 'Thêm ngày kỷ niệm'} onBack={() => { setDraft(null); setError(null); }} />
        <TextField label="Tên ngày" value={draft.title} onChangeText={(title) => setDraft({ ...draft, title })} placeholder="VD: Lần đầu đi Đà Lạt" maxLength={60} />
        <DateField label="Ngày" value={draft.date} onChange={(date) => setDraft({ ...draft, date })} />
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 16, color: colors.text }}>Lặp lại hằng năm</Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>App nhắc mỗi năm vào ngày này</Text>
          </View>
          <Switch
            value={draft.repeatsYearly}
            onValueChange={(repeatsYearly) => setDraft({ ...draft, repeatsYearly })}
            trackColor={{ true: colors.primary, false: colors.border }}
            accessibilityLabel="Lặp lại hằng năm"
          />
        </Card>
        <ErrorText>{error}</ErrorText>
        <Button title="Lưu" onPress={save} loading={saving} style={{ marginTop: 'auto' }} />
      </Screen>
    );
  }

  const newDraft = () => setDraft({ title: '', date: null, repeatsYearly: true });

  return (
    <Screen>
      <Header
        title="Ngày kỷ niệm"
        right={<IconButton label="Thêm ngày kỷ niệm" onPress={newDraft}><Icon name="plus" color={colors.primary} /></IconButton>}
      />
      <Body muted>Sinh nhật và ngày yêu nhau được tính tự động. Thêm những ngày đặc biệt khác ở đây.</Body>
      <ErrorText>{error}</ErrorText>

      {list && list.length === 0 ? (
        <EmptyState
          art={<Bong size={130} mood="wow" />}
          title="Chưa có ngày đặc biệt"
          description="Lần đầu gặp nhau, lần đầu nắm tay... Lưu lại để không bao giờ quên."
          action={<Button title="Thêm ngày đầu tiên" onPress={newDraft} />}
        />
      ) : (
        list?.map((a) => {
          const mine = a.createdBy === me?.user.id;
          return (
            <Card key={a.id} style={styles.row} onPress={mine ? () => setDraft({ id: a.id, title: a.title, date: new Date(a.date), repeatsYearly: a.repeatsYearly }) : undefined}>
              <View style={[styles.icon, { backgroundColor: colors.blush }]}>
                <Icon name="calendar" color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 16, color: colors.text }} numberOfLines={1}>{a.title}</Text>
                <Text style={{ fontFamily: fonts.bodySemi, fontSize: 13, color: colors.textMuted }}>
                  {formatDay(a.date)}{a.repeatsYearly ? ' · hằng năm' : ''}{mine ? '' : ' · người ấy thêm'}
                </Text>
              </View>
              {mine ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Xoá ${a.title}`} onPress={() => remove(a)} hitSlop={10}>
                  <Icon name="trash" color={colors.danger} size={20} />
                </Pressable>
              ) : null}
            </Card>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  icon: { width: 44, height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
});
