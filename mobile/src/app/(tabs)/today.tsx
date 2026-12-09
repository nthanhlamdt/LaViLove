/**
 * Tab Hôm nay: câu hỏi mỗi ngày (bước 2.2).
 * Trả lời riêng. Người ấy trả lời trước thì mình thấy "🔒". Cả hai xong thì hiện song song.
 */
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Body, Button, Card, EmptyState, ErrorText, TextField } from '@/components/ui';
import { DailyAnswers, TopicChip } from '@/components/DailyAnswers';
import { Bong, May, Sparkle } from '@/components/Mascots';
import { Icon } from '@/components/Icon';
import { useSession } from '@/lib/session';
import { api, errorMessage, type DailyQuestion } from '@/lib/api';
import { formatDay } from '@/lib/format';
import { fonts, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

export default function Today() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const { me } = useSession();
  const [daily, setDaily] = useState<DailyQuestion | null>(null);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ daily: DailyQuestion }>('/daily/today');
      setDaily(r.daily);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  // Mỗi lần mở tab thì tải lại: người ấy có thể vừa trả lời, hoặc đã sang ngày mới
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const submit = async () => {
    setError(null);
    if (!draft.trim()) return setError('Hãy viết câu trả lời nhé');
    setSaving(true);
    try {
      const r = await api<{ daily: DailyQuestion }>('/daily/today/answer', { body: { text: draft.trim() } });
      setDaily(r.daily);
      setEditing(false);
      setDraft('');
    } catch (e) {
      setError(errorMessage(e));
      void load(); // ví dụ người ấy vừa trả lời nên không sửa được nữa
    } finally {
      setSaving(false);
    }
  };

  const myName = me?.user.displayName ?? 'Bạn';
  const partnerName = me?.partner?.displayName ?? 'Người ấy';
  const showForm = daily && (!daily.mine || editing);

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <View style={s.topRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.kicker}>{daily ? formatDay(daily.day) : 'Hôm nay'}</Text>
            <Text style={s.title}>Câu hỏi hôm nay</Text>
          </View>
          <Sparkle size={26} />
        </View>

        {!daily && !error ? <Body muted>Đang tải câu hỏi...</Body> : null}

        {!daily && error ? (
          <EmptyState
            art={<Bong size={130} mood="sleepy" />}
            title="Chưa tải được câu hỏi"
            description={error}
            action={<Button title="Thử lại" variant="secondary" onPress={load} />}
          />
        ) : null}

        {daily ? (
          <>
            <Card style={s.questionCard}>
              <TopicChip topic={daily.question.topic} />
              <Text style={s.question}>{daily.question.text}</Text>
            </Card>

            {showForm ? (
              <Card>
                {daily.partner.answered && !daily.mine ? (
                  <Text style={s.nudge}>🔒 {partnerName} đã trả lời, hãy trả lời để mở nhé!</Text>
                ) : null}
                <TextField
                  label={editing ? 'Sửa câu trả lời' : 'Câu trả lời của bạn'}
                  value={draft}
                  onChangeText={setDraft}
                  placeholder="Viết thật lòng nhé..."
                  multiline
                  maxLength={2000}
                  style={{ minHeight: 110, paddingTop: 14, textAlignVertical: 'top' }}
                  hint="Người ấy chỉ thấy câu trả lời của bạn sau khi cũng trả lời."
                />
                <ErrorText>{error}</ErrorText>
                <Button title={editing ? 'Lưu thay đổi' : 'Gửi câu trả lời'} onPress={submit} loading={saving} />
                {editing ? <Button title="Huỷ" variant="ghost" onPress={() => { setEditing(false); setError(null); }} /> : null}
              </Card>
            ) : (
              <>
                {daily.revealed ? (
                  <View style={s.revealRow}>
                    <Bong size={46} mood="wow" />
                    <Text style={s.revealText}>Cả hai đã trả lời!</Text>
                    <May size={46} />
                  </View>
                ) : (
                  <Body muted style={{ textAlign: 'center' }}>Đang chờ {partnerName} trả lời 💭</Body>
                )}
                <DailyAnswers daily={daily} myName={myName} partnerName={partnerName} />
                <ErrorText>{error}</ErrorText>
                {daily.canEdit ? (
                  <Button
                    title="Sửa câu trả lời"
                    variant="secondary"
                    onPress={() => { setDraft(daily.mine?.text ?? ''); setEditing(true); setError(null); }}
                  />
                ) : null}
              </>
            )}
          </>
        ) : null}

        <Text style={s.section}>Kết nối</Text>
        <View style={s.connectRow}>
          <Card style={s.connect} onPress={() => router.push('/mood')}>
            <Icon name="smile" color={colors.primary} />
            <Text style={s.connectText}>Tâm trạng</Text>
          </Card>
          <Card style={s.connect} onPress={() => router.push('/messages')}>
            <Icon name="heart" color={colors.primary} />
            <Text style={s.connectText}>Lời yêu thương</Text>
          </Card>
          <Card style={s.connect} onPress={() => router.push('/letters')}>
            <Icon name="mail" color={colors.primary} />
            <Text style={s.connectText}>Thư hẹn giờ</Text>
          </Card>
        </View>

        <Card onPress={() => router.push('/question-history')} style={s.linkRow}>
          <Icon name="clock" color={colors.lavender} />
          <Text style={s.linkText}>Lịch sử câu hỏi</Text>
          <Icon name="next" color={colors.textMuted} size={20} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { padding: 20, gap: 16, flexGrow: 1 },
    topRow: { flexDirection: 'row', alignItems: 'center' },
    kicker: { fontFamily: fonts.bodyBlack, fontSize: 13, color: c.primary },
    title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: c.text },
    questionCard: { backgroundColor: c.surface, borderWidth: 2, borderColor: c.blush, paddingVertical: 20, gap: 12 },
    question: { fontFamily: fonts.displayBold, fontSize: 22, lineHeight: 30, color: c.text },
    nudge: { fontFamily: fonts.bodyBold, fontSize: 14, color: c.lavender },
    revealRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
    revealText: { fontFamily: fonts.display, fontSize: 20, color: c.primary },
    section: { fontFamily: fonts.display, fontSize: 22, color: c.text, marginTop: 4 },
    connectRow: { flexDirection: 'row', gap: 10 },
    connect: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 16, paddingHorizontal: 8 },
    connectText: { fontFamily: fonts.bodyBlack, fontSize: 13, color: c.text, textAlign: 'center' },
    linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    linkText: { flex: 1, fontFamily: fonts.bodyBlack, fontSize: 16, color: c.text },
  });
