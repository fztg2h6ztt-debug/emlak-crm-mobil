// Tapu sekmesi: TKGM Parsel Sorgu ve Web Tapu başvuru işlemleri için kısa yol ve adımlar.
// Resmi sayfalar tarayıcıda açılır; uygulama sorgu ya da başvuru göndermez, e-Devlet bilgisi istemez.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { Linking, Platform, Share, StyleSheet, Text, View } from 'react-native';

import { Icon } from '../Icon';
import { Button, Card, Field, SearchSelect, Section, st as ui } from '../ui';
import { coordLine, EMPTY_QUERY, missingFor, parcelLine, queryFromListing, TKGM_LINKS, type ParcelQuery } from '../../lib/tapu';
import { useStore } from '../../state/Store';
import { useHomeIl } from '../../lib/region';
import { colors } from '../../theme';
import { tx } from '../../lib/i18n';

async function copy(text: string): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        return true;
      }
      await Share.share({ message: text });
      return false;
    }
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    return false;
  }
}

const open = (url: string) => { Linking.openURL(url); };

export function TapuPanel({ onCalc }: { onCalc?: () => void }) {
  const { listingId } = useLocalSearchParams<{ listingId?: string }>();
  const { state } = useStore();
  const titles = useMemo(() => state.listings.map((l) => l.title || l.id), [state.listings]);
  const [pick, setPick] = useState('');
  // İl boş başlamasın: ofisin çalıştığı il (ilanlardan ya da seçilen bölgeden) önceden yazılır.
  const { il: homeIl } = useHomeIl(state.listings.map((l) => l.city));
  const blank = (): ParcelQuery => ({ ...EMPTY_QUERY, city: homeIl });
  const [q, setQ] = useState<ParcelQuery>(blank);
  useEffect(() => {
    if (homeIl) setQ((o) => (o.city ? o : { ...o, city: homeIl }));
  }, [homeIl]);
  const [copied, setCopied] = useState('');
  const [openMsg, setOpenMsg] = useState('');
  // Uygulama TKGM'ye sorgu göndermez (TKGM izinsiz servis erişimine izin vermiyor). Yazılan bilgiler panoya kopyalanır,
  // resmi Parsel Sorgu sayfası açılır; orada il, ilçe, mahalle seçilip ada ve parsel yapıştırılır.
  const openParsel = async () => {
    const text = [line, coord].filter(Boolean).join('\n');
    const ok = text ? await copy(text) : false;
    setOpenMsg(
      ok
        ? tx('Bilgiler panoya kopyalandı. Açılan TKGM sayfasında sağ üstteki turuncu düğmeye basın, İdari sorguda il, ilçe ve mahalleyi seçin, ada ve parseli yazıp Sorgula\'ya basın.')
        : tx('Açılan TKGM sayfasında sağ üstteki turuncu düğmeye basın, İdari sorguda il, ilçe ve mahalleyi seçin, ada ve parseli yazıp Sorgula\'ya basın.'),
    );
    try {
      await Linking.openURL(TKGM_LINKS.parselSorgu);
    } catch {
      setOpenMsg(tx('TKGM Parsel Sorgu sayfası açılamadı. Tarayıcıda parselsorgu.tkgm.gov.tr adresini açabilirsiniz.'));
    }
  };

  const fill = (title: string) => {
    setPick(title);
    const l = state.listings.find((x) => (x.title || x.id) === title);
    setQ(l ? queryFromListing(l) : blank());
  };
  useEffect(() => {
    const l = listingId ? state.listings.find((x) => x.id === listingId) : undefined;
    if (l) fill(l.title || l.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingId]);

  const set = (k: keyof ParcelQuery) => (v: string) => setQ((o) => ({ ...o, [k]: v }));
  const line = parcelLine(q);
  const coord = coordLine(q);
  const missing = missingFor(q);
  const doCopy = async (key: string, text: string) => {
    if (await copy(text)) { setCopied(key); setTimeout(() => setCopied(''), 2000); }
  };

  return (
    <>
        <Section title={tx('Parsel sorgula')}>
          <Card>
            {titles.length ? <SearchSelect label={tx('İlandan doldur')} options={titles} value={pick} onChange={fill} allowEmpty placeholder={tx('İlan seçin (isteğe bağlı)')} /> : null}
            <View style={s.two}>
              <View style={{ flex: 1 }}><Field label={tx('İl')} value={q.city} onChangeText={set('city')} maxLength={40} /></View>
              <View style={{ flex: 1 }}><Field label={tx('İlçe')} value={q.district} onChangeText={set('district')} maxLength={40} /></View>
            </View>
            <Field label={tx('Mahalle / köy')} value={q.hood} onChangeText={set('hood')} maxLength={60} />
            <View style={s.two}>
              <View style={{ flex: 1 }}><Field label={tx('Ada')} value={q.ada} onChangeText={set('ada')} maxLength={20} keyboardType="number-pad" /></View>
              <View style={{ flex: 1 }}><Field label={tx('Parsel')} value={q.parsel} onChangeText={set('parsel')} maxLength={20} keyboardType="number-pad" /></View>
            </View>
            {line ? (
              <View style={s.result}>
                <Text style={[ui.bold, { flex: 1 }]} selectable>{line}</Text>
                <Button small label={copied === 'line' ? tx('Kopyalandı') : tx('Kopyala')} onPress={() => doCopy('line', line)} />
              </View>
            ) : null}
            {coord ? (
              <View style={s.result}>
                <View style={{ flex: 1 }}>
                  <Text style={ui.meta}>{tx('İlanın konumu (enlem, boylam)')}</Text>
                  <Text style={ui.bold} selectable>{coord}</Text>
                </View>
                <Button small label={copied === 'coord' ? tx('Kopyalandı') : tx('Kopyala')} onPress={() => doCopy('coord', coord)} />
              </View>
            ) : null}
            {missing.length && !coord ? <Text style={[ui.meta, { marginTop: 10, color: colors.brick }]}>{tx('Sorgu için')} {missing.join(', ')} {tx('gerekli.')}</Text> : null}
            <Button label={line ? tx('Kopyala ve TKGM Parsel Sorgu\'yu aç') : tx('TKGM Parsel Sorgu\'yu aç')} icon="link" kind="primary" onPress={() => void openParsel()} style={{ marginTop: 12 }} />
            <Text style={[ui.meta, { marginTop: 8 }]}>{tx('Sorgu TKGM\'nin resmi sayfasında yapılır; TKGM başka uygulamaların doğrudan sorgu yapmasına izin vermediği için sonuç bu ekrana gelmez.')}</Text>
            {openMsg ? <Text style={[ui.meta, { marginTop: 6, color: colors.ink }]}>{openMsg}</Text> : null}
          </Card>
          <Card style={{ marginTop: 10 }}>
            <Text style={[ui.bold, { marginBottom: 6 }]}>{tx('Parsel Sorgu\'da nasıl aranır')}</Text>
            <Text style={s.step}>{tx('1. Sağ üstteki turuncu düğmeyle sorgu panelini açın.')}</Text>
            <Text style={s.step}>{tx('2. İdari sorgulamada il, ilçe ve mahalleyi seçin, ada ve parseli yazıp Sorgula\'ya basın. Ada yoksa yalnızca parseli yazın.')}</Text>
            <Text style={s.step}>{tx('3. Konumu girilmiş ilanlarda koordinat sorgusuna yukarıdaki enlem ve boylamı yazabilirsiniz.')}</Text>
            <Text style={s.step}>{tx('4. Parsele dokununca öznitelik bilgileri açılır. Paylaş bölümünden parselin bağlantısını alıp müşteriye gönderebilirsiniz.')}</Text>
            <Text style={[ui.meta, { marginTop: 6 }]}>{tx('TKGM\'ye göre sorgu sonuçları bilgilendirme amaçlıdır, resmi işlemlerde kullanılamaz. Mahalle adları tapu kayıtlarındaki eski haliyle görünebilir.')}</Text>
          </Card>
        </Section>

        <Section title={tx('Web Tapu başvuru işlemleri')}>
          <Text style={[ui.meta, { marginBottom: 10 }]}>
            {tx('Başvurular resmi sitelerde e-Devlet şifresiyle, mülk sahibi ya da alıcının kendi hesabından yapılır. Uygulama başvuru göndermez; e-Devlet şifrenizi buraya girmeyin.')}
          </Text>
          <LinkCard icon="link" title={tx('Web Tapu')} desc={tx('Satış başvurusu, başvuru takibi ve Taşınmaz Güvenli Ödeme')} onPress={() => open(TKGM_LINKS.webTapu)} />
          <Card style={{ marginBottom: 10 }}>
            <Text style={[ui.bold, { marginBottom: 6 }]}>{tx('Satış başvurusu adımları')}</Text>
            <Text style={s.step}>{tx('1. Satıcı Web Tapu\'ya e-Devlet ile girer ve taşınmaz satış başvurusunu başlatır.')}</Text>
            <Text style={s.step}>{tx('2. Taşınmazı, satış bedelini ve alıcı bilgilerini girer.')}</Text>
            <Text style={s.step}>{tx('3. İsterse Güvenli Ödeme Sistemi\'ni seçer, bankayı ve IBAN\'ını yazar. Sistem bir referans numarası üretir ve taraflara SMS ile gönderir.')}</Text>
            <Text style={s.step}>{tx('4. Alıcı kendi bankasının uygulamasında Taşınmaz Güvenli Ödeme bölümünden bu numarayla öder; para tapu devrine kadar bloke kalır.')}</Text>
            <Text style={s.step}>{tx('5. Tapu müdürlüğünde devir tamamlanınca bedel satıcıya geçer. Güvenli ödemenin bir kullanım bedeli vardır.')}</Text>
          </Card>
          <LinkCard icon="link" title={tx('e-Devlet tapu hizmetleri')} desc={tx('Tapu bilgileri sorgulama, taşınmaz yetkilendirme, yetkilendirildiğim taşınmazlar (emlak işletmesi), harç sorgulama')} onPress={() => open(TKGM_LINKS.eDevlet)} />
          <LinkCard icon="calc" title={tx('Tapu harcı hesapla')} desc={tx('Alıcı ve satıcı harcını uygulamada hesaplayın')} onPress={() => (onCalc ? onCalc() : router.push({ pathname: '/hesapla', params: { tab: 'tapu' } }))} />
          <LinkCard icon="link" title={tx('TKGM e-Tahsilat')} desc={tx('Harç ve döner sermaye ödemesi')} onPress={() => open(TKGM_LINKS.eTahsilat)} />
          <LinkCard icon="link" title={tx('TKGM sıkça sorulan sorular')} desc={tx('Tapu işlemleri, randevu ve belgeler')} onPress={() => open(TKGM_LINKS.sss)} />
        </Section>

        <Section title={tx('Tapu başvuru sorgulama')}>
          <Text style={[ui.meta, { marginBottom: 10 }]}>
            {tx('Tapu müdürlüğündeki başvurunun hangi aşamada olduğunu, eksik belge bildirimini ve randevu bilgisini TKGM\'nin resmi sayfasında görebilirsiniz. Uygulama sorgu göndermez.')}
          </Text>
          <LinkCard icon="link" title={tx('TKGM Başvuru Sorgulama')} desc={tx('İl, müdürlük, yıl ve başvuru numarasıyla durumu görün')} onPress={() => open(TKGM_LINKS.basvuruSorgulama)} />
          <Card style={{ marginBottom: 10 }}>
            <Text style={[ui.bold, { marginBottom: 6 }]}>{tx('Nasıl sorgulanır?')}</Text>
            <Text style={s.step}>{tx('1. Başvurunun yapıldığı ili ve tapu müdürlüğünü seçin.')}</Text>
            <Text style={s.step}>{tx('2. Başvuru yılını ve müdürlüğün verdiği başvuru numarasını yazın.')}</Text>
            <Text style={s.step}>{tx('3. Sorgulayan kişinin T.C. kimlik numarasını (yabancılar için yabancı kimlik numarasını) girin.')}</Text>
            <Text style={s.step}>{tx('4. Güvenlik kodunu yazıp Sorgula\'ya basın.')}</Text>
            <Text style={[ui.meta, { marginTop: 4 }]}>{tx('Web Tapu\'dan başlatılan başvurular Web Tapu hesabından da izlenebilir.')}</Text>
          </Card>
        </Section>
    </>
  );
}

function LinkCard({ icon, title, desc, onPress }: { icon: 'link' | 'calc'; title: string; desc: string; onPress: () => void }) {
  return (
    <Card style={{ marginBottom: 10 }} onPress={onPress}>
      <View style={s.row}>
        <Icon name={icon} size={22} color={colors.brick} />
        <View style={{ flex: 1 }}>
          <Text style={[ui.bold, { fontSize: 16 }]}>{title}</Text>
          <Text style={ui.meta}>{desc}</Text>
        </View>
        <Icon name="chevron" size={18} color={colors.muted} />
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  two: { flexDirection: 'row', gap: 10 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, padding: 10, borderRadius: 8, backgroundColor: colors.lineSoft },
  step: { fontSize: 14, lineHeight: 20, color: colors.ink, marginBottom: 4 },
});
