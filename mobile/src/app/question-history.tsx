/** Lịch sử câu hỏi (bước 2.3): các ngày trước, mới nhất trước, vẫn giữ luật khoá câu trả lời */
import { useCallback, useEffect, useState } from 'react';
import { Text } from 'react-native';
import { Body, Button, Card, EmptyState, ErrorText, Header, Screen } from '@/components/ui';
import { DailyAnswers, TopicChip } from '@/components/DailyAnswers';
import { May } from '@/components/Mascots';
import { useSession } from '@/lib/session';
import { api, errorMessage, type DailyHistory, type DailyQuestion } from '@/lib/api';
import { formatDay } from '@/lib/format';
import { fonts } from '@/theme/colors';
import { useTheme } from '@/theme/theme';

export default function QuestionHistory() {
  const { colors } = useTheme();
  const { me } = useSession();
  const [items, setItems] = useState<DailyQuestion[] | null>(null);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (before?: string) => {
    setLoading(true);
    try {
      const r = await api<DailyHistory>(`/daily/history${before ? `?before=${before}` : ''}`);
      setItems((prev) => (before && prev ? [...prev, ...r.items] : r.items));
      setNextBefore(r.nextBefore);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const myName = me?.user.displayName ?? 'Bạn';
  const partnerName = me?.partner?.displayName ?? 'Người ấy';

  return (
    <Screen>
      <Header title="Lịch sử câu hỏi" />
      <ErrorText>{error}</ErrorText>

      {items === null && !error ? <Body muted>Đang tải...</Body> : null}

      {items && items.length === 0 ? (
        <EmptyState
          art={<May size={130} />}
          title="Chưa có ngày nào"
          description="Câu hỏi của những ngày trước sẽ nằm ở đây. Ngày mai quay lại xem nhé!"
        />
      ) : null}

      {items?.map((d) => (
        <Card key={d.id}>
          <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 13, color: colors.primary }}>{formatDay(d.day)}</Text>
          <TopicChip topic={d.question.topic} />
          <Text style={{ fontFamily: fonts.displayBold, fontSize: 18, lineHeight: 25, color: colors.text }}>{d.question.text}</Text>
          {d.mine || d.partner.answered ? (
            <DailyAnswers daily={d} myName={myName} partnerName={partnerName} />
          ) : (
            <Body muted>Hôm đó hai bạn chưa trả lời câu này.</Body>
          )}
        </Card>
      ))}

      {nextBefore ? (
        <Button title="Xem thêm" variant="secondary" loading={loading} onPress={() => load(nextBefore)} />
      ) : null}
    </Screen>
  );
}
