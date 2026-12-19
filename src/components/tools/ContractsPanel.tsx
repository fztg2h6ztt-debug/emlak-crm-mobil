// Sözleşmeler sekmesi: sık kullanılan emlak belgeleri ve sözleşme şablonları.
// Şablon seçilir, ilan ve müşteri kayıtlarından doldurulur, logolu PDF olarak kaydedilir ya da gönderilir.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '../Icon';
import { Button, Card, Field, Section, st as ui } from '../ui';
import { EMPTY_SETTINGS, GR_TEMPLATES, TEMPLATES, type DocSettings } from '../../lib/contracts';
import { useMarket } from '../../lib/market';
import { SHOW_PAID } from '../../lib/storeRules';
import { usePref } from '../../state/prefs';
import { useCustomTemplates } from '../../state/customContracts';
import { CUSTOM_PREFIX, placeholders } from '../../lib/customContracts';
import { useStore } from '../../state/Store';
import { colors } from '../../theme';
import { tx } from '../../lib/i18n';

export function ContractsPanel() {
  const { listingId } = useLocalSearchParams<{ listingId?: string }>();
  const { state, plan, logoUrl } = useStore();
  const [settings, setSettings] = usePref<DocSettings>('doc-settings', EMPTY_SETTINGS);
  const [edit, setEdit] = useState(false);
  const listing = listingId ? state.listings.find((l) => l.id === listingId) : undefined;
  const missing = !settings.yetkiNo.trim() || !settings.address.trim();
  const gr = useMarket() === 'GR';
  const list = gr ? GR_TEMPLATES : TEMPLATES;
  const own = useCustomTemplates();

  return (
    <>
        {listing ? <Text style={[ui.bold, { marginBottom: 6 }]}>{listing.title} {tx('için doldurulacak')}</Text> : null}
        <Text style={[ui.meta, { marginBottom: 14 }]}>
          {gr
            ? tx('Yunanistan için yer gösterme belgesi Yunanca ve İngilizce hazırlanır. Türkiye\'ye özgü sözleşmeler (yetki, kira, kapora) Yunanca seçiliyken gösterilmez. Şablon örnektir, hukuki danışmanlık değildir; komisyon oranını ve süreyi ofisinizin yazılı sözleşmesine göre düzeltin.')
            : tx('Şablonlar Taşınmaz Ticareti Hakkında Yönetmelik ve Türk Borçlar Kanunu\'na göre hazırlandı; hukuki danışmanlık değildir. İmzalatmadan önce metni kontrol edin, gerekirse bir avukata danışın.')}
        </Text>
        {list.map((t) => (
          <Card key={t.kind} style={{ marginBottom: 10 }} onPress={() => router.push({ pathname: '/belge', params: { kind: t.kind, ...(listingId ? { listingId } : {}) } })}>
            <View style={s.row}>
              <Icon name="doc" size={22} color={colors.brick} />
              <View style={{ flex: 1 }}>
                <Text style={[ui.bold, { fontSize: 16 }]}>{tx(t.title)}</Text>
                <Text style={ui.meta}>{tx(t.desc)}</Text>
              </View>
              <Icon name="chevron" size={18} color={colors.muted} />
            </View>
          </Card>
        ))}
        <Section
          title={tx('Ofisin kendi sözleşmeleri')}
          right={own.owner ? <Button small label={tx('Yeni şablon')} icon="plus" onPress={() => router.push('/sablon')} /> : undefined}
        >
          {own.list.length ? (
            own.list.map((t) => (
              <Card key={t.id} style={{ marginBottom: 10 }} onPress={() => router.push({ pathname: '/belge', params: { kind: CUSTOM_PREFIX + t.id, ...(listingId ? { listingId } : {}) } })}>
                <View style={s.row}>
                  <Icon name="doc" size={22} color={colors.ink} />
                  <View style={{ flex: 1 }}>
                    <Text style={[ui.bold, { fontSize: 16 }]}>{t.title}</Text>
                    <Text style={ui.meta}>{tx('{0} boşluk', { 0: placeholders(t.body).length })}</Text>
                  </View>
                  {own.owner ? <Button small label={tx('Düzenle')} icon="edit" onPress={() => router.push({ pathname: '/sablon', params: { id: t.id } })} /> : <Icon name="chevron" size={18} color={colors.muted} />}
                </View>
              </Card>
            ))
          ) : (
            <Text style={[ui.meta, { marginBottom: 10 }]}>
              {own.owner
                ? tx('Kendi sözleşme metninizi ekleyin; doldurulacak boşlukları {Alan adı} biçiminde siz belirlersiniz. Hazır bir şablondan da başlayabilirsiniz.')
                : tx('Ofis sahibi kendi sözleşme şablonlarını eklediğinde burada görünür.')}
            </Text>
          )}
          {own.error ? <Text style={[ui.meta, { color: colors.brick }]}>{tx(own.error)}</Text> : null}
        </Section>

        <Text style={[ui.meta, { marginTop: 4 }]}>
          {plan === 'premium' && logoUrl ? tx('Belgelerin üstüne ofis logonuz basılır.') : plan === 'premium' ? (SHOW_PAID ? tx('Ayarlar > Premium bölümünden logo eklerseniz belgelerin üstüne basılır.') : tx('Ayarlar > Ofis logosu bölümünden logo eklerseniz belgelerin üstüne basılır.')) : SHOW_PAID ? tx('Belgelerin üstünde ofis adınız yazar; logo Premium\'da basılır.') : tx('Belgelerin üstünde ofis adınız yazar.')}
        </Text>

        <Section title={tx('Belge bilgileri')} right={edit ? undefined : <Button small label={tx('Düzenle')} icon="edit" onPress={() => setEdit(true)} />}>
          {edit ? (
            <Card>
              <Field label={gr ? tx('ΓΕΜΗ / emlakçı sicil no') : tx('Taşınmaz ticareti yetki belgesi no')} value={settings.yetkiNo} onChangeText={(v) => setSettings((o) => ({ ...o, yetkiNo: v }))} maxLength={60} />
              <Field label={tx('Ofis adresi')} value={settings.address} onChangeText={(v) => setSettings((o) => ({ ...o, address: v }))} maxLength={200} multiline />
              <Field label={tx('Sorumlu emlak danışmanı')} value={settings.consultant} onChangeText={(v) => setSettings((o) => ({ ...o, consultant: v }))} placeholder={state.office.agent || tx('Adı soyadı')} maxLength={80} />
              <Button label={tx('Tamam')} kind="primary" onPress={() => setEdit(false)} />
              <Text style={[ui.meta, { marginTop: 8 }]}>{tx('Bu bilgiler bu telefonda saklanır. Ofis adı ve telefonu Ayarlar\'dan gelir.')}</Text>
            </Card>
          ) : (
            <Card>
              <Text style={ui.meta}>{gr ? tx('ΓΕΜΗ / emlakçı sicil no') : tx('Yetki belgesi no')}</Text>
              <Text style={[ui.bold, { marginBottom: 6 }]}>{settings.yetkiNo || tx('Girilmemiş')}</Text>
              <Text style={ui.meta}>{tx('Ofis adresi')}</Text>
              <Text style={[ui.bold, { marginBottom: 6 }]}>{settings.address || tx('Girilmemiş')}</Text>
              <Text style={ui.meta}>{tx('Sorumlu emlak danışmanı')}</Text>
              <Text style={ui.bold}>{settings.consultant || state.office.agent || tx('Girilmemiş')}</Text>
              {missing ? <Text style={[ui.meta, { marginTop: 8, color: colors.brick }]}>{tx('Yönetmelik yetki belgesi numarasının ve iletişim bilgilerinin sözleşmede yer almasını istiyor.')}</Text> : null}
            </Card>
          )}
        </Section>
    </>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
