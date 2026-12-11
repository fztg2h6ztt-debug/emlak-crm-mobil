import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Button, Chips, Field, Screen, SearchSelect, confirmDelete, st as ui } from '../components/ui';
import { CURRENCIES, CURRENCY_LABELS, DEALS, DISTRICTS, HEATING, LISTING_STATUS, LISTING_TYPES, ROOMS, type Listing } from '../data/types';
import { curSymbol, money, today, uid } from '../lib/format';
import { withUsed } from '../lib/office';
import { useStore } from '../state/Store';
import { colors } from '../theme';

const num = (s: string) => {
  const d = s.replace(/\D/g, '');
  return d ? Number(d) : undefined;
};
const str = (n?: number) => (n == null ? '' : String(n));

export default function ListingForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state, dispatch, cloud, uploadPhoto } = useStore();
  const existing = id ? state.listings.find((l) => l.id === id) : undefined;
  const [f, setF] = useState<Listing>(
    existing ?? {
      id: uid(), title: '', deal: 'Satılık', type: 'Daire', price: 0, rooms: '', floor: '', heat: '', city: 'İstanbul', district: '', hood: '',
      owner: '', ownerTel: '', status: 'Aktif', currency: 'TRY', desc: '', photo: '', created: today(),
    },
  );
  const [price, setPrice] = useState(existing ? String(existing.price) : '');
  const [error, setError] = useState('');
  const [mime, setMime] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Listing>(k: K, v: Listing[K]) => setF((o) => ({ ...o, [k]: v }));
  const districts = useMemo(() => withUsed(DISTRICTS, [...state.listings.map((l) => l.district), ...state.clients.map((c) => c.district)]), [state.listings, state.clients]);

  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [16, 10], quality: 0.6 });
    if (!r.canceled && r.assets[0]) {
      set('photo', r.assets[0].uri);
      setMime(r.assets[0].mimeType ?? undefined);
    }
  };

  const save = async () => {
    const p = num(price);
    if (!f.title.trim()) return setError('İlan başlığı gerekli.');
    if (!f.district.trim()) return setError('İlçe seçin ya da yazın.');
    if (!p) return setError('Fiyat gerekli.');
    let photo = f.photo;
    // Ortak ofiste fotoğraf, diğer telefonlarda da görünsün diye sunucuya yüklenir.
    if (cloud && photo && !/^https?:/.test(photo)) {
      setBusy(true);
      setError('');
      try {
        photo = await uploadPhoto(f.id, photo, mime);
      } catch {
        setBusy(false);
        return setError('Fotoğraf yüklenemedi. İnternet bağlantınızı kontrol edip tekrar deneyin ya da fotoğrafı kaldırıp kaydedin.');
      }
      setBusy(false);
    }
    dispatch({ type: 'saveListing', listing: { ...f, title: f.title.trim(), city: f.city.trim(), district: f.district.trim(), price: p, photo } });
    router.back();
  };

  const remove = () =>
    confirmDelete(`"${f.title}" silinecek.`, () => {
      dispatch({ type: 'deleteListing', id: f.id });
      router.dismissTo('/portfoy');
    });

  return (
    <Screen
      title={existing ? 'Portföyü düzenle' : 'Yeni portföy'}
      back
      footer={
        <>
          {existing ? <Button label="Sil" icon="trash" kind="danger" onPress={remove} /> : null}
          <Button label={busy ? 'Fotoğraf yükleniyor…' : 'Kaydet'} kind="primary" style={{ flex: 1 }} onPress={save} disabled={busy} />
        </>
      }
    >
      <Pressable onPress={pick} style={s.photo} accessibilityRole="button" accessibilityLabel="Fotoğraf seç">
        {f.photo ? (
          <Image source={{ uri: f.photo }} style={{ width: '100%', height: '100%' }} />
        ) : (
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Icon name="camera" size={28} color={colors.muted} />
            <Text style={ui.meta}>Fotoğraf ekle</Text>
          </View>
        )}
      </Pressable>
      {f.photo ? <Button small label="Fotoğrafı kaldır" onPress={() => set('photo', '')} style={{ alignSelf: 'flex-start', marginBottom: 14 }} /> : null}

      <Field label="İlan başlığı" value={f.title} onChangeText={(v) => set('title', v)} placeholder="Örn. Moda'da deniz manzaralı 3+1" />
      <Chips label="İşlem" options={DEALS} value={f.deal} onChange={(v) => v && set('deal', v)} />
      <Chips label="Emlak tipi" options={LISTING_TYPES} value={f.type as never} onChange={(v) => v && set('type', v)} />
      <Field label={`${f.deal === 'Kiralık' ? 'Aylık kira' : 'Fiyat'} (${curSymbol(f.currency)})`} value={price} onChangeText={(v) => setPrice(v.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="0" />
      {num(price) ? <Text style={[ui.meta, { marginTop: -8, marginBottom: 14 }]}>{money(num(price), f.currency)}</Text> : null}
      <Chips label="Para birimi" options={CURRENCIES} value={f.currency ?? 'TRY'} onChange={(v) => v && set('currency', v)} labels={CURRENCY_LABELS} />
      <Chips label="Durum" options={LISTING_STATUS} value={f.status} onChange={(v) => v && set('status', v)} />

      <View style={s.two}>
        <View style={{ flex: 1 }}><Field label="Brüt m²" value={str(f.gross)} onChangeText={(v) => set('gross', num(v))} keyboardType="number-pad" /></View>
        <View style={{ flex: 1 }}><Field label="Net m²" value={str(f.net)} onChangeText={(v) => set('net', num(v))} keyboardType="number-pad" /></View>
      </View>
      {f.type !== 'Arsa' && <Chips label="Oda sayısı" options={ROOMS} value={f.rooms as never} onChange={(v) => set('rooms', v)} allowEmpty />}
      <View style={s.two}>
        <View style={{ flex: 1 }}><Field label="Bulunduğu kat" value={f.floor} onChangeText={(v) => set('floor', v)} placeholder="Örn. 3, Zemin" /></View>
        <View style={{ flex: 1 }}><Field label="Bina yaşı" value={str(f.age)} onChangeText={(v) => set('age', num(v))} keyboardType="number-pad" /></View>
      </View>
      {f.type !== 'Arsa' && <Chips label="Isıtma" options={HEATING} value={f.heat as never} onChange={(v) => set('heat', v)} allowEmpty />}
      <Field label="Şehir" value={f.city} onChangeText={(v) => set('city', v)} placeholder="İstanbul" autoCapitalize="words" />
      <SearchSelect label="İlçe" options={districts} value={f.district} onChange={(v) => set('district', v)} placeholder="İlçe seçin ya da yazın" allowCustom />
      <Field label="Mahalle" value={f.hood} onChangeText={(v) => set('hood', v)} />
      <Field label="Mal sahibi" value={f.owner} onChangeText={(v) => set('owner', v)} />
      <Field label="Mal sahibi telefonu" value={f.ownerTel} onChangeText={(v) => set('ownerTel', v)} keyboardType="phone-pad" placeholder="05xx xxx xx xx" />
      <Field label="Açıklama" value={f.desc} onChangeText={(v) => set('desc', v)} multiline />
      {error ? <Text style={[ui.bold, { color: colors.brick }]}>{error}</Text> : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  photo: { height: 180, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: 10, marginTop: 4 },
  two: { flexDirection: 'row', gap: 10 },
});
