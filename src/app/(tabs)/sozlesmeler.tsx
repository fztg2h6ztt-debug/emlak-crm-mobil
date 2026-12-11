// Sözleşmeler sekmesi: sık kullanılan emlak belgeleri ve sözleşme şablonları.
// Şablon seçilir, ilan ve müşteri kayıtlarından doldurulur, logolu PDF olarak kaydedilir ya da gönderilir.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../../components/Icon';
import { Button, Card, Field, Section, st as ui } from '../../components/ui';
import { EMPTY_SETTINGS, TEMPLATES, type DocSettings } from '../../lib/contracts';
import { usePref } from '../../state/prefs';
import { useStore } from '../../state/Store';
import { colors } from '../../theme';

export default function Contracts() {
  const insets = useSafeAreaInsets();
  const { listingId } = useLocalSearchParams<{ listingId?: string }>();
  const { state, plan, logoUrl } = useStore();
  const [settings, setSettings] = usePref<DocSettings>('doc-settings', EMPTY_SETTINGS);
  const [edit, setEdit] = useState(false);
  const listing = listingId ? state.listings.find((l) => l.id === listingId) : undefined;
  const missing = !settings.yetkiNo.trim() || !settings.address.trim();

  return (
    <ScrollView style={ui.screen} contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <View style={[ui.head, { paddingTop: insets.top + 10 }]}>
        <View style={{ flex: 1 }}>
          <Text style={ui.title}>Sözleşmeler</Text>
          <Text style={ui.subtitle}>{listing ? `${listing.title} için` : 'Sık kullanılan emlak belgeleri'}</Text>
        </View>
      </View>
      <View style={ui.body}>
        <Text style={[ui.meta, { marginBottom: 14 }]}>
          Şablonlar Taşınmaz Ticareti Hakkında Yönetmelik ve Türk Borçlar Kanunu'na göre hazırlandı; hukuki danışmanlık değildir. İmzalatmadan önce metni kontrol edin, gerekirse bir avukata danışın.
        </Text>
        {TEMPLATES.map((t) => (
          <Card key={t.kind} style={{ marginBottom: 10 }} onPress={() => router.push({ pathname: '/belge', params: { kind: t.kind, ...(listingId ? { listingId } : {}) } })}>
            <View style={s.row}>
              <Icon name="doc" size={22} color={colors.brick} />
              <View style={{ flex: 1 }}>
                <Text style={[ui.bold, { fontSize: 16 }]}>{t.title}</Text>
                <Text style={ui.meta}>{t.desc}</Text>
              </View>
              <Icon name="chevron" size={18} color={colors.muted} />
            </View>
          </Card>
        ))}
        <Text style={[ui.meta, { marginTop: 4 }]}>
          {plan === 'premium' && logoUrl ? 'Belgelerin üstüne ofis logonuz basılır.' : plan === 'premium' ? 'Ayarlar > Premium bölümünden logo eklerseniz belgelerin üstüne basılır.' : 'Belgelerin üstünde ofis adınız yazar; logo Premium\'da basılır.'}
        </Text>

        <Section title="Hesaplama araçları">
          <View style={s.two}>
            <Button label="Konut kredisi" icon="calc" onPress={() => router.push({ pathname: '/hesapla', params: { tab: 'kredi' } })} style={{ flex: 1 }} />
            <Button label="Tapu harcı" icon="calc" onPress={() => router.push({ pathname: '/hesapla', params: { tab: 'tapu' } })} style={{ flex: 1 }} />
          </View>
        </Section>

        <Section title="Belge bilgileri" right={edit ? undefined : <Button small label="Düzenle" icon="edit" onPress={() => setEdit(true)} />}>
          {edit ? (
            <Card>
              <Field label="Taşınmaz ticareti yetki belgesi no" value={settings.yetkiNo} onChangeText={(v) => setSettings((o) => ({ ...o, yetkiNo: v }))} maxLength={60} />
              <Field label="Ofis adresi" value={settings.address} onChangeText={(v) => setSettings((o) => ({ ...o, address: v }))} maxLength={200} multiline />
              <Field label="Sorumlu emlak danışmanı" value={settings.consultant} onChangeText={(v) => setSettings((o) => ({ ...o, consultant: v }))} placeholder={state.office.agent || 'Adı soyadı'} maxLength={80} />
              <Button label="Tamam" kind="primary" onPress={() => setEdit(false)} />
              <Text style={[ui.meta, { marginTop: 8 }]}>Bu bilgiler bu telefonda saklanır. Ofis adı ve telefonu Ayarlar'dan gelir.</Text>
            </Card>
          ) : (
            <Card>
              <Text style={ui.meta}>Yetki belgesi no</Text>
              <Text style={[ui.bold, { marginBottom: 6 }]}>{settings.yetkiNo || 'Girilmemiş'}</Text>
              <Text style={ui.meta}>Ofis adresi</Text>
              <Text style={[ui.bold, { marginBottom: 6 }]}>{settings.address || 'Girilmemiş'}</Text>
              <Text style={ui.meta}>Sorumlu emlak danışmanı</Text>
              <Text style={ui.bold}>{settings.consultant || state.office.agent || 'Girilmemiş'}</Text>
              {missing ? <Text style={[ui.meta, { marginTop: 8, color: colors.brick }]}>Yönetmelik yetki belgesi numarasının ve iletişim bilgilerinin sözleşmede yer almasını istiyor.</Text> : null}
            </Card>
          )}
        </Section>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  two: { flexDirection: 'row', gap: 10 },
});
