import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { Button, Chips, Field, Screen, SearchSelect, confirmDelete, st as ui } from '../components/ui';
import { CURRENCIES, CURRENCY_LABELS, CLIENT_HEAT, CLIENT_KINDS, LISTING_TYPES, ROOMS, type Client } from '../data/types';
import { budget, curSymbol, telInput, today, uid } from '../lib/format';
import { PremiumLock } from '../components/Premium';
import { FREE_LIMITS, canAdd, usage } from '../lib/plan';
import { SHOW_PAID } from '../lib/storeRules';
import { useStore } from '../state/Store';
import { colors } from '../theme';
import { tx } from '../lib/i18n';
import { districtOptions, useHomeIl } from '../lib/region';
import { homeCurrency } from '../lib/market';

const num = (s: string) => {
  const d = s.replace(/\D/g, '');
  return d ? Number(d) : undefined;
};

export default function ClientForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state, dispatch, plan } = useStore();
  const existing = id ? state.clients.find((c) => c.id === id) : undefined;
  const [f, setF] = useState<Client>(
    existing ?? { id: uid(), name: '', tel: '', kind: 'Alıcı', heat: 'Ilık', type: '', rooms: '', district: '', currency: homeCurrency(), note: '', created: today(), last: today() },
  );
  const [error, setError] = useState('');
  const set = <K extends keyof Client>(k: K, v: Client[K]) => setF((o) => ({ ...o, [k]: v }));
  const seeker = f.kind === 'Alıcı' || f.kind === 'Kiracı';
  const { il: homeIl } = useHomeIl(state.listings.map((l) => l.city));
  const districts = useMemo(
    () => districtOptions(homeIl, [...state.listings, ...state.clients.map((c) => ({ district: c.district }))], homeIl),
    [homeIl, state.listings, state.clients],
  );

  const full = !existing && !canAdd('client', plan, usage(state.listings, state.clients));
  const save = () => {
    if (!f.name.trim()) return setError(tx('Ad soyad gerekli.'));
    if (full) return setError(SHOW_PAID ? tx('Ücretsiz sürümde en çok {0} müşteri kaydedilebilir. Sınırsız kayıt için Premium\'a geçin.', { 0: FREE_LIMITS.clients }) : tx('En çok {0} müşteri kaydedilebilir.', { 0: FREE_LIMITS.clients }));
    if (f.budMin && f.budMax && f.budMin > f.budMax) return setError(tx('En az bütçe, en çok bütçeden büyük olamaz.'));
    dispatch({ type: 'saveClient', client: { ...f, name: f.name.trim() } });
    router.back();
  };
  const remove = () =>
    confirmDelete(tx('"{0}" silinecek.', { 0: f.name }), () => {
      dispatch({ type: 'deleteClient', id: f.id });
      router.dismissTo('/musteriler');
    });

  return (
    <Screen
      title={existing ? tx('Müşteriyi düzenle') : tx('Yeni müşteri')}
      back
      footer={
        <>
          {existing ? <Button label={tx('Sil')} icon="trash" kind="danger" onPress={remove} /> : null}
          <Button label={tx('Kaydet')} kind="primary" style={{ flex: 1 }} onPress={save} />
        </>
      }
    >
      {full ? (
        <View style={{ marginBottom: 14 }}>
          <PremiumLock title={tx('{0} müşteri sınırına ulaştınız', { 0: FREE_LIMITS.clients })} text={tx('Sınırsız müşteri kaydı için Premium\'a geçin.')} nativeText={tx('Yeni müşteri için eski kayıtlardan birini silebilirsiniz.')} />
        </View>
      ) : null}
      <Field label={tx('Ad soyad')} value={f.name} onChangeText={(v) => set('name', v)} autoCapitalize="words" />
      <Field label={tx('Telefon')} value={f.tel} onChangeText={(v) => set('tel', telInput(v))} keyboardType="phone-pad" placeholder={tx('05xx xxx xx xx')} />
      <Chips label={tx('Müşteri türü')} options={CLIENT_KINDS} value={f.kind} onChange={(v) => v && set('kind', v)} />
      <Chips label={tx('Durum')} options={CLIENT_HEAT} value={f.heat} onChange={(v) => v && set('heat', v)} />
      <Chips label={seeker ? tx('Aradığı tip') : tx('Emlak tipi')} options={LISTING_TYPES} value={f.type as never} onChange={(v) => set('type', v)} allowEmpty />
      <Chips label={tx('Oda')} options={ROOMS} value={f.rooms as never} onChange={(v) => set('rooms', v)} allowEmpty />
      <SearchSelect label={tx('İlçe')} options={districts} value={f.district} onChange={(v) => set('district', v)} allowEmpty allowCustom placeholder={tx('Fark etmez')} />
      {seeker && (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Field label={tx('Bütçe en az ({0})', { 0: curSymbol(f.currency) })} value={f.budMin ? String(f.budMin) : ''} onChangeText={(v) => set('budMin', num(v))} keyboardType="number-pad" /></View>
            <View style={{ flex: 1 }}><Field label={tx('Bütçe en çok ({0})', { 0: curSymbol(f.currency) })} value={f.budMax ? String(f.budMax) : ''} onChangeText={(v) => set('budMax', num(v))} keyboardType="number-pad" /></View>
          </View>
          {f.budMax ? <Text style={[ui.meta, { marginTop: -8, marginBottom: 14 }]}>{budget(f.budMin, f.budMax, f.currency)}</Text> : null}
          <Chips label={tx('Para birimi')} options={CURRENCIES} value={f.currency ?? 'TRY'} onChange={(v) => v && set('currency', v)} labels={CURRENCY_LABELS} />
        </>
      )}
      <Field label={tx('Notlar')} value={f.note} onChangeText={(v) => set('note', v)} multiline />
      {error ? <Text style={[ui.bold, { color: colors.brick }]}>{error}</Text> : null}
    </Screen>
  );
}
