import type { Client, Listing } from '../src/data/types';
import { geocodeQuery } from '../src/lib/geo';
import { buildMapGroups, groupLabel, missingQueries, type GeoCache } from '../src/lib/mapLayer';
import type { NetworkListing } from '../src/lib/network';

const L = (o: Partial<Listing>): Listing => ({
  id: 'l', title: 'İlan', deal: 'Satılık', type: 'Daire', price: 5_000_000, rooms: '3+1', floor: '', heat: '', city: 'İstanbul', district: 'Kadıköy',
  hood: 'Moda', owner: '', ownerTel: '', status: 'Aktif', desc: '', photo: '', created: '2026-12-01', ...o,
});
const N = (o: Partial<NetworkListing>): NetworkListing => ({
  id: 'n', officeId: 'o2', officeName: 'Deniz Emlak', officeTel: '05321112233', title: 'Ağ ilanı', deal: 'Satılık', type: 'Daire', price: 5_200_000,
  rooms: '3+1', floor: '', heat: '', city: 'İstanbul', district: 'Kadıköy', hood: 'Moda', status: 'Aktif', photos: [], created: '2026-12-01', ...o,
});
const C = (o: Partial<Client>): Client => ({
  id: 'c', name: 'Ayşe', tel: '', kind: 'Alıcı', heat: 'Sıcak', type: 'Daire', rooms: '3+1', district: 'Kadıköy', budMin: 4_000_000, budMax: 6_000_000,
  note: '', created: '2026-12-01', last: '2026-12-01', ...o,
});

const moda = geocodeQuery({ hood: 'Moda', district: 'Kadıköy', city: 'İstanbul' });
const cache: GeoCache = { [moda]: { lat: 40.98, lng: 29.03 } };

describe('portföy haritası', () => {
  const own = [L({ id: 'a', lat: 40.99, lng: 29.02 }), L({ id: 'b' }), L({ id: 'x', status: 'Satıldı' }), L({ id: 'y', hood: '', district: '' , city: ''})];
  const net = [N({ id: 'n1' }), N({ id: 'n2', hood: 'Fenerbahçe', price: 99_000_000 }), N({ id: 'n3', status: 'Pasif' })];
  const clients = [C({ id: '1' })];

  it('eksik mahalle sorgularını tekrarsız çıkarır, tam konumlu ilanı sormaz', () => {
    const q = missingQueries(own, net, {});
    expect(q).toContain(moda);
    expect(q.filter((x) => x === moda)).toHaveLength(1);
    expect(q.some((x) => x.startsWith('Fenerbahçe'))).toBe(true);
    expect(missingQueries(own, net, cache).includes(moda)).toBe(false);
  });

  it('kendi ilanını tam yerinde, ağ ilanını mahallede yaklaşık gösterir ve aynı mahalleyi toplar', () => {
    const { groups, unplaced } = buildMapGroups(own, net, clients, 'hepsi', cache);
    const exact = groups.find((g) => g.id === 'own:a')!;
    expect(exact.approx).toBe(false);
    const area = groups.find((g) => g.id === `area:${moda}`)!;
    expect(area.approx).toBe(true);
    expect(area.kind).toBe('mixed');
    expect(area.items.map((i) => i.id)).toEqual(['b', 'n1']);
    expect(area.matches).toBe(2);
    expect(groups.some((g) => g.items.some((i) => i.id === 'x' || i.id === 'n3'))).toBe(false);
    expect(unplaced).toBe(2); // konumu bulunmamış Fenerbahçe ve adresi olmayan ilan
    expect(groupLabel(area)).toBe('Moda, Kadıköy: 1 kendi ilanı, 1 ağ ilanı (yaklaşık)');
  });

  it('süzgeçler: kendi, ağ ve müşteriye uyanlar', () => {
    const ids = (f: 'benim' | 'ag' | 'eslesen') => buildMapGroups(own, net, clients, f, cache).groups.flatMap((g) => g.items.map((i) => i.id)).sort();
    expect(ids('benim')).toEqual(['a', 'b']);
    expect(ids('ag')).toEqual(['n1']);
    expect(ids('eslesen')).toEqual(['a', 'b', 'n1']);
    const far = buildMapGroups(own, net, [C({ district: 'Beşiktaş', budMax: 1_000_000, budMin: 0, type: 'Villa', rooms: '5+1' })], 'eslesen', cache);
    expect(far.groups).toHaveLength(0);
  });

  it('ağ ilanında ofis adı ve telefonu taşınır, adres taşınmaz', () => {
    const g = buildMapGroups([], net, clients, 'ag', cache).groups[0];
    expect(g.kind).toBe('net');
    expect(g.items[0]).toMatchObject({ officeName: 'Deniz Emlak', officeTel: '05321112233', place: 'Moda, Kadıköy' });
  });
});
