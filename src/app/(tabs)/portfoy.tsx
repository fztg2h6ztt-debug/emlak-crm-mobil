import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../../components/Icon';
import { TileMap } from '../../components/TileMap';
import { ListingCard } from '../../components/rows';
import { Chips, Empty, Field, IconButton, SearchSelect, st as ui } from '../../components/ui';
import { DEALS, DISTRICTS, LISTING_STATUS, LISTING_TYPES, ROOMS } from '../../data/types';
import { filterListings, withUsed } from '../../lib/office';
import { dealText } from '../../lib/deals';
import { listingPos } from '../../lib/geo';
import { useAlerts } from '../../state/alerts';
import { useStore } from '../../state/Store';
import { colors } from '../../theme';

const digits = (v: string) => v.replace(/\D/g, '');
const num = (v: string) => (v ? Number(v) : undefined);
const SORTS = ['yeni', 'ucuz', 'pahali'] as const;
const SORT_LABELS = { yeni: 'En yeni', ucuz: 'Fiyat artan', pahali: 'Fiyat azalan' };

export default function Portfolio() {
  const { state, plan } = useStore();
  const { deals } = useAlerts();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [deal, setDeal] = useState<string>('');
  const [type, setType] = useState<string>('');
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
    const r = filterListings(state.listings, { q, deal, type, district: dist, status, rooms, priceMin: num(pMin), priceMax: num(pMax), m2Min: num(m2), ada, parsel });
    return r.sort(sort === 'ucuz' ? (a, b) => a.price - b.price : sort === 'pahali' ? (a, b) => b.price - a.price : (a, b) => b.created.localeCompare(a.created));
  }, [state.listings, q, deal, type, dist, status, rooms, pMin, pMax, m2, ada, parsel, sort]);
  const pins = useMemo(
    () => list.flatMap((l) => { const pos = listingPos(l); return pos ? [{ id: l.id, pos, label: l.title, active: l.id === picked, tone: l.status === 'Pasif' || l.status === 'Satıldı' || l.status === 'Kiralandı' ? ('muted' as const) : undefined }] : []; }),
    [list, picked],
  );
  const noPos = list.length - pins.length;
  const pickedListing = list.find((l) => l.id === picked);
  const districts = useMemo(() => withUsed(DISTRICTS, state.listings.map((l) => l.district)), [state.listings]);

  const nFilters = [deal, type, dist, status, rooms, pMin || pMax, m2, ada.trim() || parsel.trim()].filter(Boolean).length;
  const clear = () => {
    setDeal(''); setType(''); setDist(''); setStatus(''); setRooms(''); setPMin(''); setPMax(''); setM2(''); setAda(''); setParsel('');
  };
  const activeCount = state.listings.filter((l) => l.status === 'Aktif').length;

  return (
    <View style={ui.screen}>
      <View style={[ui.head, { paddingTop: insets.top + 10 }]}>
        <View style={{ flex: 1 }}>
          <Text style={ui.title}>Portföy</Text>
          <Text style={ui.subtitle}>{state.listings.length} ilan, {activeCount} aktif</Text>
        </View>
        <IconButton name="calc" label="Kredi ve tapu harcı hesapla" onPress={() => router.push('/hesapla')} />
        <IconButton name="plus" label="Portföy ekle" color={colors.brick} onPress={() => router.push('/ilan-formu')} />
      </View>
      <FlatList
        data={view === 'harita' ? (pickedListing ? [pickedListing] : []) : list}
        scrollEnabled={view === 'liste' || !!pickedListing || showFilters}
        keyExtractor={(l) => l.id}
        renderItem={({ item }) => <ListingCard l={item} deal={plan === 'premium' && deals.get(item.id) ? dealText(deals.get(item.id)!) : undefined} />}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ marginBottom: 12 }}>
            <View style={s.searchRow}>
              <View style={s.search}>
                <Icon name="search" size={18} color={colors.muted} />
                <TextInput value={q} onChangeText={setQ} placeholder="Başlık, mahalle, mal sahibi" placeholderTextColor={colors.darkMuted} style={s.searchInput} accessibilityLabel="Ara" />
              </View>
              <Pressable onPress={() => setShowFilters((v) => !v)} style={[s.filterBtn, (showFilters || nFilters > 0) && { borderColor: colors.ink }]} accessibilityRole="button">
                <Text style={ui.bold}>Filtre{nFilters ? ` (${nFilters})` : ''}</Text>
              </Pressable>
              <Pressable
                onPress={() => { setView((v) => (v === 'liste' ? 'harita' : 'liste')); setPicked(''); }}
                style={[s.filterBtn, view === 'harita' && { borderColor: colors.ink }]}
                accessibilityRole="button"
                accessibilityLabel={view === 'liste' ? 'Haritada göster' : 'Liste olarak göster'}
              >
                <Icon name={view === 'liste' ? 'map' : 'dash'} size={20} color={colors.ink} />
              </Pressable>
            </View>
            {showFilters && (
              <View style={{ marginTop: 12 }}>
                <Chips label="İşlem" options={DEALS} value={deal as never} onChange={setDeal} allowEmpty />
                <Chips label="Tip" options={LISTING_TYPES} value={type as never} onChange={setType} allowEmpty />
                <SearchSelect label="İlçe" options={districts} value={dist} onChange={setDist} allowEmpty placeholder="Tümü" />
                <Chips label="Oda" options={ROOMS} value={rooms as never} onChange={setRooms} allowEmpty />
                <View style={s.two}>
                  <View style={{ flex: 1 }}><Field label="Fiyat en az" value={pMin} onChangeText={(v) => setPMin(digits(v))} keyboardType="number-pad" placeholder="0" /></View>
                  <View style={{ flex: 1 }}><Field label="Fiyat en çok" value={pMax} onChangeText={(v) => setPMax(digits(v))} keyboardType="number-pad" placeholder="Sınırsız" /></View>
                </View>
                <Field label="En az m²" value={m2} onChangeText={(v) => setM2(digits(v))} keyboardType="number-pad" placeholder="Fark etmez" />
                <View style={s.two}>
                  <View style={{ flex: 1 }}><Field label="Ada" value={ada} onChangeText={setAda} placeholder="Örn. 1234" /></View>
                  <View style={{ flex: 1 }}><Field label="Parsel" value={parsel} onChangeText={setParsel} placeholder="Örn. 5" /></View>
                </View>
                <Chips label="Durum" options={LISTING_STATUS} value={status as never} onChange={setStatus} allowEmpty />
                <Chips label="Sıralama" options={SORTS} value={sort} onChange={(v) => setSort(v || 'yeni')} labels={SORT_LABELS} />
                {nFilters > 0 && (
                  <Pressable onPress={clear} accessibilityRole="button" style={{ alignSelf: 'flex-start', paddingVertical: 6 }}>
                    <Text style={[ui.bold, { color: colors.brick }]}>Filtreleri temizle</Text>
                  </Pressable>
                )}
              </View>
            )}
            {view === 'harita' && (
              <View style={{ marginTop: 12 }}>
                <TileMap pins={pins} height={420} onPinPress={setPicked} fitKey={pins.map((p) => p.id).join(',')} />
                <Text style={[ui.meta, { marginTop: 8 }]}>
                  {pins.length ? `${pins.length} ilan haritada.` : 'Bu ilanların hiçbirinin konumu yok.'}
                  {noPos > 0 ? ` ${noPos} ilanın konumu girilmemiş; ilanı düzenleyip Konum bölümünden ekleyebilirsiniz.` : ''}
                  {pins.length > 0 && !pickedListing ? ' Ayrıntı için iğneye dokunun.' : ''}
                </Text>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={view === 'harita' ? undefined : <Empty text={state.listings.length ? 'Bu filtrelere uyan ilan yok.' : 'Henüz portföy yok. Sağ üstteki + ile ekleyin.'} />}
      />
    </View>
  );
}

const s = StyleSheet.create({
  searchRow: { flexDirection: 'row', gap: 8 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 12, minHeight: 46 },
  searchInput: { flex: 1, fontSize: 16, color: colors.ink, paddingVertical: 10 },
  two: { flexDirection: 'row', gap: 10 },
  filterBtn: { minHeight: 46, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, justifyContent: 'center' },
});
