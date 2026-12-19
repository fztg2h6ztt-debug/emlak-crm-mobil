import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Picker } from '../components/Picker';
import { Button, Chips, Field, MultiChips, Screen, SearchSelect, confirmDelete, st as ui } from '../components/ui';
import { CURRENCIES, CURRENCY_LABELS, HEATING, HOME_TYPES, LISTING_STATUS, LISTING_TYPES, PANO_MAX, PHOTO_MAX, ROOMS, type Listing } from '../data/types';
import { curSymbol, money, today, uid } from '../lib/format';
import { addMonths, fromDmy, toDmy } from '../lib/office';
import { canonIl, districtOptions, ilList, ilceler, useHomeIl } from '../lib/region';
import { homeCurrency, useMarket } from '../lib/market';
import { GoldenVisaBox } from '../components/GoldenVisa';
import { listingPhotos } from '../lib/rows';
import { BALCONY, DEAL_CHOICES, FLAGS, KITCHEN, applyDeal, cleanFeatures, dealLabel, featureGroup, heatList, heatText, oneOf, setOneOf, type DealChoice } from '../lib/features';
import { floorsColumn, floorsOf } from '../lib/rows';
import { formatTel } from '../lib/format';
import { placeListing } from '../lib/autoPlace';
import { sahibindenLink } from '../lib/share';
import { cleanPanoramas, tourLink } from '../lib/tour';
import { FxLine } from '../components/Fx';
import { LocationPicker } from '../components/LocationPicker';
import { geocodeQueries, listingPos } from '../lib/geo';
import { PremiumLock } from '../components/Premium';
import { FREE_LIMITS, canAdd, listingNeedsSlot, usage } from '../lib/plan';
import { SHOW_PAID } from '../lib/storeRules';
import { useStore } from '../state/Store';
import { colors } from '../theme';
import { tx } from '../lib/i18n';
import { useNetworkOptin } from '../state/network';

const num = (s: string) => {
  const d = s.replace(/\D/g, '');
  return d ? Number(d) : undefined;
};
const str = (n?: number) => (n == null ? '' : String(n));

