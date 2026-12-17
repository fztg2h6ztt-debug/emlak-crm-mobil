// /paylas: karşıdaki kişiye gösterilip uygulamayı yükletecek kare kod.
// Emlak CRM'de mağaza sayfasını (iPhone'da App Store, Android'de Google Play), markalı sürümlerde (Mostar) kendi web sürümünü açar (config.ts installUrl).
// Alt sekme çubuğuna eklenmez; Panel'in üstündeki "Uygulamayı paylaş" sekmesinden açılır.
import { useState } from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { BRAND } from '../brand';
import { QrCode } from '../components/QrCode';
import { shareText, whatsapp } from '../components/contact';
import { Button, Card, Screen, st as ui } from '../components/ui';
import { APP_STORE_URL, PLAY_STORE_URL, installUrl } from '../config';
import { colors, fonts } from '../theme';
import { tx } from '../lib/i18n';

export default function Paylas() {
  const { width } = useWindowDimensions();
  const url = installUrl();
  const storeName = url === APP_STORE_URL.trim() ? 'App Store' : url === PLAY_STORE_URL.trim() ? 'Google Play' : '';
  const store = !!url && !!storeName;
  const size = Math.min(width - 88, 320);
  const [copied, setCopied] = useState(false);
  const message = store
    ? `${BRAND.appName} uygulamasını ${storeName} üzerinden indirebilirsin: ${url}`
    : `${BRAND.appName} uygulamasını buradan açabilirsin: ${url}\niPhone'da Safari'de açıp Paylaş > Ana Ekrana Ekle ile uygulama gibi kullanabilirsin.`;
  return (
    <Screen title={tx('Uygulamayı paylaş')} back>
      <Text style={[ui.body16, { marginBottom: 14 }]}>
        {tx('Karşınızdaki kişi telefonunun kamerasını bu kare koda tutsun; açılan bağlantıdan')} {store ? tx('uygulamayı indirir') : tx('{0}\'i açar', { 0: BRAND.appName })}.
      </Text>
      <Card style={s.card}>
        <View style={s.qr}>
          <QrCode value={url} size={size} label={tx('{0} yükleme kare kodu', { 0: BRAND.appName })} />
        </View>
        <Text style={s.url} selectable numberOfLines={2}>{url.replace(/^https:\/\//, '')}</Text>
      </Card>

      {store ? null : (
        <Card style={{ marginTop: 14 }}>
          <Text style={[ui.bold, { fontSize: 16, marginBottom: 6 }]}>{tx('Telefona uygulama gibi eklemek için')}</Text>
          <Text style={ui.body16}>{tx('iPhone: Safari\'de açılan sayfada Paylaş düğmesi, sonra "Ana Ekrana Ekle".')}</Text>
          <Text style={[ui.body16, { marginTop: 6 }]}>{tx('Android: Chrome menüsünden "Ana ekrana ekle" ya da "Uygulamayı yükle".')}</Text>
          <Text style={[ui.meta, { marginTop: 8 }]}>{tx('Uygulama mağazaya çıkınca bu kare kod mağaza sayfasını açacak.')}</Text>
        </Card>
      )}

      <View style={s.row}>
        <Button label={tx('WhatsApp\'ta gönder')} icon="chat" style={{ flex: 1 }} onPress={() => whatsapp('', message)} />
        <Button label={copied ? tx('Kopyalandı') : tx('Paylaş')} icon="share" style={{ flex: 1 }} onPress={() => share(message, setCopied)} />
      </View>
    </Screen>
  );
}

/** Telefonda paylaş menüsü; bilgisayarda paylaş menüsü yoksa metni panoya kopyalar. */
async function share(text: string, setCopied: (v: boolean) => void) {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && !navigator.share && navigator.clipboard) {
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    return;
  }
  shareText(text);
}

const s = StyleSheet.create({
  card: { alignItems: 'center', paddingVertical: 22 },
  qr: { padding: 6, backgroundColor: '#FFFFFF', borderRadius: 12 },
  url: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted, marginTop: 12, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 8, marginTop: 16 },
});
