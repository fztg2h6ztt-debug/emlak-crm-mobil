import { Linking, Text, View } from 'react-native';

import { SB_ACCOUNT } from '../lib/share';
import { Button, Card, st as ui } from './ui';
import { tx } from '../lib/i18n';

/** sahibinden hesabına geçiş: giriş, ilan verme ve emlak ofisi sayfaları sahibinden'in kendi sitesinde açılır. */
export function SahibindenAccount() {
  const open = (u: string) => () => Linking.openURL(u);
  return (
    <Card>
      <Text style={[ui.meta, { marginBottom: 10 }]}>{tx('Sayfalar sahibinden\'in kendi sitesinde ya da uygulamasında açılır. Şifreniz bu uygulamaya girilmez.')}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button small label={tx('Giriş yap')} icon="link" style={{ flex: 1 }} onPress={open(SB_ACCOUNT.login)} />
        <Button small label={tx('İlan ver')} icon="plus" style={{ flex: 1 }} onPress={open(SB_ACCOUNT.newListing)} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        <Button small label={tx('Emlak ofisim')} icon="link" style={{ flex: 1 }} onPress={open(SB_ACCOUNT.office)} />
      </View>
      <Text style={[ui.meta, { marginTop: 10, fontSize: 12 }]}>{tx('İlanlarınız sahibinden\'de Bana Özel, İlan Yönetimi, Yayında Olanlar bölümünde.')}</Text>
    </Card>
  );
}
