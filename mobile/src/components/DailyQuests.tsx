/**
 * Nhiệm vụ hôm nay + chuỗi đồng lòng.
 * Một ngày chỉ được tính vào chuỗi khi CẢ HAI cùng xong nhiệm vụ, nên có nút "Nhắc người ấy".
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Button, Card, ErrorText } from '@/components/ui';
import { api, errorMessage, type QuestToday } from '@/lib/api';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

/** Nhiệm vụ → màn hình cần mở để làm */
const SCREEN: Record<string, Href | null> = {
  today: '/today', messages: '/messages', mood: '/mood', memories: '/memories', 'memory-edit': '/memory-edit',
  journal: '/journal', play: '/play', garden: '/garden', plans: { pathname: '/plans', params: { tab: 'wishlist' } }, challenges: null,
};

export function StreakCard({ data, partnerName, onNudged }: { data: QuestToday; partnerName: string; onNudged?: () => void }) {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { streak, mine, partner } = data;
  const nextMilestone = Object.keys(data.rewards.streakBonus).map(Number).sort((a, b) => a - b).find((m) => m > streak.current);

  const nudge = async () => {
    setError(null);
    setBusy(true);
    try {
      await api('/quests/nudge', { body: {} });
      setMsg(`Đã nhắc ${partnerName} 💌`);
      onNudged?.();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={[s.streak, streak.atRisk && { borderColor: colors.danger }]}>
      <View style={s.streakTop}>
        <Text style={s.flame}>{streak.current > 0 ? '🔥' : '🌱'}</Text>
        <View style={{ flex: 1 }}>
          <Text style={s.streakNum}>{streak.current} ngày đồng lòng</Text>
          <Text style={s.muted}>
            {streak.doneToday ? 'Hôm nay cả hai đã xong, tuyệt quá! 💞' : streak.atRisk ? 'Chưa xong hôm nay là mất chuỗi đó!' : 'Cả hai cùng xong nhiệm vụ mỗi ngày để giữ chuỗi'}
          </Text>
          {nextMilestone ? <Text style={s.small}>Mốc {nextMilestone} ngày: +{data.rewards.streakBonus[nextMilestone]} điểm · Kỷ lục: {streak.best} ngày</Text> : null}
        </View>
      </View>
      <Progress label="Bạn" done={mine.doneCount} total={mine.total} color={colors.primary} />
      <Progress label={partnerName} done={partner.doneCount} total={partner.total} color={colors.lavender} />
      {data.canNudge && !partner.allDone ? (
        <Button title={`💌 Nhắc ${partnerName}`} variant="secondary" loading={busy} onPress={nudge} />
      ) : null}
      {msg ? <Text style={s.ok}>{msg}</Text> : null}
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}

function Progress({ label, done, total, color }: { label: string; done: number; total: number; color: string }) {
  const s = useStyles(makeStyles);
  return (
    <View style={s.progRow}>
      <Text style={s.progLabel} numberOfLines={1}>{label}</Text>
      <View style={s.track}><View style={[s.fill, { width: `${total ? (done / total) * 100 : 0}%`, backgroundColor: color }]} /></View>
      <Text style={s.progNum}>{done}/{total}{done === total ? ' ✅' : ''}</Text>
    </View>
  );
}

export function QuestList({ data }: { data: QuestToday }) {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  return (
    <Card style={{ gap: 4 }}>
      {data.mine.quests.map((q) => {
        const href = q.screen ? SCREEN[q.screen] : null;
        return (
          <Pressable
            key={q.key}
            style={s.quest}
            disabled={q.done || !href}
            onPress={() => href && router.push(href)}
            accessibilityRole="button"
            accessibilityState={{ checked: q.done }}
            accessibilityLabel={`${q.title}${q.done ? ', đã xong' : ''}`}
          >
            <View style={[s.check, q.done && { backgroundColor: colors.mint, borderColor: colors.mint }]}>
              <Text style={{ fontSize: q.done ? 14 : 18 }}>{q.done ? '✔️' : q.emoji}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.questTitle, q.done && s.questDone]}>{q.title}</Text>
              {q.target > 1 ? <Text style={s.small}>{q.progress}/{q.target}</Text> : null}
            </View>
            <Text style={s.reward}>+{data.rewards.quest}</Text>
            {!q.done && href ? <Text style={s.go}>Làm ›</Text> : null}
          </Pressable>
        );
      })}
      <Text style={[s.small, { textAlign: 'center', marginTop: 6 }]}>
        Cả hai cùng xong: +{data.rewards.teamwork} điểm đồng đội
      </Text>
    </Card>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    streak: { gap: 10, borderWidth: 2, borderColor: c.border },
    streakTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
    flame: { fontSize: 42 },
    streakNum: { fontFamily: fonts.display, fontSize: 22, color: c.text },
    muted: { fontFamily: fonts.bodySemi, fontSize: 13, color: c.textMuted },
    small: { fontFamily: fonts.body, fontSize: 12, color: c.textMuted },
    ok: { fontFamily: fonts.bodyBold, fontSize: 13, color: c.lavender, textAlign: 'center' },
    progRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    progLabel: { width: 72, fontFamily: fonts.bodyBlack, fontSize: 13, color: c.text },
    progNum: { width: 46, fontFamily: fonts.bodyBlack, fontSize: 12, color: c.text, textAlign: 'right' },
    track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: c.surfaceSoft, overflow: 'hidden' },
    fill: { height: '100%', borderRadius: 5 },
    quest: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
    check: { width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: c.border, alignItems: 'center', justifyContent: 'center' },
    questTitle: { fontFamily: fonts.bodyBold, fontSize: 15, color: c.text },
    questDone: { color: c.textMuted, textDecorationLine: 'line-through' },
    reward: { fontFamily: fonts.bodyBlack, fontSize: 13, color: c.primary },
    go: { fontFamily: fonts.bodyBlack, fontSize: 13, color: c.lavender },
  });
