// Belge hazırlama: şablon seçilir, ilan ve müşteri kayıtlarından doldurulur, alanlar düzenlenir,
// logolu PDF olarak kaydedilir ya da gönderilir. Telefon uygulamasında PDF yerine metin paylaşılır.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { shareText } from '../components/contact';
import { inlineImages, makePdf, sharePdf } from '../lib/nativePdf';
import { docPdf } from '../components/docPdf';
import { Picker } from '../components/Picker';
import { canShareFile, downloadFile, isIOS } from '../components/presentationPdf';
import { Button, Chips, Empty, Field, Screen, Section, st as ui } from '../components/ui';
import { getMarket } from '../lib/market';
import { buildDoc, docHtml, docText, EMPTY_SETTINGS, initValues, templateOf, type DocCtx, type DocSettings } from '../lib/contracts';
import { usePref } from '../state/prefs';
import { useCustomTemplates } from '../state/customContracts';
import { customIdOf, isCustomKind, toDocTemplate } from '../lib/customContracts';
import { useStore } from '../state/Store';
import { tx } from '../lib/i18n';
import { dealLabel } from '../lib/features';

const close = () => (router.canGoBack() ? router.back() : router.replace('/sozlesmeler'));

export default function DocumentScreen() {
  const p = useLocalSearchParams<{ kind?: string; listingId?: string; clientId?: string; day?: string; time?: string }>();
  const { state, plan, logoUrl } = useStore();
  // Yunanca seçiliyken ilan ve randevudaki "Yer gösterme belgesi" Yunanca şablonu açar; İngilizceye geçilebilir.
  const [kind, setKind] = useState(() => (getMarket() === 'GR' && (p.kind ?? 'gosterme') === 'gosterme' ? 'gosterme-el' : p.kind));
  const custom = useCustomTemplates();
  const ct = isCustomKind(kind) ? custom.list.find((x) => x.id === customIdOf(kind!)) : undefined;
  const t = useMemo(() => (ct ? toDocTemplate(ct) : templateOf(kind)), [ct, kind]);
  const [settings] = usePref<DocSettings>('doc-settings', EMPTY_SETTINGS);
  const [listingId, setListingId] = useState(p.listingId ?? '');
  const [clientId, setClientId] = useState(p.clientId ?? '');
  const listing = state.listings.find((l) => l.id === listingId);
  const client = state.clients.find((c) => c.id === clientId);
  const ctx: DocCtx = useMemo(
    () => ({ office: state.office, settings, listing, client, day: p.day, time: p.time }),
    [state.office, settings, listing, client, p.day, p.time],
  );
  const [values, setValues] = useState<Record<string, string>>(() => (t ? initValues(t, ctx) : {}));
  // İlan ya da müşteri değişince alanlar yeni kayıttan doldurulur.
  useEffect(() => {
    if (t) setValues(initValues(t, ctx));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingId, clientId, settings, t?.kind, t?.fields.length]);

  const logo = plan === 'premium' ? logoUrl : '';
  const doc = t ? buildDoc(t, ctx, values, logo) : null;
  const web = Platform.OS === 'web';
  const [msg, setMsg] = useState('');
  const [pdf, setPdf] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const [nbusy, setNbusy] = useState(false);
  const html = doc ? docHtml(doc) : '';
  // PDF ekran açılınca ve her değişiklikten kısa süre sonra hazırlanır; böylece Gönder'e basınca paylaş menüsü hemen açılır.
  useEffect(() => {
    if (!web || !doc) return;
    let live = true;
    setPdf(null);
    setFailed(false);
    const timer = setTimeout(() => {
      docPdf(doc)
        .then((f) => live && setPdf(f))
        .catch(() => live && setFailed(true));
    }, 700);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [web, html]);

  if (!t || !doc) return <Screen title={tx('Belge')} back><Empty text={isCustomKind(kind) && !custom.ready ? tx('Yükleniyor…') : tx('Bu belge şablonu bulunamadı.')} /></Screen>;

  const shareFile = async (f: File) => {
    try {
      await navigator.share({ files: [f], title: doc.title });
      return true;
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setMsg(tx('Paylaş menüsü açılamadı. "PDF olarak kaydet" ile dosyayı indirip WhatsApp\'tan ekleyebilirsiniz.'));
      return false;
    }
  };
  const wait = () => setMsg(failed ? tx('PDF hazırlanamadı. Metni paylaşabilir ya da bir alanı değiştirip tekrar deneyebilirsiniz.') : tx('PDF hazırlanıyor, birkaç saniye sonra tekrar deneyin.'));
  const save = async () => {
    setMsg('');
    if (!pdf) return wait();
    if (isIOS() && canShareFile(pdf)) {
      setMsg(tx('Açılan menüde "Dosyalara Kaydet"i seçin.'));
      await shareFile(pdf);
      return;
    }
    downloadFile(pdf);
    setMsg(tx('PDF indirildi: {0}', { 0: pdf.name }));
  };
  const send = async () => {
    setMsg('');
    if (!pdf) return wait();
    if (canShareFile(pdf)) {
      if (await shareFile(pdf)) close();
      return;
    }
    downloadFile(pdf);
    setMsg(tx('Bu tarayıcı dosyayı doğrudan gönderemiyor. PDF indirildi; WhatsApp\'ta ataç simgesiyle ekleyip gönderebilirsiniz.'));
  };

  // Telefon: belge düğmeye basınca PDF'e çevrilir ve paylaş menüsü açılır.
  const nativeSend = async () => {
    setMsg('');
    setNbusy(true);
    try {
      const uri = await makePdf(await inlineImages(html, logo ? [logo] : []));
      if (!(await sharePdf(uri, tx(t.title)))) setMsg(tx('Paylaş menüsü açılamadı. Metni paylaşabilirsiniz.'));
    } catch {
      setMsg(tx('PDF hazırlanamadı. Metni paylaşabilirsiniz.'));
    }
    setNbusy(false);
  };

  const listings = [...state.listings].sort((a, b) => b.created.localeCompare(a.created));
  const clients = [...state.clients].sort((a, b) => b.last.localeCompare(a.last));
  const missing = !settings.yetkiNo.trim() || !settings.address.trim();

  const footer = (
    <View style={{ gap: 8 }}>
      {msg || (web && !pdf) ? <Text style={ui.meta}>{msg || (failed ? tx('PDF hazırlanamadı.') : tx('PDF hazırlanıyor…'))}</Text> : null}
      {!web ? null : failed ? <Button label={tx('Metni paylaş')} icon="share" onPress={() => shareText(docText(doc))} /> : null}
      {web ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label={tx('PDF olarak kaydet')} style={{ flex: 1 }} onPress={save} />
          <Button label={tx('PDF olarak gönder')} kind="primary" icon="share" style={{ flex: 1 }} onPress={send} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label={tx('Metni paylaş')} style={{ flex: 1 }} onPress={() => shareText(docText(doc))} />
          <Button label={nbusy ? tx('PDF hazırlanıyor…') : tx('PDF olarak gönder')} kind="primary" icon="share" style={{ flex: 1 }} onPress={nativeSend} disabled={nbusy} />
        </View>
      )}
      <Button label={tx('Kapat')} icon="close" onPress={close} />
    </View>
  );

  return (
    <Screen title={tx(t.title)} back footer={footer}>
      {t.lang === 'el' || t.lang === 'en' ? (
        <Chips label={tx('Belgenin dili')} options={['gosterme-el', 'gosterme-en'] as const} value={t.kind as 'gosterme-el'} onChange={(v) => v && setKind(v)} labels={{ 'gosterme-el': 'Ελληνικά', 'gosterme-en': 'English' }} />
      ) : null}
      <Text style={[ui.meta, { marginBottom: 12 }]}>{tx('Bu bir şablondur, hukuki danışmanlık değildir. İmzalatmadan önce metni kontrol edin.')}</Text>
      {missing ? (
        <Text style={[ui.meta, { marginBottom: 12 }]}>
          {t.lang === 'el' || t.lang === 'en' ? tx('ΓΕΜΗ numaranızı ve ofis adresinizi Sözleşmeler sekmesindeki "Belge bilgileri"nden ekleyin; eklenmezse belgede boş satır çıkar.') : tx('Yetki belgesi numaranızı ve ofis adresinizi Sözleşmeler sekmesindeki "Belge bilgileri"nden ekleyin; eklenmezse belgede boş satır çıkar.')}
        </Text>
      ) : null}
      {t.listing ? (
        <>
          <Text style={ui.label}>{tx('Taşınmaz')}</Text>
          <Picker items={listings.map((l) => ({ id: l.id, title: l.title, sub: [dealLabel(l), l.district, l.hood].filter(Boolean).join(' · ') }))} value={listingId} onChange={setListingId} empty={tx('Portföy yok')} />
        </>
      ) : null}
      {t.clientLabel ? (
        <>
          <Text style={ui.label}>{tx(t.clientLabel)}</Text>
          <Picker items={clients.map((c) => ({ id: c.id, title: c.name, sub: [c.kind, c.tel].filter(Boolean).join(' · ') }))} value={clientId} onChange={setClientId} empty={tx('Müşteri yok')} />
        </>
      ) : null}
      {t.fields.map((f) => (
        <Field
          key={f.key}
          label={tx(f.label)}
          value={values[f.key] ?? ''}
          onChangeText={(v) => setValues((o) => ({ ...o, [f.key]: v }))}
          placeholder={f.hint ? tx(f.hint) : undefined}
          multiline={f.multiline}
          maxLength={f.multiline ? 1500 : 200}
        />
      ))}
      <Text style={ui.meta}>{tx('T.C. kimlik numarası ve imzalar belgede boş bırakılır; elle doldurulur.')}</Text>
      <Section title={tx('Ön izleme')}>
        {web ? (
          <iframe title={t.title} srcDoc={html} style={{ width: '100%', minHeight: 640, border: '1px solid #D4CFC7', borderRadius: 8, background: '#fff' }} />
        ) : (
          <Text style={[ui.body16, { fontSize: 13 }]} selectable>{docText(doc)}</Text>
        )}
      </Section>
      <View style={{ height: 24 }} />
    </Screen>
  );
}
