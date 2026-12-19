import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { tx } from '../lib/i18n';

/** ValenCRM'in V logosu (valencrm.com ile aynı çizim; viewBox 34x30). */
export function VMark({ width = 34, id = 'vm' }: { width?: number; id?: string }) {
  return (
    <Svg width={width} height={(width * 30) / 34} viewBox="0 0 34 30" accessibilityElementsHidden importantForAccessibility="no">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#1D5BFF" />
          <Stop offset="1" stopColor="#8FF0FF" />
        </LinearGradient>
      </Defs>
      <Path d="M1 3h8l8 17 3.4-7.2 4.4 8.6L19.6 29h-5.2z" fill={`url(#${id})`} />
      <Path d="M21.4 10.6 25.6 1H33L25.6 18z" fill="#3FE0FF" />
    </Svg>
  );
}

/** Uygulama simgesi: gece mavisi zeminde V logosu (assets/icon.png ile aynı çizim). */
export function BrandMark({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024" accessibilityLabel={tx('ValenCRM')}>
      <Defs>
        <LinearGradient id="bmBg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#0C2A6E" />
          <Stop offset="0.55" stopColor="#061230" />
          <Stop offset="1" stopColor="#02040A" />
        </LinearGradient>
        <LinearGradient id="bmV" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#1D5BFF" />
          <Stop offset="1" stopColor="#8FF0FF" />
        </LinearGradient>
      </Defs>
      <Rect width={1024} height={1024} rx={230} fill="url(#bmBg)" />
      {/* 34x30'luk logo 18 katı büyütülüp ortalanır (612x540). */}
      <Path d="M1 3h8l8 17 3.4-7.2 4.4 8.6L19.6 29h-5.2z" fill="url(#bmV)" transform="translate(206 242) scale(18)" />
      <Path d="M21.4 10.6 25.6 1H33L25.6 18z" fill="#3FE0FF" transform="translate(206 242) scale(18)" />
    </Svg>
  );
}
