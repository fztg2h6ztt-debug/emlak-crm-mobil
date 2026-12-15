import Svg, { Polyline, Rect } from 'react-native-svg';
import { tx } from '../lib/i18n';

/** Emlak CRM'in simgesi: koyu zeminde katlardan oluşan E harfi ve kırmızı çatı (assets/icon.png ile aynı çizim). */
export function BrandMark({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024" accessibilityLabel={tx('Emlak CRM')}>
      <Rect width={1024} height={1024} rx={230} fill="#141210" />
      <Polyline points="292,352 512,212 732,352" fill="none" stroke="#C8371E" strokeWidth={48} strokeLinejoin="miter" strokeLinecap="square" />
      <Rect x={352} y={420} width={84} height={380} fill="#F3EEE6" />
      <Rect x={352} y={420} width={320} height={76} fill="#F3EEE6" />
      <Rect x={352} y={572} width={260} height={76} fill="#F3EEE6" />
      <Rect x={352} y={724} width={320} height={76} fill="#F3EEE6" />
    </Svg>
  );
}
