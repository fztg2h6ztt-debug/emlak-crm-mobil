// Yunanca seçiliyken Hesapla sekmesi: Yunanistan'da alıcı masrafları, Golden Visa kontrolü, konut kredisi ve geri dönüş (euro).
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { shareText } from '../contact';
import { Button, Card, Chips, Field, SearchSelect, st as ui } from '../ui';
import { GR_UNITS } from '../../data/gr-bolgeler';
import { loan, parseAmount, parseRate, payback, yearsText } from '../../lib/calc';
import { money } from '../../lib/format';
import { convert } from '../../lib/fx';
import { GR_DEFAULTS, GR_SOURCES, goldenVisa, greekCosts } from '../../lib/greece';
import { getLang, tx } from '../../lib/i18n';

/** Yüzde işareti: Türkçede başta (%3), Yunanca ve İngilizcede sonda (3%). */
const pc = (v: string) => (getLang() === 'tr' ? `%${v}` : `${v}%`);
import { useRates } from '../../state/fx';
import { usePref } from '../../state/prefs';
import { colors, fonts } from '../../theme';

const TABS = ['masraf', 'gv', 'kredi', 'getiri'] as const;
type Tab = (typeof TABS)[number];
const TAB_LABELS = { masraf: 'Alım masrafları', gv: 'Golden Visa', kredi: 'Konut kredisi', getiri: 'Geri dönüş' };
const VADE_YIL = [10, 15, 20, 25, 30] as const;
const eur = (n: number) => money(Math.round(n), 'EUR');
const grp = (n: number) => (n ? Math.round(n).toLocaleString('el-GR') : '');
const amountInput = (v: string) => grp(parseAmount(v));
const pct = (n: number) => n.toLocaleString('el-GR', { maximumFractionDigits: 2 });
const num = (n: number) => String(n).replace('.', ',');

const COST_DEF = { notary: num(GR_DEFAULTS.notary), registry: num(GR_DEFAULTS.registry), lawyer: num(GR_DEFAULTS.lawyer), agent: num(GR_DEFAULTS.agent) };
const LOAN_DEF = { rate: num(GR_DEFAULTS.mortgageRate), years: 25, down: '30' };

