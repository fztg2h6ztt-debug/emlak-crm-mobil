// Konut kredisi ve tapu harcı hesaplayıcıları. Oranlar düzenlenebilir ve telefonda saklanır.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { shareText } from '../components/contact';
import { Button, Card, Chips, Field, Screen, st as ui } from '../components/ui';
import { annualFromMonthly, DEFAULTS, deedFee, loan, parseAmount, parseRate, VADELER } from '../lib/calc';
import { convert } from '../lib/fx';
import { tl } from '../lib/format';
import { useRates } from '../state/fx';
import { usePref } from '../state/prefs';
import { colors, fonts } from '../theme';

const TABS = ['kredi', 'tapu'] as const;
const TAB_LABELS = { kredi: 'Konut kredisi', tapu: 'Tapu harcı' };
const LOAN_DEF: { rate: string; months: number; down: string } = { rate: String(DEFAULTS.loanRate).replace('.', ','), months: DEFAULTS.loanMonths, down: String(DEFAULTS.downPct) };
const DEED_DEF = { rate: String(DEFAULTS.deedRateEach).replace('.', ','), fee: '' };
const grp = (n: number) => (n ? Math.round(n).toLocaleString('tr-TR') : '');
const amountInput = (v: string) => grp(parseAmount(v));
const pct = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 });

