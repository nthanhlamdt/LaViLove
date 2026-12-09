/**
 * Hai linh vật của app: Bông (hồng) và Mây (tím).
 * Vẽ bằng SVG nên sắc nét ở mọi kích thước và rất nhẹ.
 */
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { mascot } from '@/theme/colors';

type Props = { size?: number; mood?: 'happy' | 'sleepy' | 'wow' };

export function Bong({ size = 150, mood = 'happy' }: Props) {
  return (
    <Svg width={size} height={size * (128 / 120)} viewBox="0 0 120 128" accessibilityLabel="Bông, linh vật màu hồng">
      <Path d="M60 14c29 0 50 23 50 56 0 30-19 48-50 48S10 100 10 70c0-33 21-56 50-56z" fill={mascot.pink} />
      <Path d="M38 22c-6-12 4-18 10-10M82 22c6-12-4-18-10-10" stroke={mascot.pink} strokeWidth={7} strokeLinecap="round" fill="none" />
      <Ellipse cx={60} cy={96} rx={26} ry={14} fill={mascot.pinkBelly} />
      {mood === 'sleepy' ? (
        <Path d="M38 64q6 5 12 0M70 64q6 5 12 0" stroke={mascot.ink} strokeWidth={3.5} fill="none" strokeLinecap="round" />
      ) : (
        <>
          <Circle cx={44} cy={64} r={6} fill={mascot.ink} />
          <Circle cx={76} cy={64} r={6} fill={mascot.ink} />
          <Circle cx={46} cy={62} r={2} fill="#fff" />
          <Circle cx={78} cy={62} r={2} fill="#fff" />
        </>
      )}
      <Ellipse cx={33} cy={77} rx={8} ry={4.5} fill={mascot.cheek} opacity={0.55} />
      <Ellipse cx={87} cy={77} rx={8} ry={4.5} fill={mascot.cheek} opacity={0.55} />
      {mood === 'wow' ? (
        <Ellipse cx={60} cy={79} rx={5} ry={6} fill={mascot.ink} />
      ) : (
        <Path d="M53 76q7 7 14 0" stroke={mascot.ink} strokeWidth={3} fill="none" strokeLinecap="round" />
      )}
    </Svg>
  );
}

export function May({ size = 140, mood = 'happy' }: Props) {
  return (
    <Svg width={size} height={size * (128 / 120)} viewBox="0 0 120 128" accessibilityLabel="Mây, linh vật màu tím">
      <Path d="M60 18c28 0 48 22 48 52 0 30-18 48-48 48S12 100 12 70c0-30 20-52 48-52z" fill={mascot.purple} />
      <Circle cx={60} cy={16} r={6} fill={mascot.purple} />
      <Ellipse cx={60} cy={96} rx={24} ry={13} fill={mascot.purpleBelly} />
      {mood === 'wow' ? (
        <>
          <Circle cx={44} cy={64} r={6} fill={mascot.ink} />
          <Circle cx={76} cy={64} r={6} fill={mascot.ink} />
        </>
      ) : (
        <Path
          d={mood === 'sleepy' ? 'M38 64q6 5 12 0M70 64q6 5 12 0' : 'M38 64q6-6 12 0M70 64q6-6 12 0'}
          stroke={mascot.ink}
          strokeWidth={3.5}
          fill="none"
          strokeLinecap="round"
        />
      )}
      <Ellipse cx={34} cy={76} rx={8} ry={4.5} fill={mascot.cheek} opacity={0.5} />
      <Ellipse cx={86} cy={76} rx={8} ry={4.5} fill={mascot.cheek} opacity={0.5} />
      <Path d="M54 76q6 6 12 0" stroke={mascot.ink} strokeWidth={3} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

export function Heart({ size = 24, color = mascot.heart }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 6-8 11-8 11z" fill={color} />
    </Svg>
  );
}

export function Sparkle({ size = 18, color = mascot.sparkle }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" fill={color} />
    </Svg>
  );
}
