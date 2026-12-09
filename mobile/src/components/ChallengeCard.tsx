/**
 * Thẻ một thử thách (bước 3.2), dùng cho tab Thử thách và màn chuỗi thử thách.
 * - Chưa làm / chưa đạt: nút "Nộp ảnh hoàn thành" (chụp mới hoặc chọn từ thư viện)
 * - Chờ duyệt: người nộp thấy "đang chờ"; người còn lại thấy "Duyệt 💖" / "Chưa đạt"
 * - Hoàn thành: ảnh + điểm
 */
import { useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { Button, Card, ErrorText, TextField } from '@/components/ui';
import { api, CATEGORY_LABELS, errorMessage, type CoupleChallenge, type ReviewResult } from '@/lib/api';
import { pickAndUploadPhoto } from '@/lib/upload';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles, useTheme } from '@/theme/theme';

const STATUS: Record<CoupleChallenge['status'], { label: string; tone: 'butter' | 'lilac' | 'mint' | 'blush' }> = {
  in_progress: { label: 'Đang làm', tone: 'butter' },
  pending_review: { label: 'Chờ duyệt', tone: 'lilac' },
  completed: { label: 'Hoàn thành 💖', tone: 'mint' },
  rejected: { label: 'Chưa đạt', tone: 'blush' },
};

export function CategoryChip({ category }: { category: CoupleChallenge['challenge']['category'] }) {
  const s = useStyles(makeStyles);
  const c = CATEGORY_LABELS[category];
  return (
    <View style={s.chip}>
      <Text style={s.chipText}>{c.emoji} {c.label}</Text>
    </View>
  );
}

export function ChallengeCard({ item, partnerName, onChange, onReviewed, compact }: {
  item: CoupleChallenge;
  partnerName: string;
  onChange: (next: CoupleChallenge) => void;
  /** Sau khi duyệt: có thể kèm lên cấp, huy hiệu mới */
  onReviewed?: (result: ReviewResult) => void;
  compact?: boolean;
}) {
  const s = useStyles(makeStyles);
  const { colors } = useTheme();
  const [busy, setBusy] = useState<'camera' | 'library' | 'approve' | 'reject' | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const status = STATUS[item.status];

  const submit = async (source: 'camera' | 'library') => {
    setError(null);
    setBusy(source);
    try {
      const photo = await pickAndUploadPhoto({ purpose: 'couple', source, crop: false });
      if (!photo) return;
      const r = await api<{ challenge: CoupleChallenge }>(`/challenges/${item.id}/submit`, { body: { photo } });
      onChange(r.challenge);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const review = async (approve: boolean) => {
    setError(null);
    if (!approve && !note.trim()) return setError('Hãy để lại lời nhắn để người ấy biết cần làm gì thêm');
    setBusy(approve ? 'approve' : 'reject');
    try {
      const r = await api<ReviewResult>(`/challenges/${item.id}/review`, { body: { approve, note: note.trim() || undefined } });
      setRejecting(false);
      setNote('');
      onChange(r.challenge);
      onReviewed?.(r);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const ratio = item.proof?.width && item.proof?.height ? item.proof.width / item.proof.height : 4 / 3;

  return (
    <Card style={[s.card, item.status === 'completed' && { borderColor: colors.mint }]}>
      <View style={s.topRow}>
        <CategoryChip category={item.challenge.category} />
        <View style={[s.status, { backgroundColor: colors[status.tone] }]}>
          <Text style={s.statusText}>{status.label}</Text>
        </View>
      </View>
      <Text style={s.title}>{item.challenge.title}</Text>
      {!compact || item.status !== 'completed' ? <Text style={s.desc}>{item.challenge.description}</Text> : null}
      <Text style={s.points}>+{item.challenge.points} điểm</Text>

      {item.proof ? (
        <Image source={{ uri: item.proof.url }} style={[s.photo, { aspectRatio: Math.min(Math.max(ratio, 0.6), 1.8) }]} accessibilityLabel={`Ảnh hoàn thành: ${item.challenge.title}`} />
      ) : null}

      {item.status === 'rejected' && item.reviewNote ? (
        <View style={s.note}>
          <Text style={s.noteLabel}>{item.submittedByMe ? `${partnerName} nhắn:` : 'Bạn đã nhắn:'}</Text>
          <Text style={s.noteText}>{item.reviewNote}</Text>
        </View>
      ) : null}

      {item.status === 'pending_review' && item.submittedByMe ? (
        <Text style={s.waiting}>Đang chờ {partnerName} duyệt 💭</Text>
      ) : null}

      {item.canSubmit ? (
        <View style={s.row}>
          {Platform.OS !== 'web' ? (
            <Button title="📷 Chụp ảnh" style={{ flex: 1 }} loading={busy === 'camera'} disabled={!!busy} onPress={() => submit('camera')} />
          ) : null}
          <Button title="🖼️ Chọn ảnh" variant="lavender" style={{ flex: 1 }} loading={busy === 'library'} disabled={!!busy} onPress={() => submit('library')} />
        </View>
      ) : null}
      {item.canSubmit ? <Text style={s.hint}>{item.status === 'rejected' ? 'Nộp lại ảnh mới nhé' : 'Nộp ảnh hoàn thành để người ấy duyệt'}</Text> : null}

      {item.canReview ? (
        rejecting ? (
          <View style={{ gap: 10 }}>
            <TextField label="Lời nhắn cho người ấy" value={note} onChangeText={setNote} placeholder="VD: Ảnh mờ quá, chụp lại nha" maxLength={300} />
            <Button title="Gửi: Chưa đạt" variant="danger" loading={busy === 'reject'} disabled={!!busy} onPress={() => review(false)} />
            <Button title="Huỷ" variant="ghost" onPress={() => { setRejecting(false); setError(null); }} />
          </View>
        ) : (
          <View style={s.row}>
            <Button title="Duyệt 💖" style={{ flex: 1 }} loading={busy === 'approve'} disabled={!!busy} onPress={() => review(true)} />
            <Button title="Chưa đạt" variant="secondary" style={{ flex: 1 }} disabled={!!busy} onPress={() => setRejecting(true)} />
          </View>
        )
      ) : null}

      <ErrorText>{error}</ErrorText>
    </Card>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    card: { borderWidth: 2, borderColor: c.border, gap: 10 },
    topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    chip: { backgroundColor: c.lilac, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4 },
    chipText: { fontFamily: fonts.bodyBlack, fontSize: 12, color: c.lavender },
    status: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
    statusText: { fontFamily: fonts.bodyBlack, fontSize: 12, color: c.text },
    title: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: c.text },
    desc: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: c.text },
    points: { fontFamily: fonts.bodyBlack, fontSize: 14, color: c.primary },
    photo: { width: '100%', borderRadius: radius.md, backgroundColor: c.surfaceSoft },
    note: { backgroundColor: c.blushSoft, borderRadius: radius.sm, padding: 12, gap: 2 },
    noteLabel: { fontFamily: fonts.bodyBlack, fontSize: 12, color: c.textMuted },
    noteText: { fontFamily: fonts.bodySemi, fontSize: 15, color: c.text },
    waiting: { fontFamily: fonts.bodyBold, fontSize: 14, color: c.lavender, textAlign: 'center' },
    row: { flexDirection: 'row', gap: 10 },
    hint: { fontFamily: fonts.body, fontSize: 13, color: c.textMuted, textAlign: 'center' },
  });
