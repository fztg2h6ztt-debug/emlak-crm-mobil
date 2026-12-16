// Yunanca seçiliyken Tapu sekmesi: Yunanistan Kadastrosu (Ελληνικό Κτηματολόγιο) resmi sayfalarına kısa yol.
// Sayfalar tarayıcıda açılır; uygulama sorgu göndermez, TAXISnet şifresi istemez.
import { useMemo, useState } from 'react';
import { Linking, Platform, Share, StyleSheet, Text, View } from 'react-native';

import { Button, Card, SearchSelect, Section, st as ui } from '../ui';
import { GR_SOURCES } from '../../lib/greece';
import { tx } from '../../lib/i18n';
import { useStore } from '../../state/Store';
import { colors } from '../../theme';

async function copy(text: string): Promise<boolean> {
  try {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    await Share.share({ message: text });
    return false;
  } catch {
    return false;
  }
}

const LINKS = [
  { url: GR_SOURCES.cadastre, title: 'Κτηματολόγιο: mülkümün kaydı', text: 'Mal sahibi TAXISnet şifresiyle girip kendi kayıtlarını görür.' },
  { url: GR_SOURCES.cadastreSheet, title: 'Kadastro kayıt örneği (απόσπασμα)', text: 'KAEK ile mülkün kadastro sayfası istenir; alım satımda noter ister.' },
  { url: GR_SOURCES.orthophotos, title: 'Hava fotoğrafları ve harita', text: 'Parselin sınırları ve konumu haritada görülür; KAEK ile aranır.' },
] as const;

export function GreekTapuPanel() {
  const { state } = useStore();
  const withKaek = useMemo(() => state.listings.filter((l) => l.ada), [state.listings]);
  const [pick, setPick] = useState('');
  const [copied, setCopied] = useState(false);
  const l = withKaek.find((x) => (x.title || x.id) === pick);
  return (
    <>
      <Section title={tx('KAEK (Kadastro kodu)')}>
        <Card>
          <Text style={[ui.meta, { marginBottom: 8 }]}>{tx('Yunanistan\'da her mülkün 12 haneli kadastro kodu (KAEK) vardır. İlan formundaki KAEK alanına yazın; burada kopyalayıp resmi sayfada aratın.')}</Text>
          {withKaek.length ? (
            <SearchSelect label={tx('İlandan al')} options={withKaek.map((x) => x.title || x.id)} value={pick} onChange={setPick} allowEmpty placeholder={tx('İlan seçin')} />
          ) : (
            <Text style={ui.meta}>{tx('KAEK yazılmış ilan yok.')}</Text>
          )}
          {l?.ada ? (
            <View style={s.result}>
              <Text style={[ui.bold, { flex: 1 }]} selectable>KAEK {l.ada}</Text>
              <Button small label={copied ? tx('Kopyalandı') : tx('Kopyala')} onPress={async () => { if (await copy(l.ada!)) { setCopied(true); setTimeout(() => setCopied(false), 2000); } }} />
            </View>
          ) : null}
        </Card>
      </Section>
      <Section title={tx('Resmi sayfalar')}>
        {LINKS.map((x) => (
          <Card key={x.url} style={{ marginBottom: 10 }}>
            <Text style={ui.bold}>{tx(x.title)}</Text>
            <Text style={[ui.meta, { marginVertical: 6 }]}>{tx(x.text)}</Text>
            <Button small label={tx('Aç')} icon="link" onPress={() => Linking.openURL(x.url)} />
          </Card>
        ))}
        <Text style={[ui.meta, { fontSize: 12 }]}>{tx('Kaynak: gov.gr, Ελληνικό Κτηματολόγιο. Kontrol: 16.12.2026.')}</Text>
      </Section>
    </>
  );
}

const s = StyleSheet.create({
  result: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, padding: 10, borderRadius: 10, backgroundColor: colors.lineSoft },
});
