/** Bộ sưu tập huy hiệu (bước 3.5): đã mở có màu, chưa mở màu xám */
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Body, ErrorText, Header, Screen } from '@/components/ui';
import { Celebration, type CelebrationItem } from '@/components/Celebration';
import { api, errorMessage, type BadgeItem } from '@/lib/api';
import { formatDay } from '@/lib/format';
import { fonts, radius, type Palette } from '@/theme/colors';
import { useStyles } from '@/theme/theme';

export default function Badges() {
  const s = useStyles(makeStyles);
  const [badges, setBadges] = useState<BadgeItem[] | null>(null);
  const [celebrate, setCelebrate] = useState<CelebrationItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ badges: BadgeItem[]; unseen: string[] }>('/challenges/badges');
      setBadges(r.badges);
      const fresh = r.badges.filter((b) => r.unseen.includes(b.key));
      if (fresh.length) setCelebrate(fresh.map((b) => ({ emoji: b.emoji, title: b.title, description: b.description })));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const unlocked = badges?.filter((b) => b.unlockedAt).length ?? 0;

  return (
    <Screen>
      <Header title="Huy hiệu" />
      <ErrorText>{error}</ErrorText>
      {badges ? <Body muted>Đã mở {unlocked}/{badges.length} huy hiệu</Body> : null}
      <View style={s.grid}>
        {badges?.map((b) => {
          const on = Boolean(b.unlockedAt);
          return (
            <View key={b.key} style={[s.tile, !on && s.tileOff]} accessibilityLabel={`${b.title}: ${on ? 'đã mở' : 'chưa mở'}. ${b.description}`}>
              <Text style={[s.emoji, !on && s.emojiOff]}>{b.emoji}</Text>
              <Text style={[s.name, !on && s.off]} numberOfLines={2}>{b.title}</Text>
              <Text style={s.desc} numberOfLines={2}>{on ? formatDay(b.unlockedAt!) : b.description}</Text>
            </View>
          );
        })}
      </View>
      <Celebration items={celebrate} onClose={() => { setCelebrate([]); api('/challenges/badges/seen', { body: {} }).catch(() => undefined); }} />
    </Screen>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
    tile: { width: '47%', backgroundColor: c.surface, borderRadius: radius.lg, padding: 16, alignItems: 'center', gap: 4, borderWidth: 2, borderColor: c.blush },
    tileOff: { backgroundColor: c.surfaceSoft, borderColor: c.border },
    emoji: { fontSize: 44 },
    emojiOff: { opacity: 0.25 },
    name: { fontFamily: fonts.bodyBlack, fontSize: 15, color: c.text, textAlign: 'center' },
    off: { color: c.textMuted },
    desc: { fontFamily: fonts.bodySemi, fontSize: 12, color: c.textMuted, textAlign: 'center' },
  });
