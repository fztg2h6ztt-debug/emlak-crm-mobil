// Sözleşmeler sekmesi: sık kullanılan emlak belgeleri ve sözleşme şablonları.
// Şablon seçilir, ilan ve müşteri kayıtlarından doldurulur, logolu PDF olarak kaydedilir ya da gönderilir.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '../Icon';
import { Button, Card, Field, Section, st as ui } from '../ui';
import { EMPTY_SETTINGS, TEMPLATES, type DocSettings } from '../../lib/contracts';
import { SHOW_PAID } from '../../lib/storeRules';
import { usePref } from '../../state/prefs';
import { useStore } from '../../state/Store';
import { colors } from '../../theme';

export function ContractsPanel() {
  const { listingId } = useLocalSearchParams<{ listingId?: string }>();
  const { state, plan, logoUrl } = useStore();
  const [settings, setSettings] = usePref<DocSettings>('doc-settings', EMPTY_SETTINGS);
  const [edit, setEdit] = useState(false);
  const listing = listingId ? state.listings.find((l) => l.id === listingId) : undefined;
  const missing = !settings.yetkiNo.trim() || !settings.address.trim();

  return (
    <>
        {listing ? <Text style={[ui.bold, { marginBottom: 6 }]}>{listing.title} için doldurulacak</Text> : null}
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
          {plan === 'premium' && logoUrl ? 'Belgelerin üstüne ofis logonuz basılır.' : plan === 'premium' ? (SHOW_PAID ? 'Ayarlar > Premium bölümünden logo eklerseniz belgelerin üstüne basılır.' : 'Ayarlar > Ofis logosu bölümünden logo eklerseniz belgelerin üstüne basılır.') : SHOW_PAID ? 'Belgelerin üstünde ofis adınız yazar; logo Premium\'da basılır.' : 'Belgelerin üstünde ofis adınız yazar.'}
        </Text>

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
    </>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
