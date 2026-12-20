import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../../components/Icon';
import { TileMap } from '../../components/TileMap';
import { ListingCard } from '../../components/rows';
import { Button, Chips, Empty, Field, IconButton, ScrollLock, SearchSelect, st as ui } from '../../components/ui';
import { LISTING_STATUS, LISTING_TYPES, ROOMS } from '../../data/types';
import { DEAL_CHOICES } from '../../lib/features';
import { PLACE_BATCH, needsPlace, placeMany } from '../../lib/autoPlace';
import { useMarket } from '../../lib/market';
import { filterListings } from '../../lib/office';
import { canonIl, districtOptions, useHomeIl } from '../../lib/region';
import { dealText } from '../../lib/deals';
import { listingPos } from '../../lib/geo';
import { useAlerts } from '../../state/alerts';
import { useStore } from '../../state/Store';
import { colors, fonts } from '../../theme';
import { tx } from '../../lib/i18n';
import { SharedWithMe } from '../../components/SharedWithMe';
import { SHOW_NETWORK } from '../../lib/storeRules';
import { BRAND } from '../../brand';
import { useDesktop } from '../../lib/desktop';

const digits = (v: string) => v.replace(/\D/g, '');
const num = (v: string) => (v ? Number(v) : undefined);
const SORTS = ['yeni', 'ucuz', 'pahali'] as const;
const SORT_LABELS = { yeni: 'En yeni', ucuz: 'Fiyat artan', pahali: 'Fiyat azalan' };
/** Portföyün üstündeki ana başlıklar; Tümü satılan ve kiralananları da gösterir. */
const TABS = ['Aktif', 'Opsiyonlu', 'Pasif', 'Tümü', 'Bana paylaşılan'] as const;
type TabName = (typeof TABS)[number];
const SHARED: TabName = 'Bana paylaşılan';

