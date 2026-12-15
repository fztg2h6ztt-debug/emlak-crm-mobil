import { Text, type StyleProp, type TextStyle } from 'react-native';

import { fdate, money } from '../lib/format';
import { equivalents, FX_SOURCE } from '../lib/fx';
import { useRates } from '../state/fx';
import { st as ui } from './ui';
import { tx } from '../lib/i18n';

/** "≈ 412.000 $ · 380.000 €": tutarın güncel kurla diğer para birimlerindeki karşılığı. Kur yoksa hiçbir şey. */
export function FxLine({ amount, cur, style }: { amount?: number; cur?: string; style?: StyleProp<TextStyle> }) {
  const r = useRates();
  const eq = equivalents(amount, cur, r);
  if (!eq.length) return null;
  return <Text style={[ui.meta, style]}>≈ {eq.map((e) => money(e.value, e.cur)).join(' · ')}</Text>;
}

/** Kurun tarihi ve kaynağı, küçük yazıyla. */
export function FxNote({ style }: { style?: StyleProp<TextStyle> }) {
  const r = useRates();
  if (!r) return null;
  return <Text style={[ui.meta, { fontSize: 12 }, style]}>{tx('Kur:')} {fdate(r.date)}, {FX_SOURCE}</Text>;
}
