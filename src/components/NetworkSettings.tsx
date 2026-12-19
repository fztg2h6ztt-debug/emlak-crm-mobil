// Ayarlar'daki "Ofisler arası paylaşım" bölümü. Onayı yalnızca ofis sahibi verir ya da geri alır.
// Onay verilince ofis "Onay veren işletmeler" listesinde adı ve seçtiği iletişim numarasıyla görünür.
// Geri alınınca ofisin ağdaki bütün ilanları ağdan çıkar.
import { SHOW_PAID } from '../lib/storeRules';
import { useEffect, useState } from 'react';
import { Switch, Text, View } from 'react-native';

import { canUse } from '../lib/plan';
import { loadNetworkSettings, noteOptin, setNetwork } from '../state/network';
import { useStore } from '../state/Store';
import { colors } from '../theme';
import { PremiumLock } from './Premium';
import { Button, Card, Field, Section, confirmDelete, st as ui } from './ui';
import { tx } from '../lib/i18n';
import { telInput } from '../lib/format';
import { ShareAllNetwork, markShareAsked } from './ShareAllNetwork';

export function NetworkSettingsCard() {
  const { me, plan, state, dispatch } = useStore();
  const [optin, setOptin] = useState<boolean | null>(null);
  const [tel, setTel] = useState('');
  const [savedTel, setSavedTel] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const owner = me?.role === 'owner';
  const officeId = me?.officeId;

  useEffect(() => {
    if (!officeId) return;
    let live = true;
    loadNetworkSettings(officeId)
      .then((s) => {
        if (!live) return;
        setOptin(!!s?.optin);
        setTel(s?.tel ?? '');
        setSavedTel(s?.tel ?? '');
      })
      .catch(() => live && setOptin(false));
    return () => {
      live = false;
    };
  }, [officeId]);

  if (!me) return null;
  // iPhone'da fiyat/satın alma gösterilmez; Premium olmayan ofiste boş başlık kalmasın diye bölüm gizlenir.
  if (!canUse('network', plan) && !SHOW_PAID) return null;
  if (!canUse('network', plan))
    return (
      <Section title={tx('Ofisler arası paylaşım')}>
        <PremiumLock compact title={tx('Ofisler arası portföy ağı')} text={tx('Onay veren ofislerle seçtiğiniz ilanları paylaşın, ortak satış yapın.')} />
      </Section>
    );

  const apply = async (on: boolean, phone = tel) => {
    setBusy(true);
    setMsg('');
    try {
      const fresh = on && !optin;
      await setNetwork(on, phone);
      noteOptin(me!.officeId, on);
      setOptin(on);
      setSavedTel(phone.trim());
      if (!on) for (const l of state.listings) if (l.network) dispatch({ type: 'setNetwork', listingId: l.id, on: false });
      // Onay = paylaşım: yeni onayla ofisin aktif ilanları hemen ağa düşer; istenmeyen ilan, ilan sayfasından çıkarılır.
      let shared = 0;
      if (fresh) for (const l of state.listings) if (!l.network && (l.status === 'Aktif' || l.status === 'Opsiyonlu')) { dispatch({ type: 'setNetwork', listingId: l.id, on: true }); shared++; }
      if (fresh) markShareAsked(me!.officeId);
      setMsg(on ? (shared ? tx('Onay verildi; {0} aktif ilanınız ofis ağında paylaşıldı. İstemediğiniz ilanı ilan sayfasından ağdan çıkarabilirsiniz.', { 0: shared }) : tx('Onay verildi. Bundan sonra eklediğiniz aktif ilanlar ofis ağında paylaşılır.')) : tx('Paylaşım kapatıldı; ilanlarınız ağdan çıkarıldı.'));
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const toggle = (on: boolean) => {
    if (on) return void apply(true);
    confirmDelete(tx('Ofisler arası paylaşım kapanacak ve ağda paylaştığınız bütün ilanlar ağdan çıkarılacak.'), () => void apply(false), 'Kapat');
  };

  return (
    <Section title={tx('Ofisler arası paylaşım')}>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={[ui.bold, { fontSize: 15 }]}>{tx('Ofisler arası portföy paylaşımını kabul ediyorum')}</Text>
            <Text style={ui.meta}>
              {tx('Onay verince aktif ilanlarınız ve sonradan eklediğiniz aktif ilanlar onay veren ofislerle paylaşılır; siz de onların ilanlarını görür, ortak satış talebi gönderirsiniz. İstemediğiniz ilanı ilan sayfasından ağdan çıkarabilirsiniz. Yalnızca ilan bilgisi (başlık, fiyat, oda, m², il, ilçe, mahalle, fotoğraflar) ve ofisinizin iletişim numarası paylaşılır; mal sahibi, tam adres, açıklama, teklifler ve müşteri bilgisi hiçbir ofise görünmez. Uygunsuz, yanıltıcı ya da yasa dışı ilan paylaşmamayı kabul edersiniz; şikayet edilen içerik kaldırılır ve kuralı çiğneyen ofis ağdan çıkarılır.')}
            </Text>
          </View>
          <Switch value={!!optin} disabled={!owner || busy || optin === null} onValueChange={toggle} trackColor={{ true: colors.brick, false: colors.line }} accessibilityLabel={tx('Ofisler arası paylaşım')} />
        </View>
        {owner ? (
          <>
            <View style={[ui.sep, { marginVertical: 12 }]} />
            <Field
              label={tx('Diğer ofislerin size ulaşacağı numara')}
              value={tel}
              onChangeText={(v) => setTel(telInput(v))}
              keyboardType="phone-pad"
              maxLength={40}
              placeholder={state.office.tel ? tx('Boş bırakılırsa ofis telefonu: {0}', { 0: state.office.tel }) : tx('Örn. 0532 000 00 00')}
            />
            {optin && tel.trim() !== savedTel ? <Button small label={tx('Numarayı kaydet')} disabled={busy} onPress={() => void apply(true)} /> : null}
          </>
        ) : (
          <Text style={[ui.meta, { marginTop: 8 }]}>{tx('Bu ayarı ofis sahibi değiştirir.')}</Text>
        )}
        {msg ? <Text style={[ui.meta, { marginTop: 8, color: colors.ink }]}>{msg}</Text> : null}
      </Card>
      {optin ? <ShareAllNetwork /> : null}
    </Section>
  );
}
