// Portföy haritası: kendi ofisimizin ve ofis ağındaki diğer ofislerin açık ilanları konum iğnesi olarak.
// Kendi ilanlarımız kırmızı, ağ ilanları mavi; ikisi aynı mahalledeyse koyu iğne.
// Ağ ilanlarının tam adresi paylaşılmaz, mahalle merkezinde yaklaşık gösterilir.
// Mahalle konumları OpenStreetMap'ten saniyede en fazla bir sorguyla bulunur ve bu telefonda saklanır.
// Telefon uygulamasında ofis ağı gizli olduğu için yalnızca kendi portföyümüz görünür.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BRAND } from '../brand';
import { call, whatsapp } from '../components/contact';
import { Button, Card, Chips, Pill, Screen } from '../components/ui';
import { TileMap, type MapPin } from '../components/TileMap';
import { money } from '../lib/format';
import { geocode } from '../lib/geo';
import { buildMapGroups, groupLabel, missingQueries, type GeoCache, type MapFilter, type MapItem } from '../lib/mapLayer';
import { SHOW_NETWORK, SHOW_PAID } from '../lib/storeRules';
import { useNetwork } from '../state/network';
import { usePref } from '../state/prefs';
import { useStore } from '../state/Store';
import { colors, fonts } from '../theme';
import { tx } from '../lib/i18n';

const NET_COLOR = '#2F7DE1';
const MAX_LOOKUPS = 40;

/**
 * Eksik mahalle konumlarını sırayla bulur ve bu telefonda saklar.
 * Nominatim kuralı gereği iki sorgu arasında en az 1,1 sn beklenir; bir açılışta en fazla 40 sorgu yapılır.
 */
