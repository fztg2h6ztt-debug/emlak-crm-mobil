// İlan ayrıntısındaki konum, tapu ve araçlar bölümü: harita, TKGM Parsel Sorgu, emsal analizi,
// kredi ve tapu harcı hesabı, yer gösterme belgesi.
import { router } from 'expo-router';
import { Linking, StyleSheet, Text, View } from 'react-native';

import type { Listing } from '../data/types';
import { directionsLink, listingPos, osmLink } from '../lib/geo';
import { canUse, type Plan } from '../lib/plan';
import { SHOW_PAID } from '../lib/storeRules';
import { TileMap } from './TileMap';
import { Button, Card, Section, st as ui } from './ui';
import { tx } from '../lib/i18n';

export function ListingTools({ l, plan }: { l: Listing; plan: Plan }) {
  const pos = listingPos(l);
  const tapu = [l.ada ? `Ada ${l.ada}` : '', l.parsel ? `Parsel ${l.parsel}` : ''].filter(Boolean).join(' · ');
  const calc = (tab: 'kredi' | 'tapu') =>
    router.push({ pathname: '/hesapla', params: { tab, price: String(l.closedPrice || l.price || ''), cur: l.currency || 'TRY', title: l.title } });

  return (
    <>
      <Section title={tx('Konum ve tapu')}>
        <Card>
          {pos ? (
            <>
              <TileMap pins={[{ id: l.id, pos, label: l.title, active: true }]} height={200} fitKey={`${pos.lat},${pos.lng}`} initialZoom={16} />
              <View style={s.row}>
                <Button small label={tx('Haritada aç')} icon="map" onPress={() => Linking.openURL(osmLink(pos))} style={{ flex: 1 }} />
                <Button small label={tx('Yol tarifi')} icon="pin" onPress={() => Linking.openURL(directionsLink(pos))} style={{ flex: 1 }} />
              </View>
            </>
          ) : (
            <Text style={ui.meta}>{tx('Konum girilmemiş. Düzenle\'den haritaya dokunarak ya da adresten bularak ekleyebilirsiniz.')}</Text>
          )}
          <View style={[s.tapu, pos && { marginTop: 12 }]}>
            <View style={{ flex: 1 }}>
              <Text style={ui.meta}>{tx('Tapu')}</Text>
              <Text style={[ui.bold, { fontSize: 15 }]}>{tapu || tx('Ada ve parsel girilmemiş')}</Text>
            </View>
            <Button small label={tx('Parsel sorgula')} icon="link" onPress={() => router.push({ pathname: '/tapu', params: { listingId: l.id } })} />
          </View>
          {tapu ? <Text style={[ui.meta, { marginTop: 6 }]}>{tx('Tapu sekmesinde bilgiler hazır gelir; kopyalayıp TKGM Parsel Sorgu\'da arayabilirsiniz.')}</Text> : null}
        </Card>
      </Section>

      <Section title={tx('Araçlar')}>
        <View style={s.grid}>
          {SHOW_PAID || canUse('emsal', plan) ? (
            <Button label={canUse('emsal', plan) ? tx('Emsal analizi') : tx('Emsal analizi ★')} icon="chart" onPress={() => router.push(`/emsal/${l.id}`)} style={s.cell} />
          ) : null}
          <Button label={tx('Yer gösterme belgesi')} icon="doc" onPress={() => router.push({ pathname: '/belge', params: { kind: 'gosterme', listingId: l.id } })} style={s.cell} />
          {l.deal === 'Satılık' ? <Button label={tx('Kredi hesapla')} icon="calc" onPress={() => calc('kredi')} style={s.cell} /> : null}
          {l.deal === 'Satılık' ? <Button label={tx('Tapu harcı')} icon="calc" onPress={() => calc('tapu')} style={s.cell} /> : null}
          <Button label={tx('Sözleşme hazırla')} icon="doc" onPress={() => router.push({ pathname: '/sozlesmeler', params: { listingId: l.id } })} style={s.cell} />
          <Button label={tx('Fotoğrafa çiz')} icon="edit" onPress={() => router.push({ pathname: '/cizim', params: { listingId: l.id } })} style={s.cell} />
          {l.deal === 'Satılık' ? <Button label={tx('Geri dönüş')} icon="calc" onPress={() => router.push({ pathname: '/hesapla', params: { tab: 'getiri', price: String(l.price || ''), cur: l.currency || 'TRY', title: l.title } })} style={s.cell} /> : null}
        </View>
      </Section>
    </>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginTop: 10 },
  tapu: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { flexGrow: 1, flexBasis: '45%' },
});
