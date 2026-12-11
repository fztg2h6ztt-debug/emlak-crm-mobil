// Mal sahibi raporu ekranı: dönem seçilir, istenirse kısa bir not yazılır, rapor önizlenir.
// Gönderim ücretsizdir: WhatsApp'a hazır metin ya da paylaş menüsüyle logolu PDF. Rapora alıcı müşterilerin adı ve telefonu girmez.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { shareText, whatsapp } from '../../components/contact';
import { PremiumLock } from '../../components/Premium';
import { canShareFile, downloadFile, isIOS, presentationPdf } from '../../components/presentationPdf';
import { Button, Chips, Empty, Field, Screen, st as ui } from '../../components/ui';
import { ownerReport, PERIOD_LABELS, reportHtml, reportPdfData, reportText, type ReportPeriod } from '../../lib/ownerReport';
import { canUse } from '../../lib/plan';
import { useStore } from '../../state/Store';
import { colors } from '../../theme';

const PERIODS = ['7', '30', '0'] as const;
const LABELS: Record<string, string> = { 7: PERIOD_LABELS[7], 30: PERIOD_LABELS[30], 0: PERIOD_LABELS[0] };

export default function OwnerReportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, plan, logoUrl, dispatch } = useStore();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>('7');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const [pdf, setPdf] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const l = state.listings.find((x) => x.id === id);
  const web = Platform.OS === 'web';
  const ok = !!l && canUse('owner', plan);

  const r = useMemo(
    () => (l ? ownerReport(l, { appts: state.appts, clients: state.clients, office: state.office }, { period: Number(period) as ReportPeriod, note, logo: logoUrl }) : null),
    [l, state.appts, state.clients, state.office, period, note, logoUrl],
  );

  // PDF ekran açılınca (ve dönem ya da not değişince, kısa bir beklemeyle) hazırlanır; paylaş menüsü bekletilen dokunuşu reddeder.
  useEffect(() => {
    if (!web || !ok || !r) return;
    let live = true;
    setPdf(null);
    setFailed(false);
    const t = setTimeout(() => {
      presentationPdf(reportPdfData(r))
        .then((f) => live && setPdf(f))
        .catch(() => live && setFailed(true));
    }, 400);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [web, ok, r]);

  if (!l || !r) return <Screen title="İlan bulunamadı" back><Empty text="Bu ilan silinmiş olabilir." /></Screen>;
  if (!ok)
    return (
      <Screen title="Mal sahibi raporu" back>
        <PremiumLock title="Mal sahibi raporu" text="Ev sahibine haftalık logolu rapor: gösterim, ilgilenen müşteri ve teklifler." />
      </Screen>
    );

  const sent = () => dispatch({ type: 'reportSent', listingId: l.id });
  const sendWhatsapp = () => {
    sent();
    whatsapp(l.ownerTel, reportText(r));
  };
  const shareFile = async (f: File) => {
    try {
      await navigator.share({ files: [f], title: `${r.heading} · Mal sahibi raporu` });
      return true;
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setMsg('Paylaş menüsü açılamadı. "PDF olarak kaydet" ile dosyayı indirip WhatsApp\'tan ekleyebilirsiniz.');
      return false;
    }
  };
  const sendPdf = async () => {
    setMsg('');
    if (!pdf) return setMsg('PDF hazırlanıyor, birkaç saniye sonra tekrar deneyin.');
    if (canShareFile(pdf)) {
      if (await shareFile(pdf)) {
        sent();
        setMsg('Rapor gönderildi olarak işaretlendi.');
      }
      return;
    }
    downloadFile(pdf);
    sent();
    setMsg('Bu tarayıcı dosyayı doğrudan gönderemiyor. PDF indirildi; WhatsApp\'ta ataç simgesiyle ekleyip gönderebilirsiniz.');
  };
  const savePdf = async () => {
    setMsg('');
    if (!pdf) return setMsg('PDF hazırlanıyor, birkaç saniye sonra tekrar deneyin.');
    if (isIOS() && canShareFile(pdf)) {
      setMsg('Açılan menüde "Dosyalara Kaydet"i seçin.');
      await shareFile(pdf);
      return;
    }
    downloadFile(pdf);
    setMsg(`PDF indirildi: ${pdf.name}`);
  };

  const status = failed ? 'PDF hazırlanamadı; metni WhatsApp\'tan gönderebilirsiniz.' : web && !pdf ? 'PDF hazırlanıyor…' : '';
  const footer = (
    <View style={{ gap: 8 }}>
      {msg || status ? <Text style={ui.meta}>{msg || status}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {l.ownerTel ? (
          <Button label="WhatsApp'tan gönder" kind="primary" icon="chat" style={{ flex: 1 }} onPress={sendWhatsapp} />
        ) : (
          <Button label="Metni paylaş" kind="primary" icon="share" style={{ flex: 1 }} onPress={() => { sent(); shareText(reportText(r)); }} />
        )}
        {web && !failed ? <Button label="PDF olarak gönder" icon="share" style={{ flex: 1 }} onPress={sendPdf} /> : null}
      </View>
      {web && !failed ? <Button label="PDF olarak kaydet" onPress={savePdf} /> : null}
      <Button label="Kapat" icon="close" onPress={() => (router.canGoBack() ? router.back() : router.replace(`/portfoy/${l.id}`))} />
    </View>
  );

  return (
    <Screen title="Mal sahibi raporu" subtitle={l.owner || undefined} back scroll={!web} footer={footer}>
      <Chips options={PERIODS} value={period} onChange={(v) => v && setPeriod(v)} labels={LABELS} />
      <Field label="Not (isteğe bağlı)" value={note} onChangeText={setNote} placeholder="Örn. Bu hafta iki ciddi alıcı ikinci kez görmek istedi." multiline maxLength={500} />
      <Text style={[ui.meta, { marginBottom: 8 }]}>
        Raporda müşteri adı ya da telefonu yer almaz; yalnızca sayılar ve teklif tutarları görünür.
        {l.reportSent ? ` Son rapor: ${l.reportSent.split('-').reverse().join('.')}.` : ''}
      </Text>
      {web ? (
        <iframe title="Mal sahibi raporu" srcDoc={reportHtml(r)} style={{ flex: 1, width: '100%', minHeight: 380, border: 0, borderRadius: 8, background: '#fff' }} />
      ) : (
        <Text style={[ui.meta, { color: colors.ink, lineHeight: 21 }]}>{reportText(r)}</Text>
      )}
    </Screen>
  );
}
