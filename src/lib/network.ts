// Ofisler arası portföy ağı: veri tipleri ve eşleştirme.
// Ağdan yalnızca ilan bilgisi gelir; mal sahibi, tam adres ve müşteri bilgisi sunucudan hiç çıkmaz.
// Eşleştirme telefonda yapılır, kendi müşterilerinizin bilgisi başka ofise gönderilmez.
import type { Client, Currency, Deal, Listing, ListingStatus } from '../data/types';
import { matchScore, MATCH_MIN } from './match';
import { grUnit } from '../data/gr-bolgeler';
import { goldenVisa } from './greece';
import type { Market } from './market';

export interface NetworkListing {
  id: string;
  officeId: string;
  officeName: string;
  officeTel: string;
  title: string;
  deal: Deal;
  type: string;
  price: number;
  currency?: Currency;
  gross?: number;
  net?: number;
  rooms: string;
  floor: string;
  age?: number;
  heat: string;
  city: string;
  district: string;
  hood: string;
  status: ListingStatus;
  photos: string[];
  created: string;
}

export interface NetworkOffice {
  id: string;
  name: string;
  tel: string;
  since?: string;
  shared: number;
}

export type RequestStatus = 'Bekliyor' | 'Kabul' | 'Ret' | 'İptal';

export interface NetworkRequest {
  id: string;
  listingId: string;
  listingTitle: string;
  /** true: başka ofis bizim ilanımız için yazdı. */
  incoming: boolean;
  otherOffice: string;
  otherTel: string;
  otherAgent: string;
  sharePct: number;
  message: string;
  reply: string;
  status: RequestStatus;
  createdAt: string;
  answeredAt?: string;
}

const str = (v: unknown) => (v == null ? '' : String(v));
const num = (v: unknown) => (v == null || v === '' ? undefined : Number(v));

export function rowToNetworkListing(r: Record<string, unknown>): NetworkListing {
  return {
    id: str(r.id),
    officeId: str(r.office_id),
    officeName: str(r.office_name),
    officeTel: str(r.office_tel),
    title: str(r.title),
    deal: str(r.deal) as Deal,
    type: str(r.type),
    price: Number(r.price) || 0,
    currency: (r.currency ? str(r.currency) : undefined) as Currency | undefined,
    gross: num(r.gross),
    net: num(r.net),
    rooms: str(r.rooms),
    floor: str(r.floor),
    age: num(r.age),
    heat: str(r.heat),
    city: str(r.city),
    district: str(r.district),
    hood: str(r.hood),
    status: str(r.status) as ListingStatus,
    photos: Array.isArray(r.photos) ? r.photos.map(String).filter((u) => /^https:\/\//i.test(u)) : [],
    created: str(r.created).slice(0, 10),
  };
}

export function rowToNetworkOffice(r: Record<string, unknown>): NetworkOffice {
  return { id: str(r.id), name: str(r.name), tel: str(r.tel), since: r.since ? str(r.since) : undefined, shared: Number(r.shared) || 0 };
}

export function rowToNetworkRequest(r: Record<string, unknown>): NetworkRequest {
  return {
    id: str(r.id),
    listingId: str(r.listing_id),
    listingTitle: str(r.listing_title),
    incoming: !!r.incoming,
    otherOffice: str(r.other_office),
    otherTel: str(r.other_tel),
    otherAgent: str(r.other_agent),
    sharePct: Number(r.share_pct) || 0,
    message: str(r.message),
    reply: str(r.reply),
    status: str(r.status) as RequestStatus,
    createdAt: str(r.created_at),
    answeredAt: r.answered_at ? str(r.answered_at) : undefined,
  };
}

/** Eşleştirme için ağ ilanını yerel ilan biçimine çevirir; mal sahibi alanları boş kalır. */
export const asListing = (n: NetworkListing): Listing => ({
  id: n.id, title: n.title, deal: n.deal, type: n.type, price: n.price, currency: n.currency, gross: n.gross, net: n.net,
  rooms: n.rooms, floor: n.floor, age: n.age, heat: n.heat, city: n.city, district: n.district, hood: n.hood,
  owner: '', ownerTel: '', status: n.status, desc: '', photo: n.photos[0] ?? '', photos: n.photos, created: n.created,
});

export interface NetworkMatch {
  client: Client;
  listing: NetworkListing;
  score: number;
}

/** Bir müşteriye uyan ağ ilanları, en uygunu önce. */
export function networkMatchesForClient(c: Client, list: NetworkListing[]): NetworkMatch[] {
  return list
    .map((n) => ({ client: c, listing: n, score: matchScore(c, asListing(n)) }))
    .filter((m) => m.score >= MATCH_MIN)
    .sort((a, b) => b.score - a.score);
}

/** Bir ağ ilanına uyan kendi müşterilerimiz. */
export function clientsForNetworkListing(n: NetworkListing, clients: Client[]): NetworkMatch[] {
  const l = asListing(n);
  return clients
    .map((c) => ({ client: c, listing: n, score: matchScore(c, l) }))
    .filter((m) => m.score >= MATCH_MIN)
    .sort((a, b) => b.score - a.score);
}

/** Talep mesajında müşteri adı ya da telefonu varsa uyarmak için: 10–11 haneli numara ya da kayıtlı müşteri adı. */
export function messageLeaks(text: string, clients: Client[]): string {
  if (/(\+?90[\s-]?)?0?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/.test(text)) return 'Mesajda telefon numarası var.';
  const low = text.toLocaleLowerCase('tr');
  const hit = clients.find((c) => {
    const n = c.name.trim().toLocaleLowerCase('tr');
    return n.length >= 5 && low.includes(n);
  });
  return hit ? 'Mesajda müşterinizin adı geçiyor.' : '';
}

/** Ortak satış payı: 1 ile 100 arasında, en çok iki ondalık. */
export function parseShare(s: string): number | null {
  const n = Number(s.replace(',', '.').replace(/[^\d.]/g, ''));
  if (!Number.isFinite(n) || n <= 0 || n > 100) return null;
  return Math.round(n * 100) / 100;
}

/** İlanın hangi ülkede olduğu: şehir Yunanistan'ın bölge birimlerinden biriyse GR, yoksa TR. */
export function networkMarket(n: Pick<NetworkListing, 'city'>): Market {
  return grUnit(n.city ?? '') ? 'GR' : 'TR';
}

/** Ağdaki Yunanistan ilanı Golden Visa'ya uygun görünüyor mu? Türkiye ilanı için null. */
export function networkGoldenVisa(n: Pick<NetworkListing, 'city' | 'deal' | 'price' | 'currency' | 'gross' | 'net'>): boolean | null {
  if (networkMarket(n) !== 'GR') return null;
  return goldenVisa({
    status: n.deal,
    city: n.city,
    priceEur: n.currency === 'EUR' ? n.price : null,
    area: Math.max(n.gross ?? 0, n.net ?? 0),
  }).eligible;
}
