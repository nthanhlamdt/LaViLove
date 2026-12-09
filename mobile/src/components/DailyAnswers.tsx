/**
 * Phần hiện câu trả lời của một ngày câu hỏi, dùng chung cho màn "Hôm nay" và "Lịch sử câu hỏi".
 * Chưa trả lời thì câu của người ấy luôn bị khoá, máy chủ cũng không gửi nội dung về.
 */
import { StyleSheet, Text, View } from 'react-native';
import type { DailyQuestion } from '@/lib/api';
import { TOPIC_LABELS } from '@/lib/api';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';
import { Icon } from './Icon';

export function TopicChip({ topic }: { topic: string }) {
  const s = useStyles(makeStyles);
  return (
    <View style={s.chip}>
      <Text style={s.chipText}>{TOPIC_LABELS[topic] ?? TOPIC_LABELS.general}</Text>
    </View>
  );
}

/** Một bong bóng câu trả lời có tên người trả lời */
export function AnswerBubble({ name, text, tone }: { name: string; text: string; tone: 'mine' | 'partner' }) {
  const s = useStyles(makeStyles);
  return (
    <View style={[s.bubble, tone === 'mine' ? s.bubbleMine : s.bubblePartner]}>
      <Text style={s.bubbleName}>{name}</Text>
      <Text style={s.bubbleText}>{text}</Text>
    </View>
  );
}

/** Ô khoá: người ấy đã trả lời hoặc chưa, nhưng mình chưa được xem */
export function LockedAnswer({ name, answered }: { name: string; answered: boolean }) {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  return (
    <View style={[s.bubble, s.locked]} accessibilityLabel={answered ? `${name} đã trả lời, đang khoá` : `${name} chưa trả lời`}>
      <Icon name={answered ? 'key' : 'clock'} color={colors.lavender} size={20} />
      <Text style={[s.bubbleText, { flex: 1, color: colors.textMuted }]}>
        {answered ? `🔒 ${name} đã trả lời, hãy trả lời để mở` : `${name} chưa trả lời`}
      </Text>
    </View>
  );
}

/** Hai câu trả lời của một ngày, theo đúng luật mở khoá */
export function DailyAnswers({ daily, myName, partnerName }: { daily: DailyQuestion; myName: string; partnerName: string }) {
  return (
    <View style={{ gap: 10 }}>
      {daily.mine ? <AnswerBubble name={myName} text={daily.mine.text} tone="mine" /> : null}
      {daily.mine && daily.partner.text ? (
        <AnswerBubble name={partnerName} text={daily.partner.text} tone="partner" />
      ) : (
        <LockedAnswer name={partnerName} answered={daily.partner.answered} />
      )}
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    chip: { alignSelf: 'flex-start', backgroundColor: c.lilac, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4 },
    chipText: { fontFamily: fonts.bodyBlack, fontSize: 12, color: c.lavender },
    bubble: { borderRadius: radius.md, padding: 14, gap: 4 },
    bubbleMine: { backgroundColor: c.blushSoft, borderTopRightRadius: 6 },
    bubblePartner: { backgroundColor: c.lilac, borderTopLeftRadius: 6 },
    bubbleName: { fontFamily: fonts.bodyBlack, fontSize: 13, color: c.textMuted },
    bubbleText: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 23, color: c.text },
    locked: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.surfaceSoft, borderWidth: 2, borderStyle: 'dashed', borderColor: c.lilac },
  });
