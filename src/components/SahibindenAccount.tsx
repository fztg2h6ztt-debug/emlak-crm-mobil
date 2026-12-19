import * as WebBrowser from 'expo-web-browser';
import { Linking, Platform, Text, View } from 'react-native';

import { SB_ACCOUNT, SB_PRO_APP } from '../lib/share';
import { Button, Card, st as ui } from './ui';
import { tx } from '../lib/i18n';

/**
 * sahibinden sayfalarını uygulamanın içindeki tarayıcıda açar. Telefonda iki sahibinden uygulaması (sahibinden ve
 * sahibinden Pro) varsa düz bağlantı sistemin seçtiği uygulamada (çoğunlukla bireysel olanda) açılıyordu; uygulama
 * içi tarayıcıda bu olmaz. Açılamazsa telefonun tarayıcısına düşer.
 */
export async function openSahibinden(url: string) {
  if (Platform.OS === 'web') {
    Linking.openURL(url);
    return;
  }
  try {
    await WebBrowser.openBrowserAsync(url, { dismissButtonStyle: 'close', readerMode: false });
  } catch {
    Linking.openURL(url);
  }
}

/** sahibinden Pro uygulaması: App Store'daki sayfası açılır, uygulama yüklüyse orada "Aç" düğmesi çıkar. */
async function openPro() {
  try {
    await Linking.openURL(SB_PRO_APP.ios);
  } catch {
    Linking.openURL(SB_PRO_APP.web);
  }
}

/** sahibinden hesabına geçiş: giriş, ilan verme ve emlak ofisi sayfaları sahibinden'in kendi sitesinde açılır. */
export function SahibindenAccount() {
  const open = (u: string) => () => void openSahibinden(u);
  return (
    <Card>
      <Text style={[ui.meta, { marginBottom: 10 }]}>
        {Platform.OS === 'web'
          ? tx('Sayfalar sahibinden\'in kendi sitesinde açılır. Şifreniz bu uygulamaya girilmez.')
          : tx('Sayfalar sahibinden\'in kendi sitesinde, uygulamanın içindeki tarayıcıda açılır; böylece telefondaki başka bir sahibinden uygulamasına gitmez. Şifreniz bu uygulamaya girilmez.')}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button small label={tx('Giriş yap')} icon="link" style={{ flex: 1 }} onPress={open(SB_ACCOUNT.login)} />
        <Button small label={tx('İlan ver')} icon="plus" style={{ flex: 1 }} onPress={open(SB_ACCOUNT.newListing)} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        <Button small label={tx('Emlak ofisim')} icon="link" style={{ flex: 1 }} onPress={open(SB_ACCOUNT.office)} />
        {Platform.OS === 'ios' ? <Button small label={tx('sahibinden Pro\'yu aç')} icon="link" style={{ flex: 1 }} onPress={() => void openPro()} /> : null}
      </View>
      {Platform.OS === 'ios' ? (
        <Text style={[ui.meta, { marginTop: 10, fontSize: 12 }]}>{tx('sahibinden Pro\'yu aç: App Store\'daki sahibinden Pro sayfası açılır; uygulama yüklüyse "Aç"a basın. sahibinden Pro dışarıdan doğrudan açılmaya izin veren bir bağlantı yayımlamıyor.')}</Text>
      ) : null}
      <Text style={[ui.meta, { marginTop: 6, fontSize: 12 }]}>{tx('İlanlarınız sahibinden\'de Bana Özel, İlan Yönetimi, Yayında Olanlar bölümünde.')}</Text>
    </Card>
  );
}
