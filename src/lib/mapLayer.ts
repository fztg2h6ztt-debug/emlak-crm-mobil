// Portföy haritası: kendi ilanlarımız ve ofis ağındaki ilanlar aynı haritada.
// Kendi ilanımızın kayıtlı konumu varsa tam yerinde gösterilir.
// Ağdaki ilanların tam adresi sunucudan hiç gelmez; bu yüzden mahalle merkezinde, yaklaşık gösterilir.
// Konumu olmayan kendi ilanlarımız da mahalle merkezine düşer. Aynı mahalledeki ilanlar tek iğnede toplanır.
import type { Client, Listing } from '../data/types';
import { geocodeQuery, listingPos, type LatLng } from './geo';
import { matchesForListing } from './match';
import { clientsForNetworkListing, type NetworkListing } from './network';
import { dealLabel } from './features';

export type MapFilter = 'hepsi' | 'benim' | 'ag' | 'eslesen';
export type GeoCache = Record<string, LatLng | null>;

export interface MapItem {
  kind: 'own' | 'net';
  id: string;
  title: string;
  price: number;
  currency?: string;
  deal: string;
  type: string;
  rooms: string;
  place: string;
  /** Bu ilana uyan kendi müşterilerimizin sayısı. */
  matches: number;
  officeName?: string;
  officeTel?: string;
}

export interface MapGroup {
  id: string;
  pos: LatLng;
  /** true: mahalle merkezi, tam konum değil. */
  approx: boolean;
  kind: 'own' | 'net' | 'mixed';
  items: MapItem[];
  matches: number;
}

export const isOpen = (status: string) => status === 'Aktif' || status === 'Opsiyonlu';

const place = (l: { hood?: string; district?: string; city?: string }) =>
  [l.hood, l.district].map((s) => (s || '').trim()).filter(Boolean).join(', ') || (l.city || '').trim();

/** Haritanın konum bulması gereken mahalle sorguları (önbellekte olmayanlar). */
export function missingQueries(own: Listing[], net: NetworkListing[], cache: GeoCache): string[] {
  const out = new Set<string>();
  for (const l of own) if (isOpen(l.status) && !listingPos(l) && (l.hood || l.district)) out.add(geocodeQuery(l));
  for (const n of net) if (isOpen(n.status) && (n.hood || n.district)) out.add(geocodeQuery(n));
  return [...out].filter((q) => !(q in cache));
}

export function buildMapGroups(own: Listing[], net: NetworkListing[], clients: Client[], filter: MapFilter, cache: GeoCache) {
  const groups = new Map<string, MapGroup>();
  let unplaced = 0;
  const add = (key: string, pos: LatLng, approx: boolean, item: MapItem) => {
    const g = groups.get(key) ?? { id: key, pos, approx, kind: item.kind, items: [], matches: 0 };
    if (g.kind !== item.kind) g.kind = 'mixed';
    g.items.push(item);
    g.matches += item.matches;
    groups.set(key, g);
  };

  if (filter !== 'ag') {
    for (const l of own) {
      if (!isOpen(l.status)) continue;
      const matches = matchesForListing(l, clients).length;
      if (filter === 'eslesen' && !matches) continue;
      const item: MapItem = { kind: 'own', id: l.id, title: l.title, price: l.price, currency: l.currency, deal: dealLabel(l), type: l.type, rooms: l.rooms, place: place(l), matches };
      const exact = listingPos(l);
      if (exact) { add(`own:${l.id}`, exact, false, item); continue; }
      const q = geocodeQuery(l);
      const p = l.hood || l.district ? cache[q] : null;
      if (p) add(`area:${q}`, p, true, item);
      else unplaced++;
    }
  }
  if (filter !== 'benim') {
    for (const n of net) {
      if (!isOpen(n.status)) continue;
      const matches = clientsForNetworkListing(n, clients).length;
      if (filter === 'eslesen' && !matches) continue;
      const item: MapItem = {
        kind: 'net', id: n.id, title: n.title, price: n.price, currency: n.currency, deal: n.deal, type: n.type, rooms: n.rooms,
        place: place(n), matches, officeName: n.officeName, officeTel: n.officeTel,
      };
      const q = geocodeQuery(n);
      const p = n.hood || n.district ? cache[q] : null;
      if (p) add(`area:${q}`, p, true, item);
      else unplaced++;
    }
  }
  const list = [...groups.values()];
  for (const g of list) g.items.sort((a, b) => (a.kind === b.kind ? b.matches - a.matches : a.kind === 'own' ? -1 : 1));
  return { groups: list, unplaced };
}

export const groupLabel = (g: MapGroup) => {
  const own = g.items.filter((i) => i.kind === 'own').length;
  const net = g.items.length - own;
  const parts = [own ? `${own} kendi ilanı` : '', net ? `${net} ağ ilanı` : ''].filter(Boolean).join(', ');
  return `${g.items[0]?.place || 'Konum'}: ${parts}${g.approx ? ' (yaklaşık)' : ''}`;
};
