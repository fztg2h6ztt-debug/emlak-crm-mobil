import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { Button, Card, Field, Screen, Section, st as ui } from '../components/ui';
import { exportCsv, pickTextFile } from '../lib/download';
import { tx } from '../lib/i18n';
import { importTemplateCsv, parseListings } from '../lib/ilanImport';
import { FREE_LIMITS, usage } from '../lib/plan';
import { useHomeIl } from '../lib/region';
import { useStore } from '../state/Store';
import { colors } from '../theme';

const counted = (s: string) => s === 'Aktif' || s === 'Opsiyonlu';

/** Excel'den toplu ilan yükleme: şablonu indir, satırları yapıştır ya da CSV seç, önizle, ekle. */
export default function ImportListings() {
  const { state, dispatch, plan } = useStore();
  const { il: homeIl } = useHomeIl();
  const [text, setText] = useState('');
  const [done, setDone] = useState<number | null>(null);
  const res = useMemo(() => (text.trim() ? parseListings(text, state.listings, homeIl) : null), [text, state.listings, homeIl]);

  const activeNew = res ? res.rows.filter((r) => counted(r.listing.status)).length : 0;
  const room = plan === 'premium' ? Infinity : Math.max(0, FREE_LIMITS.listings - usage(state.listings, state.clients).listings);
  const overLimit = activeNew > room;

  const add = () => {
    if (!res || !res.rows.length || overLimit) return;
    res.rows.forEach((r) => dispatch({ type: 'saveListing', listing: r.listing }));
    setDone(res.rows.length);
    setText('');
  };

  const pickFile = async () => {
    const t = await pickTextFile();
    if (t != null) { setDone(null); setText(t); }
  };

  return (
    <Screen title={tx('Excel\'den ilan yükle')} back>
      <Section title={tx('Nasıl yapılır')}>
        <Card style={{ gap: 10 }}>
          <Text style={ui.body16}>{tx('1. Şablonu indirip Excel\'de açın, her satıra bir ilan yazın. Sütun sırası önemli değil; portföy dışa aktarma dosyası da olur.')}</Text>
          <Text style={ui.body16}>{tx('2. Başlık satırı dahil tabloyu seçip kopyalayın ve aşağıya yapıştırın.')}</Text>
          <Text style={ui.meta}>{tx('Gerekenler: İşlem (Satılık ya da Kiralık), Fiyat ve İlçe. Şehir boşsa {0} sayılır.', { 0: homeIl })}</Text>
          <Button small icon="share" label={tx('Şablonu indir')} onPress={() => exportCsv('ilan-sablonu.csv', importTemplateCsv(homeIl))} />
        </Card>
      </Section>

      <Section title={tx('Tablo')}>
        <Card style={{ gap: 10 }}>
          <Field label={tx('Excel\'den kopyaladığınız satırlar')} value={text} onChangeText={(v) => { setDone(null); setText(v); }} multiline placeholder={'Başlık\tİşlem\tFiyat\tİlçe …'} style={{ minHeight: 120 }} />
          {Platform.OS === 'web' ? <Button small label={tx('CSV dosyası seç')} onPress={pickFile} /> : null}
          {done != null ? <Text style={[ui.bold, { color: colors.ok }]}>{tx('{0} ilan portföye eklendi.', { 0: done })}</Text> : null}
        </Card>
      </Section>

      {res ? (
        <Section title={tx('Önizleme')}>
          <Card style={{ gap: 8 }}>
            <Text style={ui.bold}>{tx('{0} ilan eklenecek.', { 0: res.rows.length })}</Text>
            {res.duplicates ? <Text style={ui.meta}>{tx('{0} ilan zaten portföyde, atlanacak.', { 0: res.duplicates })}</Text> : null}
            {res.unknownColumns.length ? <Text style={ui.meta}>{tx('Tanınmayan sütunlar alınmayacak: {0}', { 0: res.unknownColumns.join(', ') })}</Text> : null}
            {res.errors.length ? (
              <View style={{ gap: 4 }}>
                <Text style={[ui.bold, { color: colors.brick }]}>{tx('{0} satır eklenemeyecek:', { 0: res.errors.length })}</Text>
                {res.errors.slice(0, 8).map((e) => (
                  <Text key={e.line} style={ui.meta}>{tx('Satır {0}: {1}', { 0: e.line, 1: tx(e.reason) })}</Text>
                ))}
                {res.errors.length > 8 ? <Text style={ui.meta}>{tx('ve {0} satır daha', { 0: res.errors.length - 8 })}</Text> : null}
              </View>
            ) : null}
            {res.rows.slice(0, 5).map((r) => (
              <Text key={r.line} style={ui.meta} numberOfLines={1}>• {r.listing.title} · {r.listing.district} · {r.listing.price.toLocaleString()} {r.listing.currency}</Text>
            ))}
            {overLimit ? (
              <Text style={[ui.bold, { color: colors.brick }]}>{tx('Ücretsiz sürümde {0} aktif ilan daha ekleyebilirsiniz; tabloda {1} aktif ilan var. Premium\'a geçin ya da bazılarının durumunu Pasif yapın.', { 0: room, 1: activeNew })}</Text>
            ) : null}
            <Button kind="primary" label={tx('{0} ilanı ekle', { 0: res.rows.length })} onPress={add} disabled={!res.rows.length || overLimit} />
          </Card>
        </Section>
      ) : done != null ? (
        <Button small label={tx('Portföye git')} onPress={() => router.replace('/portfoy')} style={{ marginTop: 12 }} />
      ) : null}
    </Screen>
  );
}
