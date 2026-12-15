// Konut kredisi, tapu harcı ve satışta gelir vergisi (değer artışı) hesaplayıcıları. Oranlar düzenlenebilir ve telefonda saklanır.
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { shareText } from '../contact';
import { Button, Card, Chips, Field, st as ui } from '../ui';
import { annualFromMonthly, DEFAULTS, deedFee, loan, parseAmount, parseRate, payback, VADELER, yearsText } from '../../lib/calc';
import { convert } from '../../lib/fx';
import { dmyToIso, hesaplaVergi, maskDmy, monthLabel, VERGI_NOTICE, VERGI_SOURCES, vergiText, YIUFE_LAST, type Acquire } from '../../lib/vergi';
import { tl } from '../../lib/format';
import { useRates } from '../../state/fx';
import { usePref } from '../../state/prefs';
import { colors, fonts } from '../../theme';
import { tx } from '../../lib/i18n';

const TABS = ['kredi', 'tapu', 'vergi', 'getiri'] as const;
export type CalcTab = (typeof TABS)[number];
const TAB_LABELS = { kredi: 'Konut kredisi', tapu: 'Tapu harcı', vergi: 'Gelir vergisi', getiri: 'Geri dönüş' };
const ACQ_LABELS: Record<Acquire, string> = { bedelli: 'Satın alma', bedelsiz: 'Miras veya bağış' };
const LOAN_DEF: { rate: string; months: number; down: string } = { rate: String(DEFAULTS.loanRate).replace('.', ','), months: DEFAULTS.loanMonths, down: String(DEFAULTS.downPct) };
const DEED_DEF = { rate: String(DEFAULTS.deedRateEach).replace('.', ','), fee: '' };
const grp = (n: number) => (n ? Math.round(n).toLocaleString('tr-TR') : '');
const amountInput = (v: string) => grp(parseAmount(v));
const pct = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 });

