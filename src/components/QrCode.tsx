import { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

import { makeQr, qrPath } from '../lib/qr';
import { tx } from '../lib/i18n';

/** Metni kare kod olarak çizer. Kameraların okuyabilmesi için beyaz zemin ve 4 modül kenar boşluğu vardır. */
export function QrCode({ value, size = 260, label }: { value: string; size?: number; label?: string }) {
  const q = useMemo(() => makeQr(value, 'M'), [value]);
  const n = q.size + 8;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`} accessibilityRole="image" accessibilityLabel={label ?? tx('Kare kod: {0}', { 0: value })}>
      <Rect x={0} y={0} width={n} height={n} fill="#FFFFFF" />
      <Path d={qrPath(q, 4)} fill="#000000" />
    </Svg>
  );
}
