import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'dash' | 'home' | 'users' | 'cal' | 'check' | 'link' | 'gear' | 'back' | 'plus' | 'close'
  | 'phone' | 'chat' | 'share' | 'edit' | 'trash' | 'search' | 'camera' | 'chevron' | 'star' | 'bell' | 'chart'
  | 'map' | 'calc' | 'doc' | 'pin' | 'qr' | 'cube' | 'mic' | 'globe';

export function Icon({ name, size = 22, color = '#141210', strokeWidth = 2 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  const c = { fill: 'none', stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      {name === 'dash' && (
        <>
          <Rect x={3} y={3} width={7} height={9} rx={1} {...c} />
          <Rect x={14} y={3} width={7} height={5} rx={1} {...c} />
          <Rect x={14} y={12} width={7} height={9} rx={1} {...c} />
          <Rect x={3} y={16} width={7} height={5} rx={1} {...c} />
        </>
      )}
      {name === 'home' && <Path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" {...c} />}
      {name === 'users' && (
        <>
          <Circle cx={9} cy={8} r={4} {...c} />
          <Path d="M2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 010 8M22 21c0-3-2-5-4-5.5" {...c} />
        </>
      )}
      {name === 'cal' && (
        <>
          <Rect x={3} y={5} width={18} height={16} rx={2} {...c} />
          <Path d="M3 10h18M8 3v4M16 3v4" {...c} />
        </>
      )}
      {name === 'check' && <Path d="M4 12l5 5L20 6" {...c} />}
      {name === 'mic' && (
        <>
          <Rect x={9} y={2} width={6} height={12} rx={3} {...c} />
          <Path d="M5 10a7 7 0 0014 0M12 17v4M8 21h8" {...c} />
        </>
      )}
      {name === 'globe' && (
        <>
          <Circle cx={12} cy={12} r={9} {...c} />
          <Path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" {...c} />
        </>
      )}
      {name === 'link' && <Path d="M10 14a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1M14 10a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1" {...c} />}
      {name === 'gear' && (
        <>
          <Circle cx={12} cy={12} r={3} {...c} />
          <Path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" {...c} />
        </>
      )}
      {name === 'back' && <Path d="M15 6l-6 6 6 6" {...c} />}
      {name === 'chevron' && <Path d="M9 6l6 6-6 6" {...c} />}
      {name === 'plus' && <Path d="M12 5v14M5 12h14" {...c} />}
      {name === 'close' && <Path d="M6 6l12 12M18 6L6 18" {...c} />}
      {name === 'phone' && <Path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z" {...c} />}
      {name === 'chat' && <Path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" {...c} />}
      {name === 'share' && (
        <>
          <Circle cx={18} cy={5} r={2.5} {...c} />
          <Circle cx={6} cy={12} r={2.5} {...c} />
          <Circle cx={18} cy={19} r={2.5} {...c} />
          <Path d="M8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6" {...c} />
        </>
      )}
      {name === 'edit' && <Path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" {...c} />}
      {name === 'trash' && <Path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" {...c} />}
      {name === 'search' && (
        <>
          <Circle cx={11} cy={11} r={7} {...c} />
          <Path d="M20 20l-4-4" {...c} />
        </>
      )}
      {name === 'star' && <Path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" {...c} />}
      {name === 'bell' && <Path d="M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20a2 2 0 004 0" {...c} />}
      {name === 'chart' && <Path d="M4 20V10M10 20V4M16 20v-7M22 20H2" {...c} />}
      {name === 'map' && <Path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" {...c} />}
      {name === 'calc' && (
        <>
          <Rect x={5} y={3} width={14} height={18} rx={2} {...c} />
          <Path d="M8 7h8M8 12h1M12 12h1M16 12h0M8 16h1M12 16h1M16 16v0" {...c} />
        </>
      )}
      {name === 'qr' && (
        <>
          <Rect x={3} y={3} width={7} height={7} rx={1} {...c} />
          <Rect x={14} y={3} width={7} height={7} rx={1} {...c} />
          <Rect x={3} y={14} width={7} height={7} rx={1} {...c} />
          <Path d="M14 14h3v3M21 14v0M14 21h3M20 17v4M17 20h0" {...c} />
        </>
      )}
      {name === 'cube' && (
        <>
          <Path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" {...c} />
          <Path d="M4 7.5l8 4.5 8-4.5M12 12v9" {...c} />
        </>
      )}
      {name === 'doc' && <Path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6" {...c} />}
      {name === 'pin' && (
        <>
          <Path d="M12 21s-7-6.2-7-12a7 7 0 0114 0c0 5.8-7 12-7 12z" {...c} />
          <Circle cx={12} cy={9} r={2.5} {...c} />
        </>
      )}
      {name === 'camera' && (
        <>
          <Path d="M3 8h4l2-3h6l2 3h4v12H3z" {...c} />
          <Circle cx={12} cy={13} r={4} {...c} />
        </>
      )}
    </Svg>
  );
}
