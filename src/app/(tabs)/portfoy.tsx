import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../../components/Icon';
import { ListingCard } from '../../components/rows';
import { Chips, Empty, IconButton, SearchSelect, st as ui } from '../../components/ui';
import { DEALS, DISTRICTS, LISTING_STATUS, LISTING_TYPES } from '../../data/types';
import { lower } from '../../lib/format';
import { useStore } from '../../state/Store';
import { colors } from '../../theme';

const SORTS = ['yeni', 'ucuz', 'pahali'] as const;
const SORT_LABELS = { yeni: 'En yeni', ucuz: 'Fiyat artan', pahali: 'Fiyat azalan' };

export default function Portfolio() {
  const { state } = useStore();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [deal, setDeal] = useState<string>('');
  const [type, setType] = useState<string>('');
  const [dist, setDist] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [sort, setSort] = useState<(typeof SORTS)[number]>('yeni');
  const [showFilters, setShowFilters] = useState(false);

  const list = useMemo(() => {
    const k = lower(q.trim());
    const r = state.listings.filter(
      (l) =>
        (!deal || l.deal === deal) && (!type || l.type === type) && (!dist || l.district === dist) && (!status || l.status === status) &&
        (!k || lower([l.title, l.hood, l.district, l.owner].join(' ')).includes(k)),
    );
    return r.sort(sort === 'ucuz' ? (a, b) => a.price - b.price : sort === 'pahali' ? (a, b) => b.price - a.price : (a, b) => b.created.localeCompare(a.created));
  }, [state.listings, q, deal, type, dist, status, sort]);

  const nFilters = [deal, type, dist, status].filter(Boolean).length;
  const activeCount = state.listings.filter((l) => l.status === 'Aktif').length;

  return (
    <View style={ui.screen}>
      <View style={[ui.head, { paddingTop: insets.top + 10 }]}>
        <View style={{ flex: 1 }}>
          <Text style={ui.title}>Portföy</Text>
          <Text style={ui.subtitle}>{state.listings.length} ilan, {activeCount} aktif</Text>
        </View>
        <IconButton name="plus" label="Portföy ekle" color={colors.brick} onPress={() => router.push('/ilan-formu')} />
      </View>
      <FlatList
        data={list}
        keyExtractor={(l) => l.id}
        renderItem={({ item }) => <ListingCard l={item} />}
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
            </View>
            {showFilters && (
              <View style={{ marginTop: 12 }}>
                <Chips label="İşlem" options={DEALS} value={deal as never} onChange={setDeal} allowEmpty />
                <Chips label="Tip" options={LISTING_TYPES} value={type as never} onChange={setType} allowEmpty />
                <SearchSelect label="İlçe" options={DISTRICTS} value={dist} onChange={setDist} allowEmpty placeholder="Tümü" />
                <Chips label="Durum" options={LISTING_STATUS} value={status as never} onChange={setStatus} allowEmpty />
                <Chips label="Sıralama" options={SORTS} value={sort} onChange={(v) => setSort(v || 'yeni')} labels={SORT_LABELS} />
              </View>
            )}
          </View>
        }
        ListEmptyComponent={<Empty text={state.listings.length ? 'Bu filtrelere uyan ilan yok.' : 'Henüz portföy yok. Sağ üstteki + ile ekleyin.'} />}
      />
    </View>
  );
}

const s = StyleSheet.create({
  searchRow: { flexDirection: 'row', gap: 8 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 12, minHeight: 46 },
  searchInput: { flex: 1, fontSize: 16, color: colors.ink, paddingVertical: 10 },
  filterBtn: { minHeight: 46, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, justifyContent: 'center' },
});