function useAreaCache(own: Parameters<typeof missingQueries>[0], net: Parameters<typeof missingQueries>[1]) {
  const [cache, setCache, ready] = usePref<GeoCache>('geo-area-cache-v1', {});
  const todo = useMemo(() => (ready ? missingQueries(own, net, cache) : []), [own, net, cache, ready]);
  const [busy, setBusy] = useState(false);
  const count = useRef(0);
  const last = useRef(0);
  const running = useRef(false);
  const next = todo[0];
  useEffect(() => {
    if (!next || running.current || count.current >= MAX_LOOKUPS) {
      setBusy(!!next && running.current);
      return;
    }
    running.current = true;
    setBusy(true);
    count.current++;
    const wait = Math.max(0, last.current + 1100 - Date.now());
    let fired = false;
    const t = setTimeout(async () => {
      fired = true;
      last.current = Date.now();
      let p = null;
      try {
        p = await geocode(next);
      } catch {
        p = null;
      }
      running.current = false;
      setCache((old) => ({ ...old, [next]: p }));
    }, wait);
    return () => {
      if (fired) return;
      clearTimeout(t);
      running.current = false;
      count.current--;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [next]);
  return { cache, busy: busy && !!next };
}

export default function PortfolioMap() {
  const { state } = useStore();
  const showNet = SHOW_NETWORK && !BRAND.demo;
  const net = useNetwork();
  const netOn = showNet && net.allowed && !!net.settings?.optin;
  const netListings = netOn ? net.listings : [];

  const filters: MapFilter[] = netOn ? ['hepsi', 'benim', 'ag', 'eslesen'] : ['hepsi', 'eslesen'];
  const { f } = useLocalSearchParams<{ f?: string }>();
  const [filter, setFilter] = useState<MapFilter>(f === 'eslesen' ? 'eslesen' : 'hepsi');
  const [picked, setPicked] = useState('');

  const { cache, busy } = useAreaCache(state.listings, netListings);

  const { groups, unplaced } = useMemo(
    () => buildMapGroups(state.listings, netListings, state.clients, filter, cache),
    [state.listings, netListings, state.clients, filter, cache],
  );
  const pins: MapPin[] = groups.map((g) => ({
    id: g.id,
    pos: g.pos,
    label: groupLabel(g),
    count: g.items.length,
    active: g.id === picked,
    color: g.kind === 'net' ? NET_COLOR : g.kind === 'mixed' ? colors.ink : colors.brick,
  }));
  const sel = groups.find((g) => g.id === picked);
  const own = groups.reduce((n, g) => n + g.items.filter((i) => i.kind === 'own').length, 0);
  const others = groups.reduce((n, g) => n + g.items.filter((i) => i.kind === 'net').length, 0);

  return (
    <Screen back title={tx('Harita')} subtitle={netOn ? tx('{0} kendi, {1} ağ ilanı', { 0: own, 1: others }) : tx('{0} ilan', { 0: own })}>
      <Chips
        options={filters}
        value={filter}
        onChange={(v) => { setFilter((v || 'hepsi') as MapFilter); setPicked(''); }}
        labels={{ hepsi: 'Hepsi', benim: 'Kendi portföyüm', ag: 'Diğer ofisler', eslesen: 'Müşterime uyanlar' }}
      />

      <TileMap pins={pins} height={420} onPinPress={setPicked} fitKey={`${filter}:${groups.length}`} />

      <View style={s.legend}>
        <Dot color={colors.brick} label={tx('Kendi portföyüm')} />
        {netOn ? <Dot color={NET_COLOR} label={tx('Diğer ofisler')} /> : null}
        {netOn ? <Dot color={colors.ink} label={tx('İkisi aynı yerde')} /> : null}
      </View>

      <Text style={s.hint}>
        {pins.length ? tx('Ayrıntı için iğneye dokunun. ') : tx('Haritada gösterilecek ilan yok. ')}
        {netOn ? tx('Diğer ofislerin ilanları mahalle merkezinde, yaklaşık gösterilir. ') : ''}
        {busy ? tx('Mahalle konumları bulunuyor… ') : ''}
        {unplaced ? tx('{0} ilanın mahallesi bulunamadı, haritada yok.', { 0: unplaced }) : ''}
      </Text>

      {sel ? (
        <Card>
          <Text style={s.selTitle}>{groupLabel(sel)}</Text>
          {sel.items.map((i) => <ItemRow key={`${i.kind}:${i.id}`} i={i} />)}
        </Card>
      ) : null}

      {showNet && !netOn ? (
        <Card>
          <Text style={s.selTitle}>{tx('Diğer ofislerin portföyü')}</Text>
          <Text style={s.hint}>
            {!net.allowed
              ? tx('Ofis ağındaki diğer ofislerin ilanları Premium üyelikte bu haritada görünür.')
              : tx('Ofis ağına katılınca diğer ofislerin paylaştığı ilanlar da bu haritada görünür.')}
          </Text>
          {!net.allowed ? (
            SHOW_PAID ? <Button small label={tx('Premium\'a bak')} onPress={() => router.push('/premium')} style={{ marginTop: 8 }} /> : null
          ) : (
            <Button small label={tx('Ofis ağı')} icon="link" onPress={() => router.push('/ag')} style={{ marginTop: 8 }} />
          )}
        </Card>
      ) : null}
    </Screen>
  );
}

function Dot({ color, label }: { color: string; label: string }) {
  return (
    <View style={s.dotRow}>
      <View style={[s.dot, { backgroundColor: color }]} />
      <Text style={s.dotText}>{label}</Text>
    </View>
  );
}

function ItemRow({ i }: { i: MapItem }) {
  const facts = [i.deal, i.type, i.rooms].filter(Boolean).join(' · ');
  return (
    <View style={s.row}>
      <View style={s.rowHead}>
        <View style={[s.dot, { backgroundColor: i.kind === 'net' ? NET_COLOR : colors.brick, marginTop: 5 }]} />
        <View style={{ flex: 1 }}>
          <Text style={s.rowTitle} numberOfLines={2}>{i.title}</Text>
          <Text style={s.rowSub}>{[money(i.price, i.currency), facts].filter(Boolean).join(' · ')}</Text>
          {i.kind === 'net' ? <Text style={s.rowSub}>{i.officeName}</Text> : null}
        </View>
        {i.matches ? <Pill label={tx('{0} müşteriye uygun', { 0: i.matches })} /> : null}
      </View>
      <View style={s.btns}>
        {i.kind === 'own' ? (
          <>
            <Button small label={tx('İlanı aç')} style={{ flex: 1 }} onPress={() => router.push(`/portfoy/${i.id}`)} />
            {i.matches ? <Button small label={tx('Eşleşmeler')} icon="star" style={{ flex: 1 }} onPress={() => router.push('/eslesme')} /> : null}
          </>
        ) : (
          <>
            {i.officeTel ? <Button small label={tx('Ara')} icon="phone" style={{ flex: 1 }} onPress={() => call(i.officeTel!)} /> : null}
            {i.officeTel ? (
              <Button small label={tx('WhatsApp')} icon="chat" style={{ flex: 1 }} onPress={() => whatsapp(i.officeTel!, `Merhaba, ofisler arası ağda paylaştığınız "${i.title}" ilanı hakkında yazıyorum.`)} />
            ) : null}
            <Button small label={tx('Ofis ağı')} icon="link" style={{ flex: 1 }} onPress={() => router.push('/ag')} />
          </>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  hint: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted, marginTop: 8, marginBottom: 10 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 10 },
  dotRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: '#fff' },
  dotText: { fontSize: 13, color: colors.ink, fontFamily: fonts.regular },
  selTitle: { fontSize: 15, color: colors.ink, fontFamily: fonts.bold, marginBottom: 6 },
  row: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line },
  rowHead: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  rowTitle: { fontSize: 14, color: colors.ink, fontFamily: fonts.bold },
  rowSub: { fontSize: 13, color: colors.muted, fontFamily: fonts.regular, marginTop: 2 },
  btns: { flexDirection: 'row', gap: 8, marginTop: 8 },
});
