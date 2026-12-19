// Ayarlar > Uygulama izinleri: uygulamanın hangi izni neden kullandığı ve telefonun ayarlarına kısa yol.
// Fotoğraflar telefonun kendi seçicisiyle eklenir: iPhone'da bu seçici izin istemez, uygulama yalnızca kullanıcının
// seçtiği fotoğrafları alır, galerinin geri kalanını göremez. Bu yüzden fotoğraf eklerken izin sorusu çıkmaz.
import { Linking, Platform, Text, View } from 'react-native';

import { Button, Card, Section, st as ui } from './ui';
import { tx } from '../lib/i18n';

const ROWS: [string, string][] = [
  ['Fotoğraflar', 'İlana fotoğraf eklerken telefonun kendi fotoğraf seçicisi açılır. Uygulama yalnızca sizin seçtiğiniz fotoğrafları alır, galerinizin geri kalanını göremez; bu yüzden iPhone ayrıca izin sormaz. Tüm galeriye erişim istenmez.'],
  ['Mikrofon ve konuşma tanıma', 'Yalnızca Sesli asistanda, mikrofona dokunduğunuzda kullanılır. İzin ilk kullanımda sorulur; vermezseniz uygulamanın geri kalanı çalışır.'],
  ['Kamera, konum, rehber', 'Kullanılmaz ve istenmez.'],
];

export function AppPermissions() {
  if (Platform.OS === 'web') return null;
  return (
    <Section title={tx('Uygulama izinleri')}>
      <Card>
        {ROWS.map(([k, v]) => (
          <View key={k} style={{ marginBottom: 10 }}>
            <Text style={ui.bold}>{tx(k)}</Text>
            <Text style={ui.meta}>{tx(v)}</Text>
          </View>
        ))}
        <Button small icon="gear" label={tx('Telefon ayarlarında izinleri aç')} style={{ alignSelf: 'flex-start' }} onPress={() => void Linking.openSettings()} />
      </Card>
    </Section>
  );
}
