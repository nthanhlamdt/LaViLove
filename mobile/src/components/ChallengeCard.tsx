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
      const r = await api<Partial<ReviewResult> & { challenge: CoupleChallenge }>(`/challenges/${item.id}/submit`, { body: { photo } });
      onChange(r.challenge);
      // Thử thách chung: người nộp sau làm hoàn thành luôn, có thể kèm lên cấp / huy hiệu
      if (r.level) onReviewed?.({ challenge: r.challenge, level: r.level, levelUp: r.levelUp ?? null, seriesBonus: null, newBadges: r.newBadges ?? [] });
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
  const together = item.kind === 'together';
  const kindLabel = together ? '🧩 Cùng làm' : item.kind === 'personal' ? (item.mine ? '🙋 Của bạn' : `💝 Của ${partnerName}`) : null;
  const parts = item.parts;

  return (
    <Card style={[s.card, item.status === 'completed' && { borderColor: colors.mint }]}>
      <View style={s.topRow}>
        <View style={{ flexDirection: 'row', gap: 6, flexShrink: 1, flexWrap: 'wrap' }}>
          <CategoryChip category={item.challenge.category} />
          {kindLabel ? <View style={[s.chip, { backgroundColor: together ? colors.butter : colors.blushSoft }]}><Text style={[s.chipText, { color: colors.text }]}>{kindLabel}</Text></View> : null}
        </View>
        <View style={[s.status, { backgroundColor: colors[status.tone] }]}>
          <Text style={s.statusText}>{status.label}</Text>
        </View>
      </View>
      <Text style={s.title}>{item.challenge.title}</Text>
      {!compact || item.status !== 'completed' ? <Text style={s.desc}>{item.challenge.description}</Text> : null}
      <Text style={s.points}>+{item.challenge.points} điểm</Text>

      {together && parts ? (
        <>
          <View style={s.partsRow}>
            <PartBox label="Phần của bạn" done={!!parts.mine} photo={parts.mine?.photo?.url ?? null} />
            <PartBox label={`Phần của ${partnerName}`} done={parts.partnerDone} photo={parts.partner?.photo?.url ?? null} hidden={parts.partnerDone && !parts.partner} />
          </View>
          {item.status === 'in_progress' ? (
            <Text style={s.waiting}>
              {parts.mine && !parts.partnerDone ? `Bạn xong rồi! Chờ ${partnerName} làm phần của mình 💭` : !parts.mine && parts.partnerDone ? `${partnerName} đã xong, chỉ còn bạn thôi! 💪` : 'Cả hai đều phải nộp ảnh phần của mình mới hoàn thành'}
            </Text>
          ) : null}
        </>
      ) : null}

      {!together && item.proof ? (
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
      {item.canSubmit ? (
        <Text style={s.hint}>
          {together ? (parts?.mine ? 'Muốn đổi ảnh? Nộp lại để thay ảnh của bạn' : 'Nộp ảnh phần của bạn') : item.status === 'rejected' ? 'Nộp lại ảnh mới nhé' : `Nộp ảnh hoàn thành để ${partnerName} duyệt`}
        </Text>
      ) : null}
      {item.kind === 'personal' && !item.mine && item.status === 'in_progress' ? (
        <Text style={s.hint}>{partnerName} đang làm thử thách này. Khi nộp ảnh, bạn sẽ là người duyệt.</Text>
      ) : null}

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

/** Một ô "phần của ai" trong thử thách chung */
function PartBox({ label, done, photo, hidden }: { label: string; done: boolean; photo: string | null; hidden?: boolean }) {
  const s = useStyles(makeStyles);
  return (
    <View style={s.part}>
      {photo ? <Image source={{ uri: photo }} style={s.partPhoto} /> : (
        <View style={[s.partPhoto, s.partEmpty]}>
          <Text style={{ fontSize: 26 }}>{done ? (hidden ? '🔒' : '✅') : '⏳'}</Text>
          {hidden ? <Text style={s.partHint}>Nộp phần của bạn để xem</Text> : null}
        </View>
      )}
      <Text style={s.partLabel} numberOfLines={1}>{done ? '✅ ' : ''}{label}</Text>
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    partsRow: { flexDirection: 'row', gap: 10 },
    part: { flex: 1, gap: 6 },
    partPhoto: { width: '100%', aspectRatio: 1, borderRadius: radius.md, backgroundColor: c.surfaceSoft },
    partEmpty: { alignItems: 'center', justifyContent: 'center', gap: 4, padding: 8, borderWidth: 2, borderStyle: 'dashed', borderColor: c.lilac },
    partHint: { fontFamily: fonts.bodyBold, fontSize: 11, color: c.textMuted, textAlign: 'center' },
    partLabel: { fontFamily: fonts.bodyBlack, fontSize: 12, color: c.text, textAlign: 'center' },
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
