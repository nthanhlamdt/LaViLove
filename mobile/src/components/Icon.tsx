/** Bộ biểu tượng nét mảnh, vẽ bằng SVG (giống trong bản thiết kế) */
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'home' | 'sun' | 'flag' | 'image' | 'gamepad' | 'back' | 'next' | 'plus' | 'camera'
  | 'calendar' | 'settings' | 'logout' | 'share' | 'trash' | 'check' | 'key' | 'clock' | 'heart'
  | 'mail' | 'send' | 'smile';

export function Icon({ name, size = 22, color = 'currentColor', strokeWidth = 2.3 }: {
  name: IconName; size?: number; color?: string; strokeWidth?: number;
}) {
  const p = { stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'home' && <Path {...p} d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />}
      {name === 'sun' && (
        <>
          <Circle {...p} cx={12} cy={12} r={4} />
          <Path {...p} d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </>
      )}
      {name === 'flag' && <Path {...p} d="M5 21V4M5 4h11l-2 4 2 4H5" />}
      {name === 'image' && (
        <>
          <Rect {...p} x={3} y={4} width={18} height={16} rx={3} />
          <Circle {...p} cx={9} cy={10} r={2} />
          <Path {...p} d="M21 16l-5-5-9 9" />
        </>
      )}
      {name === 'gamepad' && (
        <>
          <Rect {...p} x={2} y={7} width={20} height={11} rx={5} />
          <Path {...p} d="M7 11v3M5.5 12.5h3" />
          <Circle cx={16} cy={11.5} r={1.2} fill={color} />
          <Circle cx={18} cy={14} r={1.2} fill={color} />
        </>
      )}
      {name === 'back' && <Path {...p} d="M15 6l-6 6 6 6" />}
      {name === 'next' && <Path {...p} d="M9 6l6 6-6 6" />}
      {name === 'plus' && <Path {...p} d="M12 5v14M5 12h14" />}
      {name === 'camera' && (
        <>
          <Path {...p} d="M4 8h3l2-3h6l2 3h3v11H4z" />
          <Circle {...p} cx={12} cy={13} r={3.5} />
        </>
      )}
      {name === 'calendar' && (
        <>
          <Rect {...p} x={3} y={5} width={18} height={16} rx={3} />
          <Path {...p} d="M3 10h18M8 3v4M16 3v4" />
        </>
      )}
      {name === 'settings' && (
        <>
          <Circle {...p} cx={12} cy={12} r={3} />
          <Path {...p} d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </>
      )}
      {name === 'logout' && <Path {...p} d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />}
      {name === 'share' && <Path {...p} d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13" />}
      {name === 'trash' && <Path {...p} d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15" />}
      {name === 'check' && <Path {...p} d="M5 12l5 5 9-10" />}
      {name === 'key' && (
        <>
          <Circle {...p} cx={8} cy={15} r={4} />
          <Path {...p} d="M11 12l9-9M17 6l3 3" />
        </>
      )}
      {name === 'clock' && (
        <>
          <Circle {...p} cx={12} cy={12} r={9} />
          <Path {...p} d="M12 7v5l3 2" />
        </>
      )}
      {name === 'mail' && (
        <>
          <Rect {...p} x={3} y={5} width={18} height={14} rx={2} />
          <Path {...p} d="M3 7l9 6 9-6" />
        </>
      )}
      {name === 'send' && <Path {...p} d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />}
      {name === 'smile' && (
        <>
          <Circle {...p} cx={12} cy={12} r={9} />
          <Path {...p} d="M8 14s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01" />
        </>
      )}
      {name === 'heart' && <Path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 6-8 11-8 11z" fill={color} />}
    </Svg>
  );
}