export function CalculatorsPanel({ initialTab }: { initialTab?: CalcTab } = {}) {
  const p = useLocalSearchParams<{ tab?: string; price?: string; cur?: string; title?: string }>();
  const rates = useRates();
  const startTl = p.price ? convert(Number(p.price), p.cur || 'TRY', 'TRY', rates) : undefined;
  const converted = !!p.price && (p.cur || 'TRY') !== 'TRY';
  const [tab, setTab] = useState<CalcTab>(initialTab ?? (p.tab === 'tapu' || p.tab === 'vergi' || p.tab === 'getiri' ? p.tab : 'kredi'));
  const [price, setPrice] = useState(startTl ? grp(startTl) : '');

  const [lp, setLp] = usePref('calc-loan', LOAN_DEF);
  const [deedP, setDeedP] = usePref('calc-deed', DEED_DEF);
  const [taxValue, setTaxValue] = useState('');
  const [buyerAll, setBuyerAll] = useState(false);

  const [rent, setRent] = useState('');
  const [yearCost, setYearCost] = useState('');

  const [acq, setAcq] = useState<Acquire>('bedelli');
  const [buyDate, setBuyDate] = useState('');
  const [saleDate, setSaleDate] = useState('');
  const [buyPrice, setBuyPrice] = useState('');
  const [expenses, setExpenses] = useState('');
  const [other, setOther] = useState('');
  const [buyIdx, setBuyIdx] = useState('');
  const [saleIdx, setSaleIdx] = useState('');

  const P = parseAmount(price);
  const down = Math.min(100, parseRate(lp.down));
  const principal = Math.max(0, P - (P * down) / 100);
  const rate = parseRate(lp.rate);
  const k = loan(principal, rate, lp.months);
  const d = deedFee(P, parseRate(deedP.rate), { taxValue: parseAmount(taxValue), fee: parseAmount(deedP.fee), buyerPaysAll: buyerAll });

  const vIn = {
    acquire: acq, buyDate: dmyToIso(buyDate), saleDate: dmyToIso(saleDate), buyPrice: parseAmount(buyPrice), salePrice: P,
    expenses: parseAmount(expenses), otherIncome: parseAmount(other), buyIndex: parseRate(buyIdx), saleIndex: parseRate(saleIdx),
  };
  const v = useMemo(() => hesaplaVergi(vIn), [JSON.stringify(vIn)]); // eslint-disable-line react-hooks/exhaustive-deps
  const pb = payback(P, parseAmount(rent), parseAmount(yearCost));
  const vTone = v.status === 'vergi' ? colors.brick : v.status === 'eksik' ? colors.ink : colors.ok;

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
  const paybackText = () =>
    [
      p.title ? `${p.title}` : '',
      `Fiyat: ${tl(P)}`,
      `Aylık kira: ${tl(parseAmount(rent))}`,
      parseAmount(yearCost) ? `Yıllık gider: ${tl(parseAmount(yearCost))}` : '',
      `Brüt kira getirisi: %${pct(pb.grossPct)}`,
      parseAmount(yearCost) ? `Net kira getirisi: %${pct(pb.netPct)}` : '',
      `Geri dönüş süresi: ${yearsText(pb.years)}`,
      'Kira artışı hesaba katılmamıştır; karşılaştırma içindir.',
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
    <>
      <Chips options={TABS} value={tab} onChange={(v) => v && setTab(v)} labels={TAB_LABELS} />
      {tab === 'vergi' ? <Chips options={['bedelli', 'bedelsiz'] as const} value={acq} onChange={(x) => x && setAcq(x)} labels={ACQ_LABELS} /> : null}
      {tab === 'vergi' && acq === 'bedelli' ? (
        <View style={s.two}>
          <View style={{ flex: 1 }}><Field label={tx('Alış tarihi')} value={buyDate} onChangeText={(x) => setBuyDate(maskDmy(x))} placeholder={tx('GG.AA.YYYY')} keyboardType="number-pad" maxLength={10} /></View>
          <View style={{ flex: 1 }}><Field label={tx('Alış bedeli (TL)')} value={buyPrice} onChangeText={(x) => setBuyPrice(amountInput(x))} keyboardType="number-pad" placeholder={tx('Tapudaki bedel')} /></View>
        </View>
      ) : null}
      {tab === 'vergi' && acq === 'bedelli' ? <Field label={tx('Satış tarihi')} value={saleDate} onChangeText={(x) => setSaleDate(maskDmy(x))} placeholder={tx('GG.AA.YYYY')} keyboardType="number-pad" maxLength={10} /> : null}
      {tab === 'vergi' && acq === 'bedelsiz' ? null : <Field label={tab === 'vergi' ? tx('Satış bedeli (TL)') : tab === 'getiri' ? tx('Satış fiyatı (TL)') : tx('Konut fiyatı (TL)')} value={price} onChangeText={(v) => setPrice(amountInput(v))} keyboardType="number-pad" placeholder={tx('Örn. 5.000.000')} />}
      {converted && startTl ? <Text style={[ui.meta, { marginTop: -8, marginBottom: 14 }]}>{tx('İlan fiyatı güncel kurla TL\'ye çevrildi.')}</Text> : null}
      {converted && !startTl ? <Text style={[ui.meta, { marginTop: -8, marginBottom: 14 }]}>{tx('Kur alınamadı; fiyatı TL olarak yazın.')}</Text> : null}

      {tab === 'kredi' ? (
        <>
          <View style={s.two}>
            <View style={{ flex: 1 }}><Field label={tx('Peşinat (%)')} value={lp.down} onChangeText={(v) => setLp((o) => ({ ...o, down: v.replace(/[^\d,]/g, '') }))} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Field label={tx('Aylık faiz (%)')} value={lp.rate} onChangeText={(v) => setLp((o) => ({ ...o, rate: v.replace(/[^\d,.]/g, '') }))} keyboardType="decimal-pad" /></View>
          </View>
          <Text style={ui.label}>{tx('Vade')}</Text>
          <View style={s.chips}>
            {VADELER.map((m) => (
              <Pressable key={m} onPress={() => setLp((o) => ({ ...o, months: m }))} style={[ui.chip, lp.months === m && ui.chipOn]} accessibilityRole="button" accessibilityState={{ selected: lp.months === m }}>
                <Text style={[ui.chipText, lp.months === m && { color: '#fff' }]}>{m} {tx('ay')}</Text>
              </Pressable>
            ))}
          </View>
          <Card style={{ marginTop: 6 }}>
            <Text style={ui.meta}>{tx('Aylık taksit')}</Text>
            <Text style={s.big}>{principal ? tl(Math.round(k.payment)) : '—'}</Text>
            <Row k={tx('Kredi tutarı')} v={tl(Math.round(principal))} />
            <Row k={tx('Peşinat')} v={tl(Math.round(P - principal))} />
            <Row k={tx('Toplam geri ödeme')} v={tl(Math.round(k.total))} />
            <Row k={tx('Toplam faiz')} v={tl(Math.round(k.interest))} />
            <Row k={tx('Yıllık bileşik faiz')} v={rate ? `%${pct(annualFromMonthly(rate))}` : '—'} />
          </Card>
          <Text style={[ui.meta, { marginTop: 10 }]}>
            {tx('Tahminî hesaptır. Banka dosya masrafı ve sigortalar dahil değildir; bankalar kredi tutarına kendi sınırlarını uygular.')}
          </Text>
          <Text style={[ui.meta, { marginTop: 6 }]}>{tx('Varsayılan oran kaynağı:')} {DEFAULTS.loanRateSource} {tx('Oranı kendi bankanızın teklifine göre değiştirin, telefonda saklanır.')}</Text>
          <View style={s.actions}>
            <Button label={tx('Sonucu paylaş')} icon="share" onPress={() => shareText(loanText())} disabled={!principal} style={{ flex: 1 }} />
            <Button label={tx('Varsayılana dön')} onPress={() => setLp(LOAN_DEF)} />
          </View>
        </>
      ) : tab === 'getiri' ? (
        <>
          <View style={s.two}>
            <View style={{ flex: 1 }}><Field label={tx('Aylık kira (TL)')} value={rent} onChangeText={(x) => setRent(amountInput(x))} keyboardType="number-pad" placeholder={tx('Örn. 25.000')} /></View>
            <View style={{ flex: 1 }}><Field label={tx('Yıllık gider (TL)')} value={yearCost} onChangeText={(x) => setYearCost(amountInput(x))} keyboardType="number-pad" placeholder={tx('İsteğe bağlı')} /></View>
          </View>
          <Card>
            <Text style={ui.meta}>{tx('Geri dönüş süresi')}</Text>
            <Text style={s.big}>{P && parseAmount(rent) ? yearsText(pb.years) : '—'}</Text>
            <Row k={tx('Yıllık kira')} v={tl(Math.round(pb.grossYear))} />
            <Row k={tx('Brüt kira getirisi')} v={P && pb.grossYear ? `%${pct(pb.grossPct)}` : '—'} />
            {parseAmount(yearCost) ? <Row k={tx('Net yıllık kira')} v={tl(Math.round(pb.netYear))} /> : null}
            {parseAmount(yearCost) ? <Row k={tx('Net kira getirisi')} v={P && pb.netYear ? `%${pct(pb.netPct)}` : '—'} /> : null}
          </Card>
          <Text style={[ui.meta, { marginTop: 10 }]}>
            {tx('Fiyat ÷ yıllık kira. Kira artışı ve enflasyon hesaba katılmaz; ilanları birbiriyle karşılaştırmak içindir. Yıllık gider: ev sahibinin ödediği emlak vergisi, DASK, bakım gibi kalemler.')}
          </Text>
          <View style={s.actions}>
            <Button label={tx('Sonucu paylaş')} icon="share" onPress={() => shareText(paybackText())} disabled={!P || !parseAmount(rent)} style={{ flex: 1 }} />
          </View>
        </>
      ) : tab === 'tapu' ? (
        <>
          <Field label={tx('Emlak vergi değeri (TL, isteğe bağlı)')} value={taxValue} onChangeText={(v) => setTaxValue(amountInput(v))} keyboardType="number-pad" placeholder={tx('Belediyeden öğrenilir')} />
          <View style={s.two}>
            <View style={{ flex: 1 }}><Field label={tx('Harç oranı, her taraf (%)')} value={deedP.rate} onChangeText={(v) => setDeedP((o) => ({ ...o, rate: v.replace(/[^\d,.]/g, '') }))} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Field label={tx('Döner sermaye (TL)')} value={deedP.fee} onChangeText={(v) => setDeedP((o) => ({ ...o, fee: amountInput(v) }))} keyboardType="number-pad" placeholder={tx('Tapu müdürlüğüne sorun')} /></View>
          </View>
          <Chips options={['Yarı yarıya', 'Tamamı alıcıda'] as const} value={buyerAll ? 'Tamamı alıcıda' : 'Yarı yarıya'} onChange={(v) => setBuyerAll(v === 'Tamamı alıcıda')} />
          <Card>
            <Text style={ui.meta}>{tx('Toplam tapu harcı')}</Text>
            <Text style={s.big}>{P ? tl(Math.round(d.total)) : '—'}</Text>
            <Row k={tx('Alıcı öder')} v={tl(Math.round(d.buyer))} />
            <Row k={tx('Satıcı öder')} v={tl(Math.round(d.seller))} />
            {d.fee ? <Row k={tx('Döner sermaye (alıcıda)')} v={tl(Math.round(d.fee))} /> : null}
            <Row k={tx('Harç matrahı')} v={tl(Math.round(d.base))} />
          </Card>
          {d.raised ? <Text style={[ui.meta, { marginTop: 10, color: colors.brick }]}>{tx('Satış bedeli emlak vergi değerinin altında; harç emlak vergi değeri üzerinden hesaplandı.')}</Text> : null}
          <Text style={[ui.meta, { marginTop: 10 }]}>{tx('Kaynak:')} {DEFAULTS.deedSource} {tx('Döner sermaye ücretini tapu müdürlüğünden ya da TKGM\'den kontrol edin. Oranlar telefonda saklanır.')}</Text>
          <View style={s.actions}>
            <Button label={tx('Sonucu paylaş')} icon="share" onPress={() => shareText(deedText())} disabled={!P} style={{ flex: 1 }} />
            <Button label={tx('Varsayılana dön')} onPress={() => setDeedP(DEED_DEF)} />
          </View>
        </>
      ) : (
        <>
          {acq === 'bedelli' ? (
            <>
              <View style={s.two}>
                <View style={{ flex: 1 }}><Field label={tx('Satış giderleri (TL)')} value={expenses} onChangeText={(x) => setExpenses(amountInput(x))} keyboardType="number-pad" placeholder={tx('Komisyon, harç')} /></View>
                <View style={{ flex: 1 }}><Field label={tx('Yıl içindeki diğer gelir (TL)')} value={other} onChangeText={(x) => setOther(amountInput(x))} keyboardType="number-pad" placeholder={tx('İsteğe bağlı')} /></View>
              </View>
              {v.missingIndex?.length ? (
                <>
                  <Text style={[ui.meta, { marginBottom: 8 }]}>
                    {v.missingIndex.map(monthLabel).join(' ve ')} {tx('Yİ-ÜFE endeksi uygulamada yok (son eklenen ay')} {monthLabel(YIUFE_LAST)}{tx('). TÜİK\'te yayımlanan değeri yazın.')}
                  </Text>
                  <View style={s.two}>
                    {v.missingIndex.includes(v.buyIndexMonth ?? '') ? <View style={{ flex: 1 }}><Field label={tx('Yİ-ÜFE {0}', { 0: monthLabel(v.buyIndexMonth ?? '') })} value={buyIdx} onChangeText={(x) => setBuyIdx(x.replace(/[^\d,.]/g, ''))} keyboardType="decimal-pad" /></View> : null}
                    {v.missingIndex.includes(v.saleIndexMonth ?? '') ? <View style={{ flex: 1 }}><Field label={tx('Yİ-ÜFE {0}', { 0: monthLabel(v.saleIndexMonth ?? '') })} value={saleIdx} onChangeText={(x) => setSaleIdx(x.replace(/[^\d,.]/g, ''))} keyboardType="decimal-pad" /></View> : null}
                  </View>
                </>
              ) : null}
            </>
          ) : null}
          <Card>
            <Text style={ui.meta}>{tx('Gelir vergisi')}</Text>
            <Text style={[s.verdict, { color: vTone }]}>{v.headline}</Text>
            {v.fiveYear ? <Row k={tx('5 yılın dolduğu gün')} v={v.fiveYear.split('-').reverse().join('.')} /> : null}
            {v.cost !== undefined ? (
              <>
                <Row k={v.indexed ? tx('Endekslenmiş alış bedeli') : tx('Alış bedeli')} v={tl(Math.round(v.cost))} />
                {v.indexRise !== undefined ? <Row k={tx('Yİ-ÜFE artışı ({0} → {1})', { 0: monthLabel(v.buyIndexMonth ?? ''), 1: monthLabel(v.saleIndexMonth ?? '') })} v={`%${pct(v.indexRise)}`} /> : null}
                <Row k={tx('Kazanç')} v={tl(Math.round(Math.max(0, v.gain ?? 0)))} />
                <Row k={tx('İstisna ({0})', { 0: v.rule?.year })} v={tl(v.exemption ?? 0)} />
              </>
            ) : null}
            {v.status === 'vergi' ? (
              <>
                <Row k={tx('Vergiye tabi kazanç')} v={tl(Math.round(v.base ?? 0))} />
                <Row k={tx('Yaklaşık gelir vergisi')} v={tl(Math.round(v.tax ?? 0))} />
                <Row k={tx('Ortalama oran')} v={`%${pct(v.rate ?? 0)}`} />
              </>
            ) : null}
          </Card>
          {v.nearLimit && v.status !== 'bedelsiz' ? <Text style={[ui.meta, { marginTop: 10, color: colors.brick }]}>{tx('Satış 5 yıl sınırına 30 günden yakın. Edinme tarihi kural olarak tapu tescil tarihidir; tapudan önce fiilen teslim aldıysanız tarih değişebilir. Mali müşavirle teyit edin.')}</Text> : null}
          {v.indexRise !== undefined && !v.indexed ? <Text style={[ui.meta, { marginTop: 10 }]}>{tx('Yİ-ÜFE artışı %10\'un altında kaldığı için alış bedeli endekslenmedi.')}</Text> : null}
          {v.ruleNote ? <Text style={[ui.meta, { marginTop: 10, color: colors.brick }]}>{v.ruleNote}</Text> : null}
          {v.filing ? <Text style={[ui.meta, { marginTop: 10 }]}>{v.filing}</Text> : null}
          <Text style={[ui.meta, { marginTop: 10 }]}>
            {tx('Satış giderleri: satışta sizin ödediğiniz, belgeli komisyon ve satıcı tapu harcı gibi giderler. Diğer gelir: aynı yıl beyan edeceğiniz kira gibi gelirlerin vergiye tabi tutarı; dilimi değiştirir. Aynı yıl birden çok satışta istisna bir kez uygulanır.')}
          </Text>
          <Text style={[ui.meta, { marginTop: 10, color: colors.ink }]}>{VERGI_NOTICE}</Text>
          <Text style={[ui.meta, { marginTop: 6 }]}>{tx('Kaynak:')} {VERGI_SOURCES.join(' ')}</Text>
          <View style={s.actions}>
            <Button label={tx('Sonucu paylaş')} icon="share" onPress={() => shareText(vergiText(vIn, v, p.title))} disabled={v.status === 'eksik'} style={{ flex: 1 }} />
          </View>
        </>
      )}
    </>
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
  verdict: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 23, marginTop: 4, marginBottom: 8 },
  big: { fontFamily: fonts.heavy, fontSize: 30, color: colors.ink, marginTop: 2, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  actions: { flexDirection: 'row', gap: 8, marginTop: 14 },
});
