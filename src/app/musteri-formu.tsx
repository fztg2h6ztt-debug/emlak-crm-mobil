import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button, Chips, Field, Screen, confirmDelete, st as ui } from '../components/ui';
import { CLIENT_HEAT, CLIENT_KINDS, DISTRICTS, LISTING_TYPES, ROOMS, type Client } from '../data/types';
import { today, tl, uid } from '../lib/format';
import { useStore } from '../state/Store';
import { colors } from '../theme';

const num = (s: string) => {
  const d = s.replace(/\D/g, '');
  return d ? Number(d) : undefined;
};

export default function ClientForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state, dispatch } = useStore();
  const existing = id ? state.clients.find((c) => c.id === id) : undefined;
  const [f, setF] = useState<Client>(
    existing ?? { id: uid(), name: '', tel: '', kind: 'Alıcı', heat: 'Ilık', type: '', rooms: '', district: '', note: '', created: today(), last: today() },
  );
  const [error, setError] = useState('');
  const set = <K extends keyof Client>(k: K, v: Client[K]) => setF((o) => ({ ...o, [k]: v }));
  const seeker = f.kind === 'Alıcı' || f.kind === 'Kiracı';

  const save = () => {
    if (!f.name.trim()) return setError('Ad soyad gerekli.');
    if (f.budMin && f.budMax && f.budMin > f.budMax) return setError('En az bütçe, en çok bütçeden büyük olamaz.');
    dispatch({ type: 'saveClient', client: { ...f, name: f.name.trim() } });
    router.back();
  };
  const remove = () =>
    confirmDelete(`"${f.name}" silinecek.`, () => {
      dispatch({ type: 'deleteClient', id: f.id });
      router.dismissTo('/musteriler');
    });

  return (
    <Screen
      title={existing ? 'Müşteriyi düzenle' : 'Yeni müşteri'}
      back
      footer={
        <>
          {existing ? <Button label="Sil" icon="trash" kind="danger" onPress={remove} /> : null}
          <Button label="Kaydet" kind="primary" style={{ flex: 1 }} onPress={save} />
        </>
      }
    >
      <Field label="Ad soyad" value={f.name} onChangeText={(v) => set('name', v)} autoCapitalize="words" />
      <Field label="Telefon" value={f.tel} onChangeText={(v) => set('tel', v)} keyboardType="phone-pad" placeholder="05xx xxx xx xx" />
      <Chips label="Müşteri türü" options={CLIENT_KINDS} value={f.kind} onChange={(v) => v && set('kind', v)} />
      <Chips label="Durum" options={CLIENT_HEAT} value={f.heat} onChange={(v) => v && set('heat', v)} />
      <Chips label={seeker ? 'Aradığı tip' : 'Emlak tipi'} options={LISTING_TYPES} value={f.type as never} onChange={(v) => set('type', v)} allowEmpty />
      <Chips label="Oda" options={ROOMS} value={f.rooms as never} onChange={(v) => set('rooms', v)} allowEmpty />
      <Chips label="İlçe" options={DISTRICTS} value={f.district as never} onChange={(v) => set('district', v)} allowEmpty />
      {seeker && (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Field label="Bütçe en az (₺)" value={f.budMin ? String(f.budMin) : ''} onChangeText={(v) => set('budMin', num(v))} keyboardType="number-pad" /></View>
            <View style={{ flex: 1 }}><Field label="Bütçe en çok (₺)" value={f.budMax ? String(f.budMax) : ''} onChangeText={(v) => set('budMax', num(v))} keyboardType="number-pad" /></View>
          </View>
          {f.budMax ? <Text style={[ui.meta, { marginTop: -8, marginBottom: 14 }]}>{tl(f.budMin ?? 0)} – {tl(f.budMax)}</Text> : null}
        </>
      )}
      <Field label="Notlar" value={f.note} onChangeText={(v) => set('note', v)} multiline />
      {error ? <Text style={[ui.bold, { color: colors.brick }]}>{error}</Text> : null}
    </Screen>
  );
}
