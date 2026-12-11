// Emsal fiyat analizi: kayıtlı benzer ilanlar ve elle eklenen emsallerle m² fiyatı karşılaştırması.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { shareText } from '../../components/contact';
import { PremiumLock } from '../../components/Premium';
import { Button, Card, Chips, Empty, Field, Screen, Section, st as ui } from '../../components/ui';
import { parseAmount } from '../../lib/calc';
import { emsal, emsalText, emsalVerdict, fromTl, type ManualComp } from '../../lib/emsal';
import { money, tl, uid } from '../../lib/format';
import { canUse } from '../../lib/plan';
import { useRates } from '../../state/fx';
import { usePref } from '../../state/prefs';
import { useStore } from '../../state/Store';
import { colors, fonts } from '../../theme';

const grp = (v: string) => { const n = parseAmount(v); return n ? Math.round(n).toLocaleString('tr-TR') : ''; };

export default function Emsal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, plan } = useStore();
  const rates = useRates();
  const [manual, setManual] = usePref<ManualComp[]>(`emsal-${id}`, []);
  const [label, setLabel] = useState('');
  const [price, setPrice] = useState('');
  const [m2, setM2] = useState('');
  const [sold, setSold] = useState(false);
  const [err, setErr] = useState('');
  const l = state.listings.find((x) => x.id === id);
  if (!l) return <Screen title="Emsal analizi" back><Empty text="Bu ilan silinmiş olabilir." /></Screen>;
  if (!canUse('emsal', plan))
    return (
      <Screen title="Emsal analizi" back>
        <PremiumLock title="Emsal fiyat analizi Premium'da" text="İlanın m² fiyatını benzer ilanlarla karşılaştırın, önerilen fiyat aralığını mal sahibine gönderin." />
      </Screen>
    );

  const r = emsal(l, state.listings, rates, manual);
  const cur = l.currency || 'TRY';
  const show = (n?: number) => (n == null ? '—' : cur === 'TRY' ? tl(Math.round(n)) : `${money(Math.round(fromTl(n, cur, rates) ?? 0), cur)}`);
  const unit = (n: number) => `${tl(Math.round(n))}/m²`;

  const add = () => {
    const p = parseAmount(price);
    const a = parseAmount(m2);
    if (!p || !a) return setErr('Emsalin fiyatını (TL) ve metrekaresini yazın.');
    setManual((o) => [...o, { id: uid(), label: label.trim() || 'Elle eklenen emsal', price: p, m2: a, sold }].slice(-30));
    setLabel(''); setPrice(''); setM2(''); setSold(false); setErr('');
  };

  return (
    <Screen title="Emsal analizi" subtitle={l.title} back footer={r ? <Button label="Analizi paylaş" icon="share" kind="primary" style={{ flex: 1 }} onPress={() => shareText(emsalText(l, r, (n) => tl(Math.round(n))))} /> : undefined}>
      {r ? (
        <Card>
          <Text style={ui.meta}>Önerilen fiyat aralığı{r.subjectM2 ? ` (${r.subjectM2} m²)` : ''}</Text>
          <Text style={s.big}>{r.low != null ? `${show(r.low)} – ${show(r.high)}` : '—'}</Text>
          <Text style={[ui.bold, { marginBottom: 8, color: r.diffPct != null && Math.abs(r.diffPct) > 5 ? colors.brick : colors.ink }]}>{emsalVerdict(r)}</Text>
          <Row k="Karşılaştırma" v={`${r.scope}, ${r.comps.length} emsal`} />
          <Row k="m² fiyatı ortanca" v={unit(r.median)} />
          <Row k="Orta yarı" v={`${unit(r.q1)} – ${unit(r.q3)}`} />
          {r.subjectUnit != null ? <Row k="Bu ilan" v={unit(r.subjectUnit)} /> : null}
          {r.comps.length < 3 ? <Text style={[ui.meta, { marginTop: 8, color: colors.brick }]}>Emsal sayısı az; sonuç yön göstermek içindir. Aşağıdan emsal ekleyebilirsiniz.</Text> : null}
        </Card>
      ) : (
        <Empty text={`Karşılaştıracak ${l.deal.toLowerCase()} ${l.type.toLowerCase()} yok. Aşağıdan sahibinden ya da tapu verisinden emsal ekleyin.`} />
      )}
      <Text style={[ui.meta, { marginTop: 10 }]}>Ofis kayıtlarınızdaki aynı tip ve işlemdeki ilanlar kullanılır; satılan ve kiralananlarda gerçekleşen bedel alınır. Ekspertiz değerlemesi yerine geçmez.</Text>

      {r && r.comps.length ? (
        <Section title="Emsaller">
          <Card>
            {r.comps.map((c) => (
              <Pressable
                key={c.id}
                onPress={c.listingId ? () => router.push(`/portfoy/${c.listingId}`) : undefined}
                disabled={!c.listingId}
                style={s.comp}
                accessibilityRole={c.listingId ? 'button' : undefined}
              >
                <View style={{ flex: 1 }}>
                  <Text style={ui.bold} numberOfLines={1}>{c.label}</Text>
                  <Text style={ui.meta}>{c.m2} m² · {tl(Math.round(c.price))} · {c.manual ? 'elle eklendi' : c.sold ? 'gerçekleşen' : 'ilan fiyatı'}</Text>
                </View>
                <Text style={ui.bold}>{unit(c.unit)}</Text>
                {c.manual ? (
                  <Pressable onPress={() => setManual((o) => o.filter((m) => m.id !== c.id))} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${c.label} emsalini kaldır`}>
                    <Text style={[ui.bold, { color: colors.brick, marginLeft: 10 }]}>Kaldır</Text>
                  </Pressable>
                ) : null}
              </Pressable>
            ))}
          </Card>
        </Section>
      ) : null}

      <Section title="Emsal ekle">
        <Field label="Açıklama" value={label} onChangeText={setLabel} placeholder="Örn. Aynı sokak, 3+1, sahibinden" />
        <View style={s.two}>
          <View style={{ flex: 1 }}><Field label="Fiyat (TL)" value={price} onChangeText={(v) => setPrice(grp(v))} keyboardType="number-pad" /></View>
          <View style={{ flex: 1 }}><Field label="m²" value={m2} onChangeText={(v) => setM2(v.replace(/\D/g, ''))} keyboardType="number-pad" /></View>
        </View>
        <Chips options={['İlan fiyatı', 'Gerçekleşen satış'] as const} value={sold ? 'Gerçekleşen satış' : 'İlan fiyatı'} onChange={(v) => setSold(v === 'Gerçekleşen satış')} />
        {err ? <Text style={[ui.bold, { color: colors.brick, marginBottom: 8 }]}>{err}</Text> : null}
        <Button label="Emsali ekle" icon="plus" onPress={add} />
        <Text style={[ui.meta, { marginTop: 8 }]}>Elle eklenen emsaller bu telefonda saklanır.</Text>
      </Section>
      <View style={{ height: 24 }} />
    </Screen>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={s.row}>
      <Text style={ui.meta}>{k}</Text>
      <Text style={[ui.bold, { fontSize: 15, flexShrink: 1, textAlign: 'right' }]}>{v}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  big: { fontFamily: fonts.heavy, fontSize: 24, color: colors.ink, marginTop: 2, marginBottom: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 5, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  comp: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  two: { flexDirection: 'row', gap: 10 },
});
