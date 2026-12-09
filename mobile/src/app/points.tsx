/** Điểm & cấp độ (bước 3.3): tổng điểm, thanh cấp độ, lịch sử cộng điểm */
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Body, Button, Card, ErrorText, Header, Screen } from '@/components/ui';
import { LevelBar } from '@/components/LevelBar';
import { useSession } from '@/lib/session';
import { api, errorMessage, POINT_REASONS, type LevelInfo, type PointLogItem } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import { fonts, type Palette } from '@/theme/colors';
import { useStyles } from '@/theme/theme';

type Res = { level: LevelInfo; logs: PointLogItem[]; nextBefore: string | null };

export default function Points() {
  const s = useStyles(makeStyles);
  const { me } = useSession();
  const [level, setLevel] = useState<LevelInfo | null>(null);
  const [logs, setLogs] = useState<PointLogItem[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (before?: string) => {
    try {
      const r = await api<Res>(`/challenges/points${before ? `?before=${encodeURIComponent(before)}` : ''}`);
      setLevel(r.level);
      setLogs((prev) => (before ? [...prev, ...r.logs] : r.logs));
      setNextBefore(r.nextBefore);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const who = (userId: string | null) =>
    !userId ? 'Cả hai' : userId === me?.user.id ? 'Bạn' : me?.partner?.displayName ?? 'Người ấy';

  return (
    <Screen>
      <Header title="Điểm & cấp độ" />
      <ErrorText>{error}</ErrorText>
      {level ? <LevelBar level={level} /> : null}
      <Body muted>Kiếm điểm bằng cách trả lời câu hỏi mỗi ngày (+5 mỗi người) và hoàn thành thử thách được người ấy duyệt.</Body>

      {logs.length > 0 ? <Text style={s.section}>Lịch sử cộng điểm</Text> : null}
      {logs.length > 0 ? (
        <Card style={{ gap: 14 }}>
          {logs.map((l) => (
            <View key={l.id} style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.reason}>{POINT_REASONS[l.reason] ?? l.reason}</Text>
                <Text style={s.meta}>{who(l.userId)} · {timeAgo(l.createdAt)}</Text>
              </View>
              <Text style={s.amount}>+{l.amount}</Text>
            </View>
          ))}
        </Card>
      ) : level ? <Body muted>Chưa có điểm nào. Bắt đầu bằng thử thách hôm nay nhé!</Body> : null}
      {nextBefore ? <Button title="Xem thêm" variant="ghost" onPress={() => load(nextBefore)} /> : null}
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    section: { fontFamily: fonts.display, fontSize: 22, color: c.text },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    reason: { fontFamily: fonts.bodyBlack, fontSize: 15, color: c.text },
    meta: { fontFamily: fonts.bodySemi, fontSize: 12, color: c.textMuted },
    amount: { fontFamily: fonts.display, fontSize: 20, color: c.success },
  });