export function GreekCalculatorsPanel() {
  const p = useLocalSearchParams<{ tab?: string; price?: string; cur?: string; title?: string }>();
  const rates = useRates();
  const start = p.price ? convert(Number(p.price), p.cur || 'EUR', 'EUR', rates) : undefined;
  const [tab, setTab] = useState<Tab>(p.tab === 'getiri' ? 'getiri' : p.tab === 'kredi' ? 'kredi' : 'masraf');
  const [price, setPrice] = useState(start ? grp(start) : '');
  const [objective, setObjective] = useState('');
  const [newBuild, setNewBuild] = useState(false);
  const [nonEu, setNonEu] = useState(false);
  const [contract, setContract] = useState('');
  const [cp, setCp] = usePref('calc-gr-costs', COST_DEF);
  const [lp, setLp] = usePref('calc-gr-loan', LOAN_DEF);
  const [unit, setUnit] = useState('');
  const [area, setArea] = useState('');
  const [extra, setExtra] = useState<'' | 'Küçük ada (nüfus 3.100 ve altı)' | 'Ticari → konut dönüşümü / tescilli bina'>('');
  const [rent, setRent] = useState('');
  const [yearCost, setYearCost] = useState('');

  const P = parseAmount(price);
  const contractIso = /^\d{2}\.\d{2}\.\d{4}$/.test(contract) ? contract.split('.').reverse().join('-') : undefined;
  const c = greekCosts({
    price: P, objectiveValue: parseAmount(objective), newBuildVat: newBuild, nonEuResident: nonEu, contractDate: contractIso,
    notaryPct: parseRate(cp.notary), registryPct: parseRate(cp.registry), lawyerPct: parseRate(cp.lawyer), agentPct: parseRate(cp.agent),
  });
  const gv = goldenVisa({ status: 'Satılık', priceEur: P || null, city: unit, area: parseAmount(area), smallIsland: extra.startsWith('Küçük'), conversion: extra.startsWith('Ticari') });
  const down = Math.min(100, parseRate(lp.down));
  const principal = Math.max(0, P - (P * down) / 100);
  const annual = parseRate(lp.rate);
  const k = loan(principal, annual / 12, lp.years * 12);
  const pb = payback(P, parseAmount(rent), parseAmount(yearCost));

  const costText = () =>
    [
      p.title || '',
      `${tx('Fiyat')}: ${eur(P)}`,
      ...c.lines.map((l) => `${tx(l.label)}: ${eur(l.amount)}`),
      `${tx('Toplam')}: ${eur(c.total)} (${pc(pct(c.totalPct))})`,
      tx('Tahminidir; noter, avukat ve emlakçı ücretleri pazarlıkla belirlenir.'),
    ].filter(Boolean).join('\n');

  return (
    <>
      <Chips options={TABS} value={tab} onChange={(v) => v && setTab(v)} labels={TAB_LABELS} />
      <Field label={tab === 'getiri' ? tx('Satış fiyatı (€)') : tx('Konut fiyatı (€)')} value={price} onChangeText={(v) => setPrice(amountInput(v))} keyboardType="number-pad" placeholder={tx('Örn. 450.000')} />

      {tab === 'masraf' ? (
        <>
          <Field label={tx('Vergi değeri, αντικειμενική αξία (€, isteğe bağlı)')} value={objective} onChangeText={(v) => setObjective(amountInput(v))} keyboardType="number-pad" placeholder={tx('Vergi, fiyatla bundan büyüğü üzerinden alınır')} />
          <Chips options={['İkinci el', 'Yeni yapı (KDV)'] as const} value={newBuild ? 'Yeni yapı (KDV)' : 'İkinci el'} onChange={(v) => setNewBuild(v === 'Yeni yapı (KDV)')} />
          <Chips options={['AB vatandaşı / AB\'de vergi mukimi', 'AB dışında vergi mukimi'] as const} value={nonEu ? 'AB dışında vergi mukimi' : 'AB vatandaşı / AB\'de vergi mukimi'} onChange={(v) => setNonEu(v === 'AB dışında vergi mukimi')} />
          {nonEu ? (
            <Field label={tx('Sözleşme tarihi')} value={contract} onChangeText={(v) => setContract(v.replace(/[^\d.]/g, '').slice(0, 10))} placeholder={tx('GG.AA.YYYY')} keyboardType="numbers-and-punctuation" maxLength={10} />
          ) : null}
          <View style={s.two}>
            <View style={{ flex: 1 }}><Field label={tx('Noter (%)')} value={cp.notary} onChangeText={(v) => setCp((o) => ({ ...o, notary: v.replace(/[^\d,.]/g, '') }))} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Field label={tx('Tapu sicili (%)')} value={cp.registry} onChangeText={(v) => setCp((o) => ({ ...o, registry: v.replace(/[^\d,.]/g, '') }))} keyboardType="decimal-pad" /></View>
          </View>
          <View style={s.two}>
            <View style={{ flex: 1 }}><Field label={tx('Avukat (%)')} value={cp.lawyer} onChangeText={(v) => setCp((o) => ({ ...o, lawyer: v.replace(/[^\d,.]/g, '') }))} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Field label={tx('Emlakçı (%)')} value={cp.agent} onChangeText={(v) => setCp((o) => ({ ...o, agent: v.replace(/[^\d,.]/g, '') }))} keyboardType="decimal-pad" /></View>
          </View>
          <Card>
            <Text style={ui.meta}>{tx('Alıcının toplam masrafı')}</Text>
            <Text style={s.big}>{P ? eur(c.total) : '—'}</Text>
            {P ? <Text style={[ui.meta, { marginTop: -6, marginBottom: 6 }]}>{tx('Fiyatın %{0}\'ı', { 0: pct(c.totalPct) })}</Text> : null}
            {c.lines.map((l) => (
              <Row key={l.key} k={l.key === 'tax' ? `${tx(l.label)} (${pc(pct(c.taxRate))})` : tx(l.label)} v={P ? eur(l.amount) : '—'} />
            ))}
          </Card>
          {nonEu && !c.nonEuApplied ? (
            <Text style={[ui.bold, { color: colors.brick, marginTop: 10 }]}>{tx('1 Temmuz 2027 ve sonrasında imzalanan sözleşmelerde AB dışında vergi mukimi bireyler konut için %15 devir vergisi öder (5355/2026 sayılı kanun). Tarihi yazarsanız hesaba katılır.')}</Text>
          ) : null}
          {c.nonEuApplied ? <Text style={[ui.bold, { color: colors.brick, marginTop: 10 }]}>{tx('AB dışı alıcı için %15 devir vergisi uygulandı (5355/2026 sayılı kanun, 1 Temmuz 2027\'den itibaren).')}</Text> : null}
          <Text style={[ui.meta, { marginTop: 10 }]}>
            {tx('Devir vergisi %3 ve bunun %3\'ü belediye payı, toplam %3,09; fiyatla vergi değerinden büyüğü üzerinden alınır. Yeni yapılarda %24 KDV 31 Aralık 2026\'ya kadar askıda; askıdayken devir vergisi ödenir. Noter, avukat ve emlakçı oranları pazarlıkla belirlenir. Kontrol: 16.12.2026.')}
          </Text>
          <View style={s.actions}>
            <Button label={tx('Sonucu paylaş')} icon="share" onPress={() => shareText(costText())} disabled={!P} style={{ flex: 1 }} />
            <Button label={tx('Varsayılana dön')} onPress={() => setCp(COST_DEF)} />
          </View>
          <Pressable onPress={() => Linking.openURL(GR_SOURCES.costs)} accessibilityRole="link"><Text style={s.link}>{tx('Kaynak: PwC Yunanistan emlak vergileri')}</Text></Pressable>
        </>
      ) : tab === 'gv' ? (
        <>
          <SearchSelect label={tx('Bölge birimi')} options={GR_UNITS} value={unit} onChange={setUnit} placeholder={tx('Bölge seçin')} allowCustom />
          <Field label={tx('Alan (m²)')} value={area} onChangeText={(v) => setArea(v.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="120" />
          <Chips options={['Küçük ada (nüfus 3.100 ve altı)', 'Ticari → konut dönüşümü / tescilli bina'] as const} value={extra} onChange={setExtra} allowEmpty />
          <Card>
            <Text style={ui.meta}>{tx('Golden Visa ön değerlendirmesi')}</Text>
            <Text style={[s.verdict, { color: gv.eligible === true ? colors.ok : gv.eligible === false ? colors.brick : colors.ink }]}>
              {gv.eligible === true ? tx('Şartları sağlıyor görünüyor') : gv.eligible === false ? tx('Şartları sağlamıyor') : tx('Bilgi eksik')}
            </Text>
            <Row k={tx('En düşük yatırım')} v={gv.threshold ? eur(gv.threshold) : '—'} />
            {gv.checks.filter((x) => x.key !== 'sale').map((x) => (
              <Row key={x.key} k={tx(x.text)} v={x.ok === true ? '✓' : x.ok === false ? '✗' : '?'} />
            ))}
          </Card>
          <Text style={[ui.meta, { marginTop: 10 }]}>
            {tx('800.000 €: Attika, Selanik, Mikonos, Santorini ve nüfusu 3.100\'ü aşan adalar. 400.000 €: diğer bölgeler. Tek mülk, en az 120 m²; ticari yapıdan konuta dönüşüm ve tescilli bina restorasyonunda 250.000 €. Kısa süreli kiralama yasaktır. Ön değerlendirmedir; başvurudan önce avukat kontrol etmelidir. Kontrol: 16.12.2026.')}
          </Text>
          <Pressable onPress={() => Linking.openURL(GR_SOURCES.goldenVisa)} accessibilityRole="link"><Text style={s.link}>{tx('Kaynak: IBA, 5100/2024 sayılı kanun özeti')}</Text></Pressable>
        </>
      ) : tab === 'kredi' ? (
        <>
          <View style={s.two}>
            <View style={{ flex: 1 }}><Field label={tx('Peşinat (%)')} value={lp.down} onChangeText={(v) => setLp((o) => ({ ...o, down: v.replace(/[^\d,]/g, '') }))} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Field label={tx('Yıllık faiz (%)')} value={lp.rate} onChangeText={(v) => setLp((o) => ({ ...o, rate: v.replace(/[^\d,.]/g, '') }))} keyboardType="decimal-pad" /></View>
          </View>
          <Text style={ui.label}>{tx('Vade')}</Text>
          <View style={s.chips}>
            {VADE_YIL.map((y) => (
              <Pressable key={y} onPress={() => setLp((o) => ({ ...o, years: y }))} style={[ui.chip, lp.years === y && ui.chipOn]} accessibilityRole="button" accessibilityState={{ selected: lp.years === y }}>
                <Text style={[ui.chipText, lp.years === y && { color: '#fff' }]}>{y} {tx('yıl')}</Text>
              </Pressable>
            ))}
          </View>
          <Card>
            <Text style={ui.meta}>{tx('Aylık taksit')}</Text>
            <Text style={s.big}>{principal ? eur(k.payment) : '—'}</Text>
            <Row k={tx('Kredi tutarı')} v={eur(principal)} />
            <Row k={tx('Peşinat')} v={eur(P - principal)} />
            <Row k={tx('Toplam geri ödeme')} v={eur(k.total)} />
            <Row k={tx('Toplam faiz')} v={eur(k.interest)} />
          </Card>
          <Text style={[ui.meta, { marginTop: 10 }]}>{tx('Varsayılan oran: Yunanistan\'da 5 yıla kadar sabit faizli konut kredilerinin ortalaması yıllık %2,95 (ECB verisi, Şubat 2026). Oranı bankanızın teklifine göre değiştirin. AB dışında oturanlara Yunan bankaları genellikle daha yüksek peşinat ister.')}</Text>
          <View style={s.actions}><Button label={tx('Varsayılana dön')} onPress={() => setLp(LOAN_DEF)} /></View>
        </>
      ) : (
        <>
          <View style={s.two}>
            <View style={{ flex: 1 }}><Field label={tx('Aylık kira (€)')} value={rent} onChangeText={(x) => setRent(amountInput(x))} keyboardType="number-pad" placeholder={tx('Örn. 1.200')} /></View>
            <View style={{ flex: 1 }}><Field label={tx('Yıllık gider (€)')} value={yearCost} onChangeText={(x) => setYearCost(amountInput(x))} keyboardType="number-pad" placeholder={tx('ENFIA, aidat, bakım')} /></View>
          </View>
          <Card>
            <Text style={ui.meta}>{tx('Geri dönüş süresi')}</Text>
            <Text style={s.big}>{P && parseAmount(rent) ? yearsText(pb.years) : '—'}</Text>
            <Row k={tx('Yıllık kira')} v={eur(pb.grossYear)} />
            <Row k={tx('Brüt kira getirisi')} v={P && pb.grossYear ? `%${pct(pb.grossPct)}` : '—'} />
            {parseAmount(yearCost) ? <Row k={tx('Net kira getirisi')} v={P && pb.netYear ? `%${pct(pb.netPct)}` : '—'} /> : null}
          </Card>
          <Text style={[ui.meta, { marginTop: 10 }]}>{tx('Golden Visa ile alınan mülk kısa süreli (Airbnb) kiraya verilemez; uzun süreli kira serbesttir.')}</Text>
        </>
      )}
    </>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={s.row}>
      <Text style={[ui.meta, { flex: 1, paddingRight: 8 }]}>{k}</Text>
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
  link: { fontSize: 13, color: colors.ink, textDecorationLine: 'underline', marginTop: 10 },
});
