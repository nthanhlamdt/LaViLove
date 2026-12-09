/**
 * Màn chơi một ván: trả lời hết các câu rồi nộp một lần.
 * Khi cả hai cùng nộp thì hiện kết quả: đáp án của nhau, điểm đoán đúng hoặc % giống nhau.
 * Vòng quay tình yêu: quay ra một thử thách nhỏ, mỗi người viết cảm nhận sau khi làm.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Body, Button, Card, ErrorText, Header, Screen, TextField } from '@/components/ui';
import { useSession } from '@/lib/session';
import { api, errorMessage, type Game, type GameItem } from '@/lib/api';
import { resultLine } from '@/lib/games';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

type Answer = number | string | null;

/** Câu hỏi có {name} thì thay bằng tên người được hỏi */
function promptOf(item: GameItem, myName: string, partnerName: string) {
  return item.prompt.replace(/\{name\}/g, item.about === 'partner' ? partnerName : item.about === 'me' ? myName : 'người ấy');
}

function Wheel({ labels, index, onDone }: { labels: string[]; index: number; onDone: () => void }) {
  const s = useStyles(makeStyles);
  const spin = useRef(new Animated.Value(0)).current;
  const [spun, setSpun] = useState(false);
  const n = labels.length || 1;
  // Quay vài vòng rồi dừng ở ô kết quả (ô đầu ở đỉnh)
  const target = 5 + (n - index) / n;
  const rotate = spin.interpolate({ inputRange: [0, 6], outputRange: ['0deg', '2160deg'] });

  const go = () => {
    setSpun(true);
    Animated.timing(spin, { toValue: target, duration: 3200, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(onDone);
  };

  return (
    <View style={{ alignItems: 'center', gap: 14 }}>
      <Text style={{ fontSize: 26 }}>🔻</Text>
      <Animated.View style={[s.wheel, { transform: [{ rotate }] }]}>
        {labels.map((l, i) => {
          const angle = (360 / n) * i;
          return (
            <View key={i} style={[s.slice, { transform: [{ rotate: `${angle}deg` }] }]}>
              <Text style={s.sliceText} numberOfLines={1}>{l.length > 14 ? `${l.slice(0, 13)}…` : l}</Text>
            </View>
          );
        })}
        <View style={s.hub}><Text style={{ fontSize: 26 }}>💖</Text></View>
      </Animated.View>
      {!spun ? <Button title="🎡 Quay!" onPress={go} /> : null}
    </View>
  );
}

export default function GameScreen() {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me } = useSession();
  const myName = me?.user.displayName ?? 'bạn';
  const partnerName = me?.partner?.displayName ?? 'Người ấy';
  const [game, setGame] = useState<Game | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [step, setStep] = useState(0);
  const [wheelDone, setWheelDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ game: Game }>(`/games/${id}`);
      setGame(r.game);
      setAnswers((prev) => (prev.length === r.game.items.length ? prev : r.game.items.map(() => null)));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useEffect(() => { if (game?.wheel && game.myDone) setWheelDone(true); }, [game]);

  const setAnswer = (i: number, a: Answer) => setAnswers((prev) => prev.map((x, j) => (j === i ? a : x)));

  const submit = async () => {
    if (!game) return;
    setError(null);
    const missing = game.items.findIndex((it, i) => it.applies && (answers[i] === null || answers[i] === ''));
    if (missing >= 0) { setStep(missing); return setError(`Câu ${missing + 1} chưa có câu trả lời`); }
    setBusy(true);
    try {
      const r = await api<{ game: Game }>(`/games/${game.id}/answers`, { body: { answers: game.items.map((it, i) => (it.applies ? answers[i] : null)) } });
      setGame(r.game);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!game) return;
    try {
      await api(`/games/${game.id}`, { method: 'DELETE' });
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  if (!game) {
    return (
      <Screen>
        <Header title="Trò chơi" onBack={() => router.back()} />
        {error ? <ErrorText>{error}</ErrorText> : <Body muted>Đang tải...</Body>}
      </Screen>
    );
  }

  const header = <Header title={`${game.emoji} ${game.title}`} onBack={() => router.back()} />;

  /* ---------- Đã xong: kết quả ---------- */
  if (game.status === 'finished') {
    return (
      <Screen>
        {header}
        <Card style={s.result}>
          <Text style={{ fontSize: 44 }}>{game.result?.similarityPercent != null && game.result.similarityPercent >= 80 ? '💞' : '🎉'}</Text>
          <Text style={s.resultTitle}>{resultLine(game, partnerName)}</Text>
          {game.pointsAwarded ? <Text style={s.points}>+{game.pointsAwarded} điểm cho hai bạn</Text> : null}
        </Card>
        {game.items.map((it, i) => (
          <Card key={i} style={{ gap: 8 }}>
            <Text style={s.qNum}>Câu {i + 1}</Text>
            <Text style={s.q}>{promptOf(it, myName, partnerName)}</Text>
            <AnswerRow label="Bạn" item={it} value={it.myAnswer ?? null} />
            <AnswerRow label={partnerName} item={it} value={it.partnerAnswer ?? null} />
            {it.correct != null && it.options ? <Text style={s.correct}>Đáp án đúng: {it.options[it.correct]}</Text> : null}
          </Card>
        ))}
        <Button title="Chơi ván khác" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  /* ---------- Mình đã nộp, chờ người ấy ---------- */
  if (game.myDone) {
    return (
      <Screen>
        {header}
        <Card style={s.result}>
          <Text style={{ fontSize: 44 }}>⏳</Text>
          <Text style={s.resultTitle}>Bạn đã chơi xong!</Text>
          <Body muted style={{ textAlign: 'center' }}>Khi {partnerName} chơi xong, hai bạn sẽ thấy đáp án của nhau. App đã báo cho {partnerName} rồi.</Body>
        </Card>
        {game.startedByMe ? <Button title="Huỷ ván này" variant="ghost" onPress={cancel} /> : null}
      </Screen>
    );
  }

  /* ---------- Đang chơi ---------- */
  if (game.wheel && !wheelDone) {
    return (
      <Screen>
        {header}
        <Body muted style={{ textAlign: 'center' }}>Quay để xem hai bạn sẽ làm gì nhé!</Body>
        <Wheel labels={game.wheel.labels} index={game.wheel.index} onDone={() => setWheelDone(true)} />
      </Screen>
    );
  }

  const item = game.items[step];
  const last = step === game.items.length - 1;
  return (
    <Screen>
      {header}
      <View style={s.dots}>
        {game.items.map((_, i) => (
          <Pressable key={i} onPress={() => setStep(i)} style={[s.dot, i === step && { backgroundColor: colors.primary }, answers[i] !== null && i !== step && { backgroundColor: colors.lilac }]} />
        ))}
      </View>
      <Card style={{ gap: 14 }}>
        <Text style={s.qNum}>Câu {step + 1}/{game.items.length}{item.about === 'partner' ? ` · đoán về ${partnerName}` : item.about === 'me' ? ' · về bạn' : ''}</Text>
        <Text style={s.q}>{promptOf(item, myName, partnerName)}</Text>
        {!item.applies ? (
          <Body muted>Câu này dành cho {partnerName}, bạn bỏ qua nhé.</Body>
        ) : item.options ? (
          <View style={{ gap: 10 }}>
            {item.options.map((o, oi) => (
              <Pressable
                key={oi}
                onPress={() => { setAnswer(step, oi); if (!last) setTimeout(() => setStep(step + 1), 250); }}
                style={[s.option, answers[step] === oi && s.optionOn]}
                accessibilityRole="radio"
                accessibilityState={{ selected: answers[step] === oi }}
              >
                <Text style={[s.optionText, answers[step] === oi && { color: colors.onPrimary }]}>{o}</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <TextField
            label={game.mode === 'open' ? 'Bạn sẽ làm gì?' : 'Câu trả lời của bạn'}
            value={typeof answers[step] === 'string' ? (answers[step] as string) : ''}
            onChangeText={(t) => setAnswer(step, t)}
            multiline
            maxLength={500}
          />
        )}
      </Card>
      <View style={s.row}>
        <Button title="‹ Trước" variant="ghost" style={{ flex: 1 }} disabled={step === 0} onPress={() => setStep(step - 1)} />
        {last ? (
          <Button title="Nộp bài 💌" style={{ flex: 1 }} loading={busy} onPress={submit} />
        ) : (
          <Button title="Tiếp ›" variant="secondary" style={{ flex: 1 }} onPress={() => setStep(step + 1)} />
        )}
      </View>
      <ErrorText>{error}</ErrorText>
    </Screen>
  );
}

function AnswerRow({ label, item, value }: { label: string; item: GameItem; value: number | string | null }) {
  const s = useStyles(makeStyles);
  const text = value === null ? '—' : typeof value === 'number' ? item.options?.[value] ?? '—' : value;
  const ok = item.correct != null && typeof value === 'number' ? value === item.correct : null;
  return (
    <View style={s.answerRow}>
      <Text style={s.answerLabel}>{label}</Text>
      <Text style={s.answerText}>{text}{ok === true ? ' ✅' : ok === false ? ' ❌' : ''}</Text>
    </View>
  );
}

const WHEEL = 280;
const makeStyles = (c: Palette) =>
  StyleSheet.create({
    result: { alignItems: 'center', gap: 6, paddingVertical: 20 },
    resultTitle: { fontFamily: fonts.display, fontSize: 22, color: c.text, textAlign: 'center' },
    points: { fontFamily: fonts.bodyBlack, fontSize: 15, color: c.primary },
    qNum: { fontFamily: fonts.bodyBlack, fontSize: 12, color: c.textMuted },
    q: { fontFamily: fonts.display, fontSize: 20, lineHeight: 26, color: c.text },
    correct: { fontFamily: fonts.bodyBold, fontSize: 13, color: c.lavender },
    option: { borderWidth: 2, borderColor: c.border, borderRadius: radius.md, padding: 14, backgroundColor: c.surface },
    optionOn: { backgroundColor: c.primary, borderColor: c.primary },
    optionText: { fontFamily: fonts.bodyBold, fontSize: 16, color: c.text },
    row: { flexDirection: 'row', gap: 10 },
    dots: { flexDirection: 'row', gap: 6, justifyContent: 'center', flexWrap: 'wrap' },
    dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: c.surfaceSoft },
    answerRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
    answerLabel: { width: 80, fontFamily: fonts.bodyBlack, fontSize: 13, color: c.textMuted },
    answerText: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 15, color: c.text },
    wheel: { width: WHEEL, height: WHEEL, borderRadius: WHEEL / 2, backgroundColor: c.blushSoft, borderWidth: 4, borderColor: c.primary, alignItems: 'center', justifyContent: 'center' },
    slice: { position: 'absolute', width: WHEEL, height: WHEEL, alignItems: 'center', paddingTop: 14 },
    sliceText: { fontFamily: fonts.bodyBlack, fontSize: 11, color: c.text, maxWidth: 90, textAlign: 'center' },
    hub: { width: 64, height: 64, borderRadius: 32, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: c.primary },
  });
