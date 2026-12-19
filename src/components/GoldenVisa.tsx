// Yunanca seçiliyken ilan formunda: Golden Visa ön değerlendirmesi ve ilanı "Golden Visa'ya uygun" olarak işaretleme.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { type Listing } from '../data/types';
import { GOLDEN_VISA, toggle } from '../lib/features';
import { money } from '../lib/format';
import { convert } from '../lib/fx';
import { goldenVisa, GV_MIN_AREA } from '../lib/greece';
import { tx } from '../lib/i18n';
import { useRates } from '../state/fx';
import { colors } from '../theme';
import { Chips, st as ui } from './ui';

const SMALL = 'Küçük ada (nüfus 3.100 ve altı)';
const CONV = 'Ticari → konut dönüşümü / tescilli bina';

export function GoldenVisaBox({ f, price, set }: {
  f: Listing;
  price?: number;
  set: <K extends keyof Listing>(k: K, v: Listing[K]) => void;
}) {
  const r = useRates();
  const cur = f.currency ?? 'EUR';
  const priceEur = price ? (cur === 'EUR' ? price : convert(price, cur, 'EUR', r) ?? null) : null;
  const flags = f.features ?? [];
  // Ada nüfusu ve dönüşüm durumu yalnızca hesap içindir, kaydedilmez.
  const [extra, setExtra] = useState<'' | typeof SMALL | typeof CONV>('');
  const smallIsland = extra === SMALL;
  const conversion = extra === CONV;
  const res = goldenVisa({
    status: f.deal, priceEur, city: f.city, area: Math.max(f.gross ?? 0, f.net ?? 0), smallIsland, conversion,
  });
  const on = flags.includes(GOLDEN_VISA);
  const verdict = res.eligible === true ? tx('Şartları sağlıyor görünüyor') : res.eligible === false ? tx('Şartları sağlamıyor') : tx('Bilgi eksik');
  const tone = res.eligible === true ? colors.ok : res.eligible === false ? colors.brick : colors.muted;
  return (
    <View style={s.box}>
      <Text style={[ui.bold, { fontSize: 16 }]}>Golden Visa</Text>
      <Text style={[ui.meta, { marginBottom: 8 }]}>
        {tx('Yunanistan oturum izni için en düşük yatırım: Attika, Selanik, Mikonos, Santorini ve nüfusu 3.100\'ü aşan adalarda 800.000 €, diğer bölgelerde 400.000 €. Tek mülk, en az {0} m².', { 0: GV_MIN_AREA })}
      </Text>
      <Text style={[ui.bold, { color: tone }]}>
        {verdict}{res.threshold ? ` · ${tx('eşik')} ${money(res.threshold, 'EUR')}` : ''}
      </Text>
      {res.checks.map((c) => (
        <Text key={c.key} style={ui.meta}>
          {c.ok === true ? '✓' : c.ok === false ? '✗' : '?'} {tx(c.text)}
        </Text>
      ))}
      {priceEur && cur !== 'EUR' ? <Text style={ui.meta}>≈ {money(Math.round(priceEur), 'EUR')}</Text> : null}
      <View style={{ height: 8 }} />
      <Chips
        options={[SMALL, CONV] as const}
        value={extra}
        allowEmpty
        onChange={setExtra}
      />
      <Pressable
        onPress={() => set('features', toggle(flags, GOLDEN_VISA))}
        style={[ui.chip, on && { backgroundColor: colors.solid }]}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on }}
      >
        <Text style={[ui.chipText, on && { color: '#fff' }]}>{on ? '✓ ' : ''}{tx('İlanda "Golden Visa\'ya uygun" olarak göster')}</Text>
      </Pressable>
      <Text style={[ui.meta, { fontSize: 12, marginTop: 6 }]}>
        {tx('Ön değerlendirmedir; başvurudan önce avukat kontrol etmelidir. Kısa süreli kiralama (Airbnb) yasaktır. Kaynak: 5100/2024 sayılı kanun, kontrol 16.12.2026.')}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  box: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 12, marginBottom: 14, backgroundColor: colors.surface },
});
