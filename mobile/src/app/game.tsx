/**
 * Màn chơi một ván: trả lời hết các câu rồi nộp một lần.
 * Khi cả hai cùng nộp thì hiện kết quả: đáp án của nhau, điểm đoán đúng hoặc % giống nhau.
 * Vòng quay tình yêu: quay ra một thử thách nhỏ, mỗi người viết cảm nhận sau khi làm.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { goBack } from '@/lib/nav';
import { Body, Button, Card, ErrorText, Header, Screen, TextField } from '@/components/ui';
import { useSession } from '@/lib/session';
import { api, errorMessage, type Game, type GameItem } from '@/lib/api';
import { resultLine } from '@/lib/games';
import Svg, { Path } from 'react-native-svg';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

type Answer = number | string | null;

/** Câu hỏi có {name} thì thay bằng tên người được hỏi */
function promptOf(item: GameItem, myName: string, partnerName: string) {
  return item.prompt.replace(/\{name\}/g, item.about === 'partner' ? partnerName : item.about === 'me' ? myName : 'người ấy');
}

function Wheel({ labels, index, onDone }: { labels: string[]; index: number; onDone: () => void }) {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const spin = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const [phase, setPhase] = useState<'idle' | 'spinning' | 'landed'>('idle');
  const n = labels.length || 1;
  const step = 360 / n;
  // Quay 5 vòng rồi dừng sao cho giữa ô kết quả nằm dưới mũi tên (ở đỉnh)
  const target = 5 + (n - index) / n;
  const rotate = spin.interpolate({ inputRange: [0, 6], outputRange: ['0deg', '2160deg'] });
  const r = WHEEL / 2;

  const wedge = (i: number) => {
    const a0 = ((i - 0.5) * step - 90) * (Math.PI / 180);
    const a1 = ((i + 0.5) * step - 90) * (Math.PI / 180);
    const large = step > 180 ? 1 : 0;
    return `M${r},${r} L${r + r * Math.cos(a0)},${r + r * Math.sin(a0)} A${r},${r} 0 ${large} 1 ${r + r * Math.cos(a1)},${r + r * Math.sin(a1)} Z`;
  };

  const go = () => {
    setPhase('spinning');
    Animated.timing(spin, { toValue: target, duration: 3400, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => {
      setPhase('landed');
      Animated.spring(pop, { toValue: 1, friction: 5, useNativeDriver: true }).start();
      setTimeout(onDone, 1800);
    });
  };

  const fills = [colors.blush, colors.lilac, colors.butter, colors.mint];
  return (
    <View style={{ alignItems: 'center', gap: 14 }}>
      <Text style={{ fontSize: 28, marginBottom: -18, zIndex: 2 }}>🔻</Text>
      <Animated.View style={[s.wheel, { transform: [{ rotate }] }]}>
        <Svg width={WHEEL} height={WHEEL} style={StyleSheet.absoluteFill}>
          {labels.map((_, i) => (
            <Path key={i} d={wedge(i)} fill={fills[i === n - 1 && n % 4 === 1 ? 2 : i % 4]} stroke={colors.surface} strokeWidth={2} />
          ))}
        </Svg>
        {labels.map((l, i) => (
          <View key={i} style={[s.slice, { transform: [{ rotate: `${step * i}deg` }] }]}>
            <Text style={s.sliceText} numberOfLines={2}>{l.length > 22 ? `${l.slice(0, 21)}…` : l}</Text>
          </View>
        ))}
        <View style={s.hub}><Text style={{ fontSize: 26 }}>💖</Text></View>
      </Animated.View>
      {phase === 'idle' ? <Button title="🎡 Quay!" onPress={go} /> : null}
      {phase === 'spinning' ? <Text style={s.qNum}>Đang quay...</Text> : null}
      {phase === 'landed' ? (
        <Animated.View style={[s.landed, { transform: [{ scale: pop }] }]}>
          <Text style={s.qNum}>🎯 Trúng rồi!</Text>
          <Text style={s.q}>{labels[index]}</Text>
        </Animated.View>
      ) : null}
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

  // Đang chờ người ấy: tự xem lại mỗi 5 giây để hiện kết quả ngay khi người ấy chơi xong
  const waitingForPartner = game?.status === 'waiting' && game.myDone;
  useEffect(() => {
    if (!waitingForPartner) return;
    const t = setInterval(() => { void load(); }, 5000);
    return () => clearInterval(t);
  }, [waitingForPartner, load]);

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
      goBack();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  if (!game) {
    return (
      <Screen>
        <Header title="Trò chơi" />
        {error ? <ErrorText>{error}</ErrorText> : <Body muted>Đang tải...</Body>}
      </Screen>
    );
  }

  const header = <Header title={`${game.emoji} ${game.title}`} />;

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
        <Button title="Chơi ván khác" variant="secondary" onPress={() => goBack()} />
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
        <Body muted style={{ textAlign: 'center' }}>Quay để chọn câu hỏi cho hai bạn nhé!</Body>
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
            label={game.type === 'situation' ? 'Bạn sẽ làm gì?' : 'Câu trả lời của bạn'}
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
    wheel: { width: WHEEL, height: WHEEL, borderRadius: WHEEL / 2, backgroundColor: c.blushSoft, borderWidth: 5, borderColor: c.primary, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    slice: { position: 'absolute', width: WHEEL, height: WHEEL, alignItems: 'center', paddingTop: 16 },
    sliceText: { fontFamily: fonts.bodyBlack, fontSize: 11, lineHeight: 14, color: c.text, width: 84, textAlign: 'center' },
    landed: { alignItems: 'center', gap: 4, paddingHorizontal: 16 },
    hub: { width: 64, height: 64, borderRadius: 32, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: c.primary },
  });
