/** Lưới ảnh/video 3 cột (album, khoảnh khắc). Video có biểu tượng ▶ và thời lượng. */
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { MediaItem } from '@/lib/api';
import { radius, fonts } from '@/theme/colors';

export function formatDuration(sec: number | null) {
  if (sec === null) return '';
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function MediaGrid({ items, onPress, columns = 3 }: { items: MediaItem[]; onPress: (m: MediaItem) => void; columns?: number }) {
  const width = `${100 / columns}%` as const;
  return (
    <View style={styles.grid}>
      {items.map((m) => (
        <Pressable
          key={m.id}
          style={[styles.cell, { width }]}
          onPress={() => onPress(m)}
          accessibilityRole="imagebutton"
          accessibilityLabel={`${m.kind === 'video' ? 'Video' : 'Ảnh'}${m.caption ? `: ${m.caption}` : ''}`}
        >
          <Image source={{ uri: m.thumbUrl }} style={styles.img} />
          {m.kind === 'video' ? (
            <View style={styles.badge}><Text style={styles.badgeText}>▶ {formatDuration(m.durationSec)}</Text></View>
          ) : null}
          {m.likeCount > 0 ? <View style={styles.likes}><Text style={styles.badgeText}>♥ {m.likeCount}</Text></View> : null}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 },
  cell: { aspectRatio: 1, padding: 3 },
  img: { flex: 1, borderRadius: radius.sm, backgroundColor: '#F5D0DD' },
  badge: { position: 'absolute', left: 8, bottom: 8, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  likes: { position: 'absolute', right: 8, top: 8, backgroundColor: 'rgba(214,51,108,0.85)', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  badgeText: { color: '#fff', fontFamily: fonts.bodyBlack, fontSize: 11 },
});