export default function Portfolio() {
  const { state, plan, dispatch, me } = useStore();
  // Bilgisayar ekranında ilanlar üç sütunlu ızgarada; fotoğraflar bir şerit gibi gerilip bulanıklaşmaz.
  const cols = useDesktop() && !BRAND.id ? 3 : 1;
  // Diğer ofislerin ağda paylaştığı ilanlar ayrı üst sekmede (alt çubuğa değil).
  const tabs = TABS.filter((t) => t !== SHARED || (SHOW_NETWORK && !BRAND.demo && !!me));
  const market = useMarket();
  const navigation = useNavigation();
  // Portföy her açıldığında aktif ilanlarla başlar (alttaki Portföy sekmesine dokununca da).
  const [tab, setTab] = useState<TabName>('Aktif');
  const sharedTab = tab === SHARED;
  useEffect(() => {
    const off = (navigation as unknown as { addListener: (e: string, f: () => void) => () => void }).addListener('tabPress', () => setTab('Aktif'));
    return off;
  }, [navigation]);
  // Panel'deki "Ofis ağı paylaşılan ilanlar" kutusu bu sekmeyi açar.
  const { sekme, t: openedAt } = useLocalSearchParams<{ sekme?: string; t?: string }>();
  useEffect(() => {
    if (sekme === 'paylasilan') { setTab(SHARED); setStatus(''); }
  }, [sekme, openedAt]);
  const [placing, setPlacing] = useState('');
  const { deals } = useAlerts();
  const insets = useSafeAreaInsets();
  const [mapLock, setMapLock] = useState(false);
  const [q, setQ] = useState('');
  const [deal, setDeal] = useState<string>('');
  const [type, setType] = useState<string>('');
  const [city, setCity] = useState<string>('');
  const [dist, setDist] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [rooms, setRooms] = useState<string>('');
  const [pMin, setPMin] = useState('');
  const [pMax, setPMax] = useState('');
  const [m2, setM2] = useState('');
  const [sort, setSort] = useState<(typeof SORTS)[number]>('yeni');
  const [showFilters, setShowFilters] = useState(false);
  const [ada, setAda] = useState('');
  const [parsel, setParsel] = useState('');
  const [view, setView] = useState<'liste' | 'harita'>('liste');
  const [picked, setPicked] = useState<string>('');

  const list = useMemo(() => {
    // Filtredeki Durum seçiliyse o geçerli; değilse üstteki başlık.
    const st = status || (tab === 'Tümü' ? '' : tab);
    const r = filterListings(state.listings, { q, deal, type, city, district: dist, status: st, rooms, priceMin: num(pMin), priceMax: num(pMax), m2Min: num(m2), ada, parsel });
    return r.sort(sort === 'ucuz' ? (a, b) => a.price - b.price : sort === 'pahali' ? (a, b) => b.price - a.price : (a, b) => b.created.localeCompare(a.created));
  }, [state.listings, q, deal, type, city, dist, status, tab, rooms, pMin, pMax, m2, ada, parsel, sort]);
  const tabCount = (t: TabName) => (t === SHARED ? '' : t === 'Tümü' ? state.listings.length : state.listings.filter((l) => l.status === t).length);
  const unplaced = list.filter(needsPlace).length;
  const placeAll = async () => {
    setPlacing(tx('Konumlar aranıyor…'));
    const r = await placeMany(list, market, (id, p) => dispatch({ type: 'setListingPos', id, lat: p.lat, lng: p.lng }), (d, t) => setPlacing(tx('Konumlar aranıyor {0}/{1}…', { 0: d, 1: t })));
    setPlacing(r.found ? tx('{0} ilan adresinden haritaya yerleştirildi. Tam yeri ilanı düzenleyip Konum bölümünden düzeltebilirsiniz.', { 0: r.found }) : tx('Adresler haritada bulunamadı. İlanı düzenleyip Konum bölümünden haritaya dokunarak ekleyebilirsiniz.'));
  };
  const pins = useMemo(
    () => list.flatMap((l) => { const pos = listingPos(l); return pos ? [{ id: l.id, pos, label: l.title, active: l.id === picked, tone: l.status === 'Pasif' || l.status === 'Satıldı' || l.status === 'Kiralandı' ? ('muted' as const) : undefined }] : []; }),
    [list, picked],
  );
  const noPos = list.length - pins.length;
  const pickedListing = list.find((l) => l.id === picked);
  const { il: homeIl } = useHomeIl(state.listings.map((l) => l.city));
  // Filtrede yalnızca portföyde geçen iller; ilçeler seçilen ilin (seçilmemişse çalışılan ilin) ilçeleri.
  const cities = useMemo(() => [...new Set(state.listings.map((l) => canonIl(l.city || homeIl)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr')), [state.listings, homeIl]);
  const districts = useMemo(() => districtOptions(city || homeIl, state.listings, homeIl), [city, homeIl, state.listings]);

  const nFilters = [deal, type, city, dist, status, rooms, pMin || pMax, m2, ada.trim() || parsel.trim()].filter(Boolean).length;
  const clear = () => {
    setDeal(''); setType(''); setCity(''); setDist(''); setStatus(''); setRooms(''); setPMin(''); setPMax(''); setM2(''); setAda(''); setParsel('');
  };
  const activeCount = state.listings.filter((l) => l.status === 'Aktif').length;

  return (
    <View style={ui.screen}>
      <View style={[ui.head, { paddingTop: insets.top + 10 }]}>
        <View style={{ flex: 1 }}>
          <Text style={ui.title}>{tx('Portföy')}</Text>
          <Text style={ui.subtitle}>{state.listings.length} {tx('ilan,')} {activeCount} {tx('aktif')}</Text>
        </View>
        <Button small label={tx('Araçlar')} icon="calc" onPress={() => router.push('/araclar')} />
        <IconButton name="plus" label={tx('Portföy ekle')} color={colors.brick} onPress={() => router.push('/ilan-formu')} />
      </View>
      <FlatList
        key={`cols-${cols}`}
        numColumns={cols}
        columnWrapperStyle={cols > 1 ? { gap: 14 } : undefined}
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
        data={sharedTab ? [] : view === 'harita' ? (pickedListing ? [pickedListing] : []) : list}
        scrollEnabled={(view === 'liste' || !!pickedListing || showFilters) && !mapLock}
        canCancelContentTouches={!mapLock}
        keyExtractor={(l) => l.id}
        renderItem={({ item }) => {
          const card = <ListingCard l={item} deal={plan === 'premium' && deals.get(item.id) ? dealText(deals.get(item.id)!) : undefined} />;
          return cols > 1 ? <View style={{ flex: 1 / cols, maxWidth: `${100 / cols}%` as `${number}%` }}>{card}</View> : card;
        }}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ marginBottom: 12 }}>
            {sharedTab ? null : (
            <View style={s.searchRow}>
              <View style={s.search}>
                <Icon name="search" size={18} color={colors.muted} />
                <TextInput value={q} onChangeText={setQ} placeholder={tx('Başlık, mahalle, mal sahibi')} placeholderTextColor={colors.darkMuted} style={s.searchInput} accessibilityLabel={tx('Ara')} />
              </View>
              <Pressable onPress={() => setShowFilters((v) => !v)} style={[s.filterBtn, (showFilters || nFilters > 0) && { borderColor: colors.ink }]} accessibilityRole="button">
                <Text style={ui.bold}>{tx('Filtre')}{nFilters ? ` (${nFilters})` : ''}</Text>
              </Pressable>
              <Pressable
                onPress={() => { setView((v) => (v === 'liste' ? 'harita' : 'liste')); setPicked(''); }}
                style={[s.filterBtn, view === 'harita' && { borderColor: colors.ink }]}
                accessibilityRole="button"
                accessibilityLabel={view === 'liste' ? tx('Haritada göster') : tx('Liste olarak göster')}
              >
                <Icon name={view === 'liste' ? 'map' : 'dash'} size={20} color={colors.ink} />
              </Pressable>
            </View>
            )}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs} style={{ marginTop: sharedTab ? 0 : 10, marginBottom: 8 }} accessibilityRole="tablist">
              {tabs.map((t) => {
                const on = !status && tab === t;
                return (
                  <Pressable key={t} onPress={() => { setTab(t); setStatus(''); }} style={[s.tab, on && s.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                    <Text style={[s.tabText, on && s.tabTextOn]} numberOfLines={1}>{tx(t)} {tabCount(t)}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {sharedTab ? <SharedWithMe /> : <>
            {showFilters && (
              <View style={{ marginTop: 12 }}>
                <Chips label={tx('İşlem')} options={DEAL_CHOICES} value={deal as never} onChange={setDeal} allowEmpty />
                <Chips label={tx('Tip')} options={LISTING_TYPES} value={type as never} onChange={setType} allowEmpty />
                {cities.length > 1 ? <SearchSelect label={tx('İl')} options={cities} value={city} onChange={(v) => { setCity(v); setDist(''); }} allowEmpty placeholder={tx('Tümü')} /> : null}
                <SearchSelect label={tx('İlçe')} options={districts} value={dist} onChange={setDist} allowEmpty placeholder={tx('Tümü')} />
                <Chips label={tx('Oda')} options={ROOMS} value={rooms as never} onChange={setRooms} allowEmpty />
                <View style={s.two}>
                  <View style={{ flex: 1 }}><Field label={tx('Fiyat en az')} value={pMin} onChangeText={(v) => setPMin(digits(v))} keyboardType="number-pad" placeholder="0" /></View>
                  <View style={{ flex: 1 }}><Field label={tx('Fiyat en çok')} value={pMax} onChangeText={(v) => setPMax(digits(v))} keyboardType="number-pad" placeholder={tx('Sınırsız')} /></View>
                </View>
                <Field label={tx('En az m²')} value={m2} onChangeText={(v) => setM2(digits(v))} keyboardType="number-pad" placeholder={tx('Fark etmez')} />
                <View style={s.two}>
                  <View style={{ flex: 1 }}><Field label={tx('Ada')} value={ada} onChangeText={setAda} placeholder={tx('Örn. 1234')} /></View>
                  <View style={{ flex: 1 }}><Field label={tx('Parsel')} value={parsel} onChangeText={setParsel} placeholder={tx('Örn. 5')} /></View>
                </View>
                <Chips label={tx('Durum')} options={LISTING_STATUS} value={status as never} onChange={setStatus} allowEmpty />
                <Chips label={tx('Sıralama')} options={SORTS} value={sort} onChange={(v) => setSort(v || 'yeni')} labels={SORT_LABELS} />
                {nFilters > 0 && (
                  <Pressable onPress={clear} accessibilityRole="button" style={{ alignSelf: 'flex-start', paddingVertical: 6 }}>
                    <Text style={[ui.bold, { color: colors.brick }]}>{tx('Filtreleri temizle')}</Text>
                  </Pressable>
                )}
              </View>
            )}
            {view === 'harita' && (
              <View style={{ marginTop: 12 }}>
                <ScrollLock.Provider value={setMapLock}>
                  <TileMap pins={pins} height={420} onPinPress={setPicked} fitKey={pins.map((p) => p.id).join(',')} />
                </ScrollLock.Provider>
                <Text style={[ui.meta, { marginTop: 8 }]}>
                  {pins.length ? tx('{0} ilan haritada.', { 0: pins.length }) : tx('Bu ilanların hiçbirinin konumu yok.')}
                  {noPos > 0 ? tx(' {0} ilanın konumu girilmemiş; ilanı düzenleyip Konum bölümünden ekleyebilirsiniz.', { 0: noPos }) : ''}
                  {pins.length > 0 && !pickedListing ? tx(' Ayrıntı için iğneye dokunun.') : ''}
                </Text>
                {unplaced > 0 && !placing.endsWith('…') ? (
                  <Button small icon="map" style={{ alignSelf: 'flex-start', marginTop: 8 }} label={tx('Konumsuz {0} ilanı adresinden yerleştir', { 0: Math.min(unplaced, PLACE_BATCH) })} onPress={placeAll} />
                ) : null}
                {placing ? <Text style={[ui.meta, { marginTop: 6, color: colors.ink }]}>{placing}</Text> : null}
              </View>
            )}
            </>}
          </View>
        }
        ListEmptyComponent={sharedTab || view === 'harita' ? undefined : <Empty text={state.listings.length ? tx('Bu filtrelere uyan ilan yok.') : tx('Henüz portföy yok. Sağ üstteki + ile ekleyin.')} />}
      />
    </View>
  );
}

const s = StyleSheet.create({
  searchRow: { flexDirection: 'row', gap: 8 },
  tabs: { flexDirection: 'row', gap: 6 },
  tab: { minWidth: 64, minHeight: 38, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  tabOn: { backgroundColor: colors.solid, borderColor: colors.solid },
  tabText: { fontFamily: fonts.medium, fontSize: 13, color: colors.ink },
  tabTextOn: { color: '#fff' },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 12, minHeight: 46 },
  searchInput: { flex: 1, fontSize: 16, color: colors.ink, paddingVertical: 10 },
  two: { flexDirection: 'row', gap: 10 },
  filterBtn: { minHeight: 46, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, justifyContent: 'center' },
});
