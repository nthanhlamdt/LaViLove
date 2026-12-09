/**
 * Trợ lý AI (giai đoạn 8): gợi ý câu hỏi, thử thách, ý tưởng hẹn hò theo sở thích,
 * và bài tổng kết tháng viết từ kỷ niệm thật của hai bạn. Mỗi cặp có giới hạn lượt mỗi ngày.
 */
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Body, Button, Card, ErrorText, Header, Screen, TextField } from '@/components/ui';
import { api, CATEGORY_LABELS, errorMessage, type ChallengeCategory } from '@/lib/api';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles } from '@/theme/theme';

type AiChallenge = { title: string; description: string; category: ChallengeCategory };
type Summary = { month: string; text: string; highlights: string[] } | null;

function lastMonth() {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function thisMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function AiScreen() {
  const s = useStyles(makeStyles);
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<string[]>([]);
  const [challenges, setChallenges] = useState<AiChallenge[]>([]);
  const [ideas, setIdeas] = useState<{ title: string; description: string }[]>([]);
  const [city, setCity] = useState('');
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [month, setMonth] = useState(thisMonth());
  const [summary, setSummary] = useState<Summary>(null);

  const loadUsage = useCallback(() => api<{ used: number; limit: number }>('/ai/usage').then(setUsage).catch(() => undefined), []);
  const loadSummary = useCallback((m: string) => api<{ summary: Summary }>(`/ai/summary?month=${m}`).then((r) => setSummary(r.summary)).catch(() => undefined), []);
  useFocusEffect(useCallback(() => { void loadUsage(); void loadSummary(month); }, [loadUsage, loadSummary, month]));

  const run = async (key: string, fn: () => Promise<void>) => {
    setError(null);
    setBusy(key);
    try { await fn(); } catch (e) { setError(errorMessage(e)); } finally { setBusy(null); void loadUsage(); }
  };
  const mark = (k: string) => setAdded((prev) => new Set(prev).add(k));

  return (
    <Screen>
      <Header title="Trợ lý AI ✨" onBack={() => router.back()} />
      {usage ? <Body muted>Hôm nay hai bạn đã dùng {usage.used}/{usage.limit} lượt gợi ý.</Body> : null}
      <ErrorText>{error}</ErrorText>

      <Card style={s.block}>
        <Text style={s.h}>💭 Câu hỏi mới</Text>
        <Body muted>Câu hỏi hợp với sở thích của hai bạn. Thêm vào để làm câu hỏi mỗi ngày.</Body>
        <Button title="Gợi ý câu hỏi" variant="secondary" loading={busy === 'q'} disabled={!!busy} onPress={() => run('q', async () => setQuestions((await api<{ questions: string[] }>('/ai/questions', { body: {} })).questions))} />
        {questions.map((q) => (
          <View key={q} style={s.sug}>
            <Text style={s.sugText}>{q}</Text>
            <Button title={added.has(q) ? 'Đã thêm' : 'Thêm'} variant="ghost" disabled={added.has(q)} onPress={() => run('qa', async () => { await api('/ai/questions/add', { body: { texts: [q] } }); mark(q); })} />
          </View>
        ))}
      </Card>

      <Card style={s.block}>
        <Text style={s.h}>🎯 Thử thách mới</Text>
        <Button title="Gợi ý thử thách" variant="secondary" loading={busy === 'c'} disabled={!!busy} onPress={() => run('c', async () => setChallenges((await api<{ challenges: AiChallenge[] }>('/ai/challenges', { body: {} })).challenges))} />
        {challenges.map((c) => (
          <View key={c.title} style={s.sug}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.sugTitle}>{CATEGORY_LABELS[c.category]?.emoji} {c.title}</Text>
              <Text style={s.sugText}>{c.description}</Text>
            </View>
            <Button title={added.has(c.title) ? 'Đã thêm' : 'Thêm'} variant="ghost" disabled={added.has(c.title)} onPress={() => run('ca', async () => { await api('/ai/challenges/add', { body: { items: [c] } }); mark(c.title); })} />
          </View>
        ))}
      </Card>

      <Card style={s.block}>
        <Text style={s.h}>💑 Ý tưởng hẹn hò</Text>
        <TextField label="Thành phố (không bắt buộc)" value={city} onChangeText={setCity} placeholder="VD: Hà Nội" maxLength={60} />
        <Button title="Gợi ý hẹn hò" variant="secondary" loading={busy === 'd'} disabled={!!busy} onPress={() => run('d', async () => setIdeas((await api<{ ideas: { title: string; description: string }[] }>('/ai/date-ideas', { body: { city: city.trim() || undefined } })).ideas))} />
        {ideas.map((i) => (
          <View key={i.title} style={s.sug}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.sugTitle}>{i.title}</Text>
              <Text style={s.sugText}>{i.description}</Text>
            </View>
            <Button title={added.has(i.title) ? 'Đã lưu' : 'Lưu'} variant="ghost" disabled={added.has(i.title)} onPress={() => run('da', async () => { await api('/plans/wishlist', { body: { kind: 'place', title: i.title.slice(0, 120), note: i.description.slice(0, 500) || null } }); mark(i.title); })} />
          </View>
        ))}
      </Card>

      <Card style={s.block}>
        <Text style={s.h}>📖 Tổng kết tháng</Text>
        <View style={s.row}>
          {[thisMonth(), lastMonth()].map((m) => (
            <Button key={m} title={m === thisMonth() ? 'Tháng này' : 'Tháng trước'} variant={month === m ? 'lavender' : 'ghost'} style={{ flex: 1 }} onPress={() => setMonth(m)} />
          ))}
        </View>
        {summary ? (
          <>
            <Text style={s.summary}>{summary.text}</Text>
            {summary.highlights.map((h) => <Text key={h} style={s.sugText}>• {h}</Text>)}
          </>
        ) : <Body muted>Chưa có bài tổng kết cho tháng này.</Body>}
        <Button
          title={summary ? 'Viết lại' : 'Viết tổng kết'}
          loading={busy === 's'}
          disabled={!!busy}
          onPress={() => run('s', async () => setSummary((await api<{ summary: NonNullable<Summary> }>('/ai/summary', { body: { month } })).summary))}
        />
      </Card>
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    block: { gap: 10 },
    h: { fontFamily: fonts.display, fontSize: 20, color: c.text },
    row: { flexDirection: 'row', gap: 8 },
    sug: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.surfaceSoft, borderRadius: radius.md, padding: 10 },
    sugTitle: { fontFamily: fonts.bodyBlack, fontSize: 15, color: c.text },
    sugText: { flex: 1, fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: c.text },
    summary: { fontFamily: fonts.body, fontSize: 15, lineHeight: 23, color: c.text },
  });
