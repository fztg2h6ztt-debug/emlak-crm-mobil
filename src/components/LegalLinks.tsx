// Ayarlar'ın sonundaki yasal bölüm: aydınlatma metni, gizlilik, kullanım koşulları, şikayet ve telif bildirimi,
// hizmeti sunan (veri sorumlusu ve 5651 yer sağlayıcı) bilgisi. Bilgi legal.json'dan gelir.
import { Linking, Text, View } from 'react-native';

import { APP_TERMS_URL, KVKK_URL, PRIVACY_URL } from '../config';
import { tx } from '../lib/i18n';
import { contactEmail, sellerLine } from '../lib/legal';
import { Button, Card, Section, st as ui } from './ui';

/** Şikayet ve telif bildirimi e-postası: konu ve doldurulacak alanlar hazır. */
export function noticeMailto(to: string): string {
  const subject = 'Emlak CRM: şikayet / telif bildirimi';
  const body = ['Adınız ve iletişim bilginiz:', '', 'İçeriğin yeri (ilan başlığı, ofis adı ya da bağlantı):', '', 'Hangi hakkınızın ihlal edildiği ve bunu gösteren bilgi:', ''].join('\n');
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function LegalLinks() {
  const to = contactEmail();
  return (
    <Section title={tx('Yasal bilgiler')}>
      <Card style={{ gap: 10 }}>
        <Button small label={tx('KVKK Aydınlatma Metni')} onPress={() => Linking.openURL(KVKK_URL)} />
        <Button small label={tx('Gizlilik politikası')} onPress={() => Linking.openURL(PRIVACY_URL)} />
        <Button small label={tx('Kullanım Koşulları')} onPress={() => Linking.openURL(APP_TERMS_URL)} />
        {to ? <Button small label={tx('Şikayet ve telif bildirimi')} onPress={() => Linking.openURL(noticeMailto(to)).catch(() => {})} /> : null}
        <View>
          <Text style={ui.meta}>{tx('Hizmeti sunan, veri sorumlusu ve yer sağlayıcı')}</Text>
          <Text style={[ui.body16, { marginTop: 2 }]} selectable>{sellerLine()}</Text>
        </View>
      </Card>
    </Section>
  );
}