export default function ListingForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state, dispatch, cloud, uploadPhoto, plan } = useStore();
  const existing = id ? state.listings.find((l) => l.id === id) : undefined;
  const { il: homeIl } = useHomeIl(state.listings.map((l) => l.city));
  const market = useMarket();
  const gr = market === 'GR';
  const [f, setF] = useState<Listing>(
    existing ?? {
      id: uid(), title: '', deal: 'Satılık', type: 'Daire', price: 0, rooms: '', floor: '', heat: '', city: homeIl, district: '', hood: '',
      owner: '', ownerTel: '', status: 'Aktif', currency: homeCurrency(market), desc: '', photo: '', created: today(),
    },
  );
  const [price, setPrice] = useState(existing ? String(existing.price) : '');
  const [error, setError] = useState('');
  const [photos, setPhotos] = useState<string[]>(existing ? listingPhotos(existing) : []);
  const [mimes, setMimes] = useState<Record<string, string | undefined>>({});
  const [panos, setPanos] = useState<string[]>(existing ? cleanPanoramas(existing.panoramas) : []);
  const [busy, setBusy] = useState('');
  const [auth, setAuth] = useState(toDmy(existing?.authUntil));
  const [closedAt, setClosedAt] = useState(toDmy(existing?.closedAt));
  const [closedPrice, setClosedPrice] = useState(str(existing?.closedPrice));
  const [commission, setCommission] = useState(str(existing?.commission));
  // Ofis ağına onay veren ofiste yeni ilan varsayılan olarak ağda paylaşılır; istenirse kapatılır.
  const optin = useNetworkOptin();
  const [netChoice, setNetChoice] = useState<boolean | undefined>(undefined);
  const netOn = netChoice ?? (existing ? !!existing.network : true);
  // Oda sayısı listede yoksa (ör. 2+2, 7+2) "Diğer" seçilip elle yazılır.
  const [roomsOther, setRoomsOther] = useState(!!existing?.rooms && !(ROOMS as readonly string[]).includes(existing.rooms));
  const set = <K extends keyof Listing>(k: K, v: Listing[K]) => setF((o) => ({ ...o, [k]: v }));
  const districts = useMemo(
    () => districtOptions(f.city || homeIl, [...state.listings, ...state.clients.map((c) => ({ district: c.district }))], homeIl),
    [f.city, homeIl, state.listings, state.clients],
  );
  // İl değişince eski ilçe yeni ilde yoksa temizlenir.
  const setCity = (v: string) => setF((o) => {
    const city = canonIl(v);
    const list = ilceler(city);
    return { ...o, city, district: list.length && o.district && !list.includes(o.district) ? '' : o.district };
  });
  const closed = f.status === 'Satıldı' || f.status === 'Kiralandı';
  const heats = heatList(f.heat);
  // Eski kayıtta listede olmayan bir ısıtma yazılıysa o da seçenek olarak görünür, kaldırılabilir.
  const heatOptions = [...HEATING, ...heats.filter((h) => !(HEATING as readonly string[]).includes(h))];
  const group = featureGroup(f.type);
  const buyers = useMemo(
    () => [...state.clients].sort((a, b) => Number(b.kind === 'Alıcı' || b.kind === 'Kiracı') - Number(a.kind === 'Alıcı' || a.kind === 'Kiracı') || a.name.localeCompare(b.name, 'tr')),
    [state.clients],
  );

  const pick = async () => {
    const left = PHOTO_MAX - photos.length;
    if (left <= 0) return;
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: left, quality: 0.6 });
    if (r.canceled) return;
    const assets = r.assets.slice(0, left);
    setPhotos((p) => [...p, ...assets.map((a) => a.uri)]);
    setMimes((m) => ({ ...m, ...Object.fromEntries(assets.map((a) => [a.uri, a.mimeType ?? undefined])) }));
  };
  const pickPano = async () => {
    const left = PANO_MAX - panos.length;
    if (left <= 0) return;
    // 360° fotoğraflar büyük olur; kalite biraz yüksek tutulur ki gezerken net görünsün.
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: left, quality: 0.8 });
    if (r.canceled) return;
    const assets = r.assets.slice(0, left);
    setPanos((p) => [...p, ...assets.map((a) => a.uri)]);
    setMimes((m) => ({ ...m, ...Object.fromEntries(assets.map((a) => [a.uri, a.mimeType ?? undefined])) }));
  };
  const dropPano = (i: number) => setPanos((p) => p.filter((_, j) => j !== i));
  const cover = (i: number) => setPhotos((p) => [p[i], ...p.filter((_, j) => j !== i)]);
  const drop = (i: number) => setPhotos((p) => p.filter((_, j) => j !== i));
  const setStatus = (v: Listing['status']) => {
    set('status', v);
    if ((v === 'Satıldı' || v === 'Kiralandı') && !closedAt) setClosedAt(toDmy(today()));
  };

  const save = async () => {
    const p = num(price);
    if (!f.title.trim()) return setError(tx('İlan başlığı gerekli.'));
    if (!f.district.trim()) return setError(tx('İlçe seçin ya da yazın.'));
    if (!p) return setError(tx('Fiyat gerekli.'));
    if (listingNeedsSlot(existing, f) && !canAdd('listing', plan, usage(state.listings, state.clients)))
      return setError(SHOW_PAID ? tx('Ücretsiz sürümde en çok {0} aktif portföy olabilir. Satılan ya da pasif ilanları güncelleyin veya Premium\'a geçin.', { 0: FREE_LIMITS.listings }) : tx('En çok {0} aktif portföy olabilir. Satılan ya da pasif ilanları güncelleyin.', { 0: FREE_LIMITS.listings }));
    const authUntil = auth.trim() ? fromDmy(auth) : '';
    if (f.sahibinden?.trim() && !sahibindenLink(f.sahibinden).url && !sahibindenLink(f.sahibinden).no)
      return setError(tx('sahibinden alanına ilanın sahibinden.com bağlantısını ya da ilan numarasını yazın.'));
    if (auth.trim() && !authUntil) return setError(tx('Yetki bitiş tarihini GG.AA.YYYY biçiminde yazın, örn. 11.06.2027.'));
    const closeDay = closed && closedAt.trim() ? fromDmy(closedAt) : '';
    if (closed && closedAt.trim() && !closeDay) return setError(tx('Kapanış tarihini GG.AA.YYYY biçiminde yazın.'));
    const tour = tourLink(f.tourUrl);
    if (f.tourUrl?.trim() && !tour.url) return setError(tx('3D tur bağlantısını https:// ile başlayan tam adres olarak yapıştırın (Matterport, Kuula vb.).'));
    let list = photos;
    let panoList = panos;
    // Ortak ofiste fotoğraflar, diğer telefonlarda da görünsün diye sunucuya yüklenir.
    const local = list.filter((u) => !/^https?:/.test(u));
    const localPanos = panoList.filter((u) => !/^https?:/.test(u));
    if (cloud && (local.length || localPanos.length)) {
      setError('');
      const done: Record<string, string> = {};
      try {
        for (const [i, u] of local.entries()) {
          setBusy(tx('Fotoğraf yükleniyor {0}/{1}…', { 0: i + 1, 1: local.length }));
          done[u] = await uploadPhoto(f.id, u, mimes[u]);
        }
        for (const [i, u] of localPanos.entries()) {
          setBusy(tx('360° fotoğraf yükleniyor {0}/{1}…', { 0: i + 1, 1: localPanos.length }));
          done[u] = await uploadPhoto(f.id, u, mimes[u]);
        }
      } catch {
        setBusy('');
        return setError(tx('Fotoğraf yüklenemedi. İnternet bağlantınızı kontrol edip tekrar deneyin ya da fotoğrafı kaldırıp kaydedin.'));
      }
      setBusy('');
      list = list.map((u) => done[u] ?? u);
      panoList = panoList.map((u) => done[u] ?? u);
    }
    const saved: Listing = {
        ...f, title: f.title.trim(), city: f.city.trim(), district: f.district.trim(), price: p, photos: list, photo: list[0] ?? '',
        heat: heatText(heatList(f.heat)),
        features: (() => {
          const fs = cleanFeatures(f.features, f.type);
          return fs.length ? fs : undefined;
        })(),
        authUntil: authUntil || undefined,
        sahibinden: f.sahibinden?.trim() || undefined,
        panoramas: panoList.length ? panoList : undefined,
        tourUrl: tour.url,
        ada: f.ada?.trim() || undefined,
        parsel: f.parsel?.trim() || undefined,
        closedAt: closed ? closeDay || undefined : undefined,
        closedPrice: closed ? num(closedPrice) ?? p : undefined,
        buyerId: closed ? f.buyerId || undefined : undefined,
        commission: closed ? num(commission) : undefined,
        commissionPaid: closed && num(commission) ? !!f.commissionPaid : undefined,
        rooms: f.rooms.trim(),
        floors: floorsOf(f.floors) ?? undefined,
        network: optin === true ? netOn || undefined : existing?.network,
    };
    dispatch({ type: 'saveListing', listing: saved });
    // Konum girilmediyse adresten (mahalle, ilçe, il) bulunur ki ilan haritada da görünsün. Kayıt beklemez.
    if (!listingPos(saved)) placeListing(saved, market, (pos) => dispatch({ type: 'setListingPos', id: saved.id, lat: pos.lat, lng: pos.lng }));
    router.back();
  };

  const remove = () =>
    confirmDelete(tx('"{0}" silinecek.', { 0: f.title }), () => {
      dispatch({ type: 'deleteListing', id: f.id });
      router.dismissTo('/portfoy');
    });

  return (
    <Screen
      title={existing ? tx('Portföyü düzenle') : tx('Yeni portföy')}
      back
      footer={
        <>
          {existing ? <Button label={tx('Sil')} icon="trash" kind="danger" onPress={remove} /> : null}
          <Button label={busy || tx('Kaydet')} kind="primary" style={{ flex: 1 }} onPress={save} disabled={!!busy} />
        </>
      }
    >
      {!existing && !canAdd('listing', plan, usage(state.listings, state.clients)) ? (
        <View style={{ marginBottom: 14 }}>
          <PremiumLock title={tx('{0} aktif portföy sınırına ulaştınız', { 0: FREE_LIMITS.listings })} text={tx('Sınırsız portföy için Premium\'a geçin. Satılan ya da pasife alınan ilanlar sayılmaz.')} nativeText={tx('Satılan ya da pasife alınan ilanlar sayılmaz.')} />
        </View>
      ) : null}
      <Text style={ui.label}>{tx('Fotoğraflar (')}{photos.length}/{PHOTO_MAX})</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14 }} style={{ marginBottom: 14 }}>
        {photos.map((u, i) => (
          <View key={u + i} style={s.thumbBox}>
            <Image source={{ uri: u }} style={s.thumb} />
            {i === 0 ? <Text style={s.coverTag}>{tx('Kapak')}</Text> : null}
            <View style={s.thumbActions}>
              {i > 0 ? (
                <Pressable onPress={() => cover(i)} accessibilityRole="button" accessibilityLabel={tx('{0}. fotoğrafı kapak yap', { 0: i + 1 })} hitSlop={6}>
                  <Text style={s.thumbBtn}>{tx('Kapak yap')}</Text>
                </Pressable>
              ) : <View />}
              <Pressable onPress={() => drop(i)} accessibilityRole="button" accessibilityLabel={tx('{0}. fotoğrafı kaldır', { 0: i + 1 })} hitSlop={6}>
                <Text style={[s.thumbBtn, { color: colors.brick }]}>{tx('Kaldır')}</Text>
              </Pressable>
            </View>
          </View>
        ))}
        {photos.length < PHOTO_MAX && (
          <Pressable onPress={pick} style={s.add} accessibilityRole="button" accessibilityLabel={tx('Fotoğraf ekle')}>
            <Icon name="camera" size={26} color={colors.muted} />
            <Text style={ui.meta}>{photos.length ? tx('Ekle') : tx('Fotoğraf ekle')}</Text>
          </Pressable>
        )}
      </ScrollView>

      <Text style={ui.label}>{tx('3D gezinti: 360° fotoğraflar (')}{panos.length}/{PANO_MAX})</Text>
      <Text style={[ui.meta, { marginTop: -4, marginBottom: 8 }]}>
        {tx('360° kamerayla ya da telefonun 360/panorama modunda çekilen fotoğrafları ekleyin; ilan sayfasında parmakla sürükleyerek odalar gezilir.')}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14 }} style={{ marginBottom: 10 }}>
        {panos.map((u, i) => (
          <View key={u + i} style={s.panoBox}>
            <Image source={{ uri: u }} style={s.pano} />
            <Text style={s.coverTag}>360°</Text>
            <View style={s.thumbActions}>
              <Text style={ui.meta}>{i + 1}{tx('. oda')}</Text>
              <Pressable onPress={() => dropPano(i)} accessibilityRole="button" accessibilityLabel={tx('{0}. 360° fotoğrafı kaldır', { 0: i + 1 })} hitSlop={6}>
                <Text style={[s.thumbBtn, { color: colors.brick }]}>{tx('Kaldır')}</Text>
              </Pressable>
            </View>
          </View>
        ))}
        {panos.length < PANO_MAX && (
          <Pressable onPress={pickPano} style={s.add} accessibilityRole="button" accessibilityLabel={tx('360° fotoğraf ekle')}>
            <Icon name="cube" size={26} color={colors.muted} />
            <Text style={ui.meta}>{panos.length ? tx('Ekle') : tx('360° ekle')}</Text>
          </Pressable>
        )}
      </ScrollView>
      <Field
        label={tx('3D tur bağlantısı (isteğe bağlı)')}
        value={f.tourUrl ?? ''}
        onChangeText={(v) => set('tourUrl', v)}
        placeholder={tx('Matterport, Kuula vb. tur bağlantısı')}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
      />

      <Field label={tx('İlan başlığı')} value={f.title} onChangeText={(v) => set('title', v)} placeholder={gr ? tx('Örn. Glyfada\'da deniz manzaralı daire') : tx('Örn. Moda\'da deniz manzaralı 3+1')} />
      <Chips label={tx('İşlem')} options={DEAL_CHOICES} value={dealLabel(f) as DealChoice} onChange={(v) => v && setF((o) => ({ ...o, ...applyDeal(v, o.features) }))} />
      <Chips label={tx('Emlak tipi')} options={LISTING_TYPES} value={f.type as never} onChange={(v) => v && set('type', v)} />
      <Field label={`${f.deal === 'Kiralık' ? tx('Aylık kira') : tx('Fiyat')} (${curSymbol(f.currency)})`} value={price} onChangeText={(v) => setPrice(v.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="0" />
      {num(price) ? <Text style={[ui.meta, { marginTop: -8, marginBottom: 14 }]}>{money(num(price), f.currency)}{'  '}<FxLine amount={num(price)} cur={f.currency} /></Text> : null}
      <Chips label={tx('Para birimi')} options={CURRENCIES} value={f.currency ?? 'TRY'} onChange={(v) => v && set('currency', v)} labels={CURRENCY_LABELS} />
      {gr && f.deal === 'Satılık' ? <GoldenVisaBox f={f} price={num(price)} set={set} /> : null}
      <Chips label={tx('Durum')} options={LISTING_STATUS} value={f.status} onChange={(v) => v && setStatus(v)} />
      {optin === true ? (
        <View style={s.netRow}>
          <View style={{ flex: 1 }}>
            <Text style={[ui.bold, { fontSize: 15 }]}>{tx('Ofis ağında paylaş')}</Text>
            <Text style={ui.meta}>{tx('Onay veren ofisler ilan bilgisini görür; mal sahibi ve müşteri bilgisi görünmez.')}</Text>
          </View>
          <Switch value={netOn} onValueChange={setNetChoice} trackColor={{ true: colors.brick, false: colors.line }} accessibilityLabel={tx('Ofis ağında paylaş')} />
        </View>
      ) : null}
      {closed && (
        <View style={s.box}>
          <Text style={[ui.bold, { fontSize: 16, marginBottom: 10 }]}>{f.status === 'Kiralandı' ? tx('Kira kapanışı') : tx('Satış kapanışı')}</Text>
          <View style={s.two}>
            <View style={{ flex: 1 }}><Field label={tx('Tarih')} value={closedAt} onChangeText={setClosedAt} placeholder={tx('GG.AA.YYYY')} keyboardType="numbers-and-punctuation" maxLength={10} /></View>
            <View style={{ flex: 1 }}><Field label={`${f.status === 'Kiralandı' ? 'Aylık kira' : 'Satış bedeli'} (${curSymbol(f.currency)})`} value={closedPrice} onChangeText={(v) => setClosedPrice(v.replace(/\D/g, ''))} keyboardType="number-pad" placeholder={price || '0'} /></View>
          </View>
          <Text style={ui.label}>{f.status === 'Kiralandı' ? tx('Kiracı') : tx('Alıcı')}</Text>
          <Picker
            items={buyers.map((c) => ({ id: c.id, title: c.name, sub: [c.kind, c.tel].filter(Boolean).join(' · ') }))}
            value={f.buyerId ?? ''}
            onChange={(v) => set('buyerId', v)}
            empty={tx('Müşteri yok')}
          />
          <Field label={tx('Komisyon ({0})', { 0: curSymbol(f.currency) })} value={commission} onChangeText={(v) => setCommission(v.replace(/\D/g, ''))} keyboardType="number-pad" placeholder={tx('Toplam alınan')} />
          {num(commission) ? <Text style={[ui.meta, { marginTop: -8, marginBottom: 10 }]}>{money(num(commission), f.currency)}</Text> : null}
          <Chips options={['Tahsil edildi', 'Bekliyor'] as const} value={f.commissionPaid ? 'Tahsil edildi' : 'Bekliyor'} onChange={(v) => set('commissionPaid', v === 'Tahsil edildi')} />
        </View>
      )}

      <View style={s.two}>
        <View style={{ flex: 1 }}><Field label={tx('Brüt m²')} value={str(f.gross)} onChangeText={(v) => set('gross', num(v))} keyboardType="number-pad" /></View>
        <View style={{ flex: 1 }}><Field label={tx('Net m²')} value={str(f.net)} onChangeText={(v) => set('net', num(v))} keyboardType="number-pad" /></View>
      </View>
      {f.type !== 'Arsa' && (
        <>
          <Chips
            label={tx('Oda sayısı')}
            options={[...ROOMS, 'Diğer'] as const}
            value={(roomsOther ? 'Diğer' : f.rooms) as never}
            onChange={(v) => {
              if (v === 'Diğer') { setRoomsOther(true); set('rooms', ''); return; }
              setRoomsOther(false);
              set('rooms', v);
            }}
            allowEmpty
          />
          {roomsOther ? (
            <Field label={tx('Oda sayısını yazın')} value={f.rooms} onChangeText={(v) => set('rooms', v.replace(/[^0-9+.,/ a-zA-ZçğıöşüÇĞİÖŞÜ]/g, ''))} placeholder={tx('Örn. 2+2, 7+2, 4.5+1')} maxLength={12} autoFocus />
          ) : null}
        </>
      )}
      <View style={s.two}>
        <View style={{ flex: 1 }}><Field label={tx('Bulunduğu kat')} value={f.floor} onChangeText={(v) => set('floor', v)} placeholder={tx('Örn. 3, Zemin')} /></View>
        {f.type !== 'Arsa' && !(cloud && floorsColumn.known === false) ? (
          <View style={{ flex: 1 }}><Field label={tx('Kat sayısı')} value={str(f.floors)} onChangeText={(v) => set('floors', num(v))} keyboardType="number-pad" placeholder={tx('Binanın kat sayısı')} maxLength={3} /></View>
        ) : null}
      </View>
      <Field label={tx('Bina yaşı')} value={str(f.age)} onChangeText={(v) => set('age', num(v))} keyboardType="number-pad" maxLength={3} />
      {(HOME_TYPES as readonly string[]).includes(f.type) ? (
        <>
          <Chips label={tx('Mutfak')} options={KITCHEN} value={oneOf(f.features, KITCHEN) as never} onChange={(v) => set('features', setOneOf(f.features, KITCHEN, v))} allowEmpty />
          <Chips label={tx('Balkon')} options={BALCONY} value={oneOf(f.features, BALCONY) as never} onChange={(v) => set('features', setOneOf(f.features, BALCONY, v))} allowEmpty />
        </>
      ) : null}
      {f.type !== 'Arsa' && (
        <MultiChips label={tx('Isıtma')} hint={tx('Birden çok seçebilirsiniz.')} options={heatOptions} value={heats} onChange={(v) => set('heat', heatText(v))} />
      )}
      {group && (
        <MultiChips
          label={tx(group.title)}
          options={group.options}
          value={cleanFeatures(f.features, f.type).filter((x) => !FLAGS.includes(x))}
          onChange={(v) => set('features', [...v, ...(f.features ?? []).filter((x) => FLAGS.includes(x))])}
        />
      )}
      <SearchSelect label={gr ? tx('Bölge birimi') : tx('İl')} options={ilList(market)} value={f.city} onChange={setCity} placeholder={tx('İl seçin')} allowCustom />
      <SearchSelect label={gr ? tx('Belediye') : tx('İlçe')} options={districts} value={f.district} onChange={(v) => set('district', v)} placeholder={tx('İlçe seçin ya da yazın')} allowCustom />
      <Field label={tx('Mahalle')} value={f.hood} onChangeText={(v) => set('hood', v)} />
      {gr ? (
        <Field label={tx('KAEK (Kadastro kodu)')} value={f.ada ?? ''} onChangeText={(v) => set('ada', v.replace(/\D/g, ''))} placeholder="050680313001" keyboardType="number-pad" maxLength={20} />
      ) : (
      <View style={s.two}>
        <View style={{ flex: 1 }}><Field label={tx('Ada')} value={f.ada ?? ''} onChangeText={(v) => set('ada', v)} placeholder={tx('Tapudaki ada no')} maxLength={20} /></View>
        <View style={{ flex: 1 }}><Field label={tx('Parsel')} value={f.parsel ?? ''} onChangeText={(v) => set('parsel', v)} placeholder={tx('Parsel no')} maxLength={20} /></View>
      </View>
      )}
      <LocationPicker value={listingPos(f)} onChange={(p) => setF((o) => ({ ...o, lat: p?.lat, lng: p?.lng }))} queries={geocodeQueries(f, market)} />
      <Field label={tx('Mal sahibi')} value={f.owner} onChangeText={(v) => set('owner', v)} />
      <Field label={tx('Mal sahibi telefonu')} value={f.ownerTel} onChangeText={(v) => set('ownerTel', gr ? v : formatTel(v))} keyboardType="phone-pad" placeholder={gr ? '69x xxx xxxx' : tx('05xx xxx xx xx')} />
      <Field label={tx('Yetki belgesi bitişi')} value={auth} onChangeText={setAuth} placeholder={tx('GG.AA.YYYY')} keyboardType="numbers-and-punctuation" maxLength={10} />
      <View style={[s.chipsRow, { marginTop: -6 }]}>
        {([['3 ay', 3], ['6 ay', 6], ['1 yıl', 12]] as const).map(([label, n]) => (
          <Pressable key={label} onPress={() => setAuth(toDmy(addMonths(n, today())))} style={ui.chip} accessibilityRole="button" accessibilityLabel={tx('Yetkiyi bugünden {0} sonraya ayarla', { 0: tx(label) })}>
            <Text style={ui.chipText}>{tx(label)}</Text>
          </Pressable>
        ))}
      </View>
      {gr ? null : <Field
        label={tx('sahibinden bağlantısı ya da ilan no')}
        value={f.sahibinden ?? ''}
        onChangeText={(v) => set('sahibinden', v)}
        placeholder={tx('İlan no ya da sahibinden.com bağlantısı')}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={300}
      />}
      <Field label={tx('Açıklama')} value={f.desc} onChangeText={(v) => set('desc', v)} multiline />
      {error ? <Text style={[ui.bold, { color: colors.brick }]}>{error}</Text> : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  thumbBox: { width: 150 },
  thumb: { width: 150, height: 100, borderRadius: 10, backgroundColor: colors.lineSoft },
  coverTag: { position: 'absolute', top: 6, left: 6, backgroundColor: colors.dark, color: '#fff', fontSize: 12, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5, overflow: 'hidden' },
  thumbActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, minHeight: 24 },
  panoBox: { width: 200 },
  pano: { width: 200, height: 100, borderRadius: 10, backgroundColor: colors.lineSoft },
  thumbBtn: { fontSize: 13, color: colors.ink, textDecorationLine: 'underline' },
  add: { width: 110, height: 100, borderRadius: 10, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', gap: 4 },
  netRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 12, marginBottom: 14, backgroundColor: colors.surface },
  box: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 12, marginBottom: 14, backgroundColor: colors.surface },
  chipsRow: { flexDirection: 'row', gap: 6, marginBottom: 14 },
  two: { flexDirection: 'row', gap: 10 },
});
