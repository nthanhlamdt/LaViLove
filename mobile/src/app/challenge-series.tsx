/** Chuỗi thử thách 7 / 30 ngày (bước 3.4): bắt đầu chuỗi, mỗi ngày mở thêm một bước */
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Body, Button, Card, ErrorText, Header, Screen } from '@/components/ui';
import { ChallengeCard } from '@/components/ChallengeCard';
import { Celebration, celebrationsFrom, type CelebrationItem } from '@/components/Celebration';
import { Icon } from '@/components/Icon';
import { useSession } from '@/lib/session';
import { api, errorMessage, type CoupleChallenge, type ReviewResult, type SeriesDetail, type SeriesStep } from '@/lib/api';
import { formatDay } from '@/lib/format';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

const isLocked = (x: SeriesStep): x is Extract<SeriesStep, { locked: true }> => 'locked' in x;

export default function ChallengeSeries() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const { me } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<SeriesDetail | null>(null);
  const [starting, setStarting] = useState(false);
  const [celebrate, setCelebrate] = useState<CelebrationItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<SeriesDetail>(`/challenges/series/${id}`));
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  const start = async () => {
    setStarting(true);
    try {
      await api(`/challenges/series/${id}/start`, { body: {} });
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setStarting(false);
    }
  };

  const replace = (next: CoupleChallenge) =>
    setData((d) => d && { ...d, steps: d.steps.map((x) => (!isLocked(x) && x.id === next.id ? next : x)) });

  const onReviewed = (r: ReviewResult) => {
    const items = celebrationsFrom(r);
    if (items.length) setCelebrate(items);
  };

  const partnerName = me?.partner?.displayName ?? 'Người ấy';
  const done = data?.steps.filter((x) => !isLocked(x) && x.status === 'completed').length ?? 0;

  return (
    <Screen>
      <Header title={data?.series.title ?? 'Chuỗi thử thách'} />
      <ErrorText>{error}</ErrorText>
      {data ? (
        <>
          <Body muted>{data.series.description}</Body>
          <Card style={s.summary}>
            <Text style={s.big}>{done}/{data.series.lengthDays}</Text>
            <Text style={s.muted}>bước đã hoàn thành · thưởng {data.series.bonusPoints} điểm khi xong cả chuỗi</Text>
          </Card>

          {!data.series.started ? (
            <Button title="Bắt đầu chuỗi hôm nay" onPress={start} loading={starting} />
          ) : null}

          {data.steps.map((x) =>
            isLocked(x) ? (
              <View key={`step-${x.seriesStep}`} style={s.lockedRow}>
                <View style={s.stepNum}><Text style={s.stepNumText}>{x.seriesStep}</Text></View>
                <Icon name="key" color={colors.lavender} size={18} />
                <Text style={s.lockedText}>{x.opensOn ? `Mở ngày ${formatDay(x.opensOn)}` : 'Bắt đầu chuỗi để mở'}</Text>
              </View>
            ) : (
              <View key={x.id} style={{ gap: 6 }}>
                <Text style={s.stepLabel}>Ngày {x.seriesStep}{x.day ? ` · ${formatDay(x.day)}` : ''}</Text>
                <ChallengeCard item={x} partnerName={partnerName} onChange={replace} onReviewed={onReviewed} compact />
              </View>
            ),
          )}
        </>
      ) : !error ? <Body muted>Đang tải...</Body> : null}
      <Celebration items={celebrate} onClose={() => { setCelebrate([]); api('/challenges/badges/seen', { body: {} }).catch(() => undefined); }} />
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    summary: { alignItems: 'center', gap: 2, backgroundColor: c.blushSoft },
    big: { fontFamily: fonts.display, fontSize: 40, lineHeight: 46, color: c.primary },
    muted: { fontFamily: fonts.bodySemi, fontSize: 13, color: c.textMuted, textAlign: 'center' },
    stepLabel: { fontFamily: fonts.bodyBlack, fontSize: 13, color: c.primary },
    lockedRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: radius.md, borderWidth: 2, borderStyle: 'dashed', borderColor: c.lilac },
    stepNum: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.lilac, alignItems: 'center', justifyContent: 'center' },
    stepNumText: { fontFamily: fonts.bodyBlack, fontSize: 14, color: c.lavender },
    lockedText: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 14, color: c.textMuted },
  });