export default function Calculators() {
  const p = useLocalSearchParams<{ tab?: string; price?: string; cur?: string; title?: string }>();
  const rates = useRates();
  const startTl = p.price ? convert(Number(p.price), p.cur || 'TRY', 'TRY', rates) : undefined;
  const converted = !!p.price && (p.cur || 'TRY') !== 'TRY';
  const [tab, setTab] = useState<(typeof TABS)[number]>(p.tab === 'tapu' ? 'tapu' : 'kredi');
  const [price, setPrice] = useState(startTl ? grp(startTl) : '');

  const [lp, setLp] = usePref('calc-loan', LOAN_DEF);
  const [deedP, setDeedP] = usePref('calc-deed', DEED_DEF);
  const [taxValue, setTaxValue] = useState('');
  const [buyerAll, setBuyerAll] = useState(false);

  const P = parseAmount(price);
  const down = Math.min(100, parseRate(lp.down));
  const principal = Math.max(0, P - (P * down) / 100);
  const rate = parseRate(lp.rate);
  const k = loan(principal, rate, lp.months);
  const d = deedFee(P, parseRate(deedP.rate), { taxValue: parseAmount(taxValue), fee: parseAmount(deedP.fee), buyerPaysAll: buyerAll });

  const loanText = () =>
    [
      p.title ? `${p.title}` : '',
      `Konut fiyatı: ${tl(P)}`,
      `Peşinat (%${pct(down)}): ${tl(P - principal)}`,
      `Kredi: ${tl(principal)}, ${k.months} ay, aylık %${pct(rate)}`,
      `Aylık taksit: ${tl(Math.round(k.payment))}`,
      `Toplam geri ödeme: ${tl(Math.round(k.total))} (faiz ${tl(Math.round(k.interest))})`,
      'Tahminî hesaptır; dosya masrafı ve sigortalar dahil değildir. Kesin oran ve taksit için bankaya danışın.',
    ].filter(Boolean).join('\n');
  const deedText = () =>
    [
      p.title ? `${p.title}` : '',
      `Satış bedeli: ${tl(P)}${d.raised ? ` (harç, emlak vergi değeri ${tl(d.base)} üzerinden)` : ''}`,
      `Alıcı: ${tl(Math.round(d.buyer))}`,
      `Satıcı: ${tl(Math.round(d.seller))}`,
      `Toplam: ${tl(Math.round(d.total))}`,
      'Tahminî hesaptır; kesin tutar tapu müdürlüğünde belirlenir.',
    ].filter(Boolean).join('\n');

  return (
    <Screen title="Hesapla" back>
      <Chips options={TABS} value={tab} onChange={(v) => v && setTab(v)} labels={TAB_LABELS} />
      <Field label="Konut fiyatı (TL)" value={price} onChangeText={(v) => setPrice(amountInput(v))} keyboardType="number-pad" placeholder="Örn. 5.000.000" />
      {converted && startTl ? <Text style={[ui.meta, { marginTop: -8, marginBottom: 14 }]}>İlan fiyatı güncel kurla TL'ye çevrildi.</Text> : null}
      {converted && !startTl ? <Text style={[ui.meta, { marginTop: -8, marginBottom: 14 }]}>Kur alınamadı; fiyatı TL olarak yazın.</Text> : null}

      {tab === 'kredi' ? (
        <>
          <View style={s.two}>
            <View style={{ flex: 1 }}><Field label="Peşinat (%)" value={lp.down} onChangeText={(v) => setLp((o) => ({ ...o, down: v.replace(/[^\d,]/g, '') }))} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Field label="Aylık faiz (%)" value={lp.rate} onChangeText={(v) => setLp((o) => ({ ...o, rate: v.replace(/[^\d,.]/g, '') }))} keyboardType="decimal-pad" /></View>
          </View>
          <Text style={ui.label}>Vade</Text>
          <View style={s.chips}>
            {VADELER.map((m) => (
              <Pressable key={m} onPress={() => setLp((o) => ({ ...o, months: m }))} style={[ui.chip, lp.months === m && ui.chipOn]} accessibilityRole="button" accessibilityState={{ selected: lp.months === m }}>
                <Text style={[ui.chipText, lp.months === m && { color: '#fff' }]}>{m} ay</Text>
              </Pressable>
            ))}
          </View>
          <Card style={{ marginTop: 6 }}>
            <Text style={ui.meta}>Aylık taksit</Text>
            <Text style={s.big}>{principal ? tl(Math.round(k.payment)) : '—'}</Text>
            <Row k="Kredi tutarı" v={tl(Math.round(principal))} />
            <Row k="Peşinat" v={tl(Math.round(P - principal))} />
            <Row k="Toplam geri ödeme" v={tl(Math.round(k.total))} />
            <Row k="Toplam faiz" v={tl(Math.round(k.interest))} />
            <Row k="Yıllık bileşik faiz" v={rate ? `%${pct(annualFromMonthly(rate))}` : '—'} />
          </Card>
          <Text style={[ui.meta, { marginTop: 10 }]}>
            Tahminî hesaptır. Banka dosya masrafı ve sigortalar dahil değildir; bankalar kredi tutarına kendi sınırlarını uygular.
          </Text>
          <Text style={[ui.meta, { marginTop: 6 }]}>Varsayılan oran kaynağı: {DEFAULTS.loanRateSource} Oranı kendi bankanızın teklifine göre değiştirin, telefonda saklanır.</Text>
          <View style={s.actions}>
            <Button label="Sonucu paylaş" icon="share" onPress={() => shareText(loanText())} disabled={!principal} style={{ flex: 1 }} />
            <Button label="Varsayılana dön" onPress={() => setLp(LOAN_DEF)} />
          </View>
        </>
      ) : (
        <>
          <Field label="Emlak vergi değeri (TL, isteğe bağlı)" value={taxValue} onChangeText={(v) => setTaxValue(amountInput(v))} keyboardType="number-pad" placeholder="Belediyeden öğrenilir" />
          <View style={s.two}>
            <View style={{ flex: 1 }}><Field label="Harç oranı, her taraf (%)" value={deedP.rate} onChangeText={(v) => setDeedP((o) => ({ ...o, rate: v.replace(/[^\d,.]/g, '') }))} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Field label="Döner sermaye (TL)" value={deedP.fee} onChangeText={(v) => setDeedP((o) => ({ ...o, fee: amountInput(v) }))} keyboardType="number-pad" placeholder="Tapu müdürlüğüne sorun" /></View>
          </View>
          <Chips options={['Yarı yarıya', 'Tamamı alıcıda'] as const} value={buyerAll ? 'Tamamı alıcıda' : 'Yarı yarıya'} onChange={(v) => setBuyerAll(v === 'Tamamı alıcıda')} />
          <Card>
            <Text style={ui.meta}>Toplam tapu harcı</Text>
            <Text style={s.big}>{P ? tl(Math.round(d.total)) : '—'}</Text>
            <Row k="Alıcı öder" v={tl(Math.round(d.buyer))} />
            <Row k="Satıcı öder" v={tl(Math.round(d.seller))} />
            {d.fee ? <Row k="Döner sermaye (alıcıda)" v={tl(Math.round(d.fee))} /> : null}
            <Row k="Harç matrahı" v={tl(Math.round(d.base))} />
          </Card>
          {d.raised ? <Text style={[ui.meta, { marginTop: 10, color: colors.brick }]}>Satış bedeli emlak vergi değerinin altında; harç emlak vergi değeri üzerinden hesaplandı.</Text> : null}
          <Text style={[ui.meta, { marginTop: 10 }]}>Kaynak: {DEFAULTS.deedSource} Döner sermaye ücretini tapu müdürlüğünden ya da TKGM'den kontrol edin. Oranlar telefonda saklanır.</Text>
          <View style={s.actions}>
            <Button label="Sonucu paylaş" icon="share" onPress={() => shareText(deedText())} disabled={!P} style={{ flex: 1 }} />
            <Button label="Varsayılana dön" onPress={() => setDeedP(DEED_DEF)} />
          </View>
        </>
      )}
      <View style={{ height: 24 }} />
    </Screen>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={s.row}>
      <Text style={ui.meta}>{k}</Text>
      <Text style={[ui.bold, { fontSize: 15 }]}>{v}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  two: { flexDirection: 'row', gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  big: { fontFamily: fonts.heavy, fontSize: 30, color: colors.ink, marginTop: 2, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  actions: { flexDirection: 'row', gap: 8, marginTop: 14 },
});
