// Logolu sunum ekranı: sunum uygulamanın içinde açılır, üstte Geri, altta "PDF olarak kaydet", "PDF olarak gönder" ve "Kapat".
// PDF dosyası ekran açılınca hazırlanır; böylece düğmeye basınca paylaş menüsü hemen açılır (telefonlar bekletilen paylaşımı reddeder).
// Eskiden yeni sekmede açılıyordu; ana ekrana eklenmiş uygulamada o sekmeden geri dönülemiyordu.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { shareText } from '../../components/contact';
import { canShareFile, downloadFile, isIOS, presentationPdf } from '../../components/presentationPdf';
import { Button, Empty, Screen, st as ui } from '../../components/ui';
import { presentationData, presentationHtml, presentationParts } from '../../lib/presentation';
import { listingShareText } from '../../lib/share';
import { SHOW_PAID } from '../../lib/storeRules';
import { useStore } from '../../state/Store';
import { tx } from '../../lib/i18n';

const close = (id?: string) => (router.canGoBack() ? router.back() : router.replace(id ? `/portfoy/${id}` : '/'));

/**
 * Sunumu uygulamanın kendi sayfasına yalnızca yazdırmada görünen bir katman olarak koyup yazdırır.
 * iPhone Safari bir çerçevenin içini ayrıca yazdıramadığı için çerçeve yerine bu yol kullanılır;
 * yazdırma penceresi kapanınca katman kaldırılır ve ekran olduğu gibi kalır.
 */
function printScoped(css: string, html: string) {
  const doc = document;
  doc.getElementById('sunum-print')?.remove();
  doc.getElementById('sunum-print-style')?.remove();
  const style = doc.createElement('style');
  style.id = 'sunum-print-style';
  style.textContent = `#sunum-print{display:none}
@media print{body>*:not(#sunum-print){display:none!important}#sunum-print{display:block!important}html,body{background:#fff!important;height:auto!important;overflow:visible!important}}
${css}`;
  const box = doc.createElement('div');
  box.id = 'sunum-print';
  box.innerHTML = html;
  doc.head.appendChild(style);
  doc.body.appendChild(box);
  const cleanup = () => {
    box.remove();
    style.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  // Fotoğraflar yüklenmeden yazdırılırsa boş çıkar; kısa bir bekleme yeterli.
  setTimeout(() => window.print(), 300);
}

export default function Presentation() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, plan, logoUrl } = useStore();
  const [msg, setMsg] = useState('');
  const [pdf, setPdf] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const l = state.listings.find((x) => x.id === id);
  const web = Platform.OS === 'web';
  const ok = !!l && plan === 'premium';

  useEffect(() => {
    if (!web || !ok || !l) return;
    let live = true;
    setPdf(null);
    setFailed(false);
    presentationPdf(presentationData(l, state.office, logoUrl))
      .then((f) => live && setPdf(f))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [web, ok, l, state.office, logoUrl]);

  if (!l) return <Screen title={tx('İlan bulunamadı')} back><Empty text={tx('Bu ilan silinmiş olabilir.')} /></Screen>;
  if (!ok) return <Screen title={tx('Logolu sunum')} back><Empty text={SHOW_PAID ? tx('Logolu sunum Premium\'da.') : tx('Logolu sunum bu ofiste açık değil.')} /></Screen>;

  const shareFile = async (f: File) => {
    try {
      await navigator.share({ files: [f], title: presentationData(l, state.office, logoUrl).title });
      return true;
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setMsg(tx('Paylaş menüsü açılamadı. "PDF olarak kaydet" ile dosyayı indirip WhatsApp\'tan ekleyebilirsiniz.'));
      return false;
    }
  };
  const save = async () => {
    setMsg('');
    if (!pdf) return setMsg(tx('PDF hazırlanıyor, birkaç saniye sonra tekrar deneyin.'));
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
    if (!pdf) return setMsg(tx('PDF hazırlanıyor, birkaç saniye sonra tekrar deneyin.'));
    if (canShareFile(pdf)) {
      if (await shareFile(pdf)) router.replace('/');
      return;
    }
    downloadFile(pdf);
    setMsg(tx('Bu tarayıcı dosyayı doğrudan gönderemiyor. PDF indirildi; WhatsApp\'ta ataç simgesiyle ekleyip gönderebilirsiniz.'));
  };
  const print = () => {
    setMsg('');
    try {
      const p = presentationParts(l, state.office, logoUrl);
      printScoped(p.css, p.html);
    } catch {
      setMsg(tx('Yazdırma açılamadı. Tarayıcının Paylaş menüsünden "Yazdır"ı seçip PDF olarak kaydedebilirsiniz.'));
    }
  };

  const status = failed ? 'PDF hazırlanamadı. "Yazdır" ile PDF olarak kaydedebilirsiniz.' : !pdf ? 'PDF hazırlanıyor…' : '';
  const footer = (
    <View style={{ gap: 8 }}>
      {msg || (web && status) ? <Text style={ui.meta}>{msg || status}</Text> : null}
      {web ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {failed ? (
            <Button label={tx('Yazdır')} kind="primary" icon="share" style={{ flex: 1 }} onPress={print} />
          ) : (
            <>
              <Button label={tx('PDF olarak kaydet')} style={{ flex: 1 }} onPress={save} />
              <Button label={tx('PDF olarak gönder')} kind="primary" icon="share" style={{ flex: 1 }} onPress={send} />
            </>
          )}
        </View>
      ) : (
        <Button label={tx('Metni paylaş')} kind="primary" icon="share" onPress={() => shareText(listingShareText(l, state.office))} />
      )}
      <Button label={tx('Kapat')} icon="close" onPress={() => close(l.id)} />
    </View>
  );
  return (
    <Screen title={tx('Logolu sunum')} back scroll={false} footer={footer}>
      {web ? (
        <iframe
          title={tx('Logolu sunum')}
          srcDoc={presentationHtml(l, state.office, logoUrl)}
          style={{ flex: 1, width: '100%', minHeight: 420, border: 0, borderRadius: 8, background: '#fff' }}
        />
      ) : (
        <Empty text={tx('Telefon uygulamasında PDF sunum bir sonraki sürümde gelecek. Şimdilik ilan metnini paylaşabilirsiniz.')} />
      )}
    </Screen>
  );
}
