// Fırsat portföy: ofisin kendi kayıtlarındaki benzer ilanların m² fiyatına göre belirgin ucuz olanlar.
// Dışarıdan ilan çekilmez; karşılaştırma yalnızca ofise girilmiş (satılmış olanlar dahil) ilanlarla yapılır.
import type { Listing } from '../data/types';
import { convert, type Rates } from './fx';

/** Benzerlerin ortanca m² fiyatının en çok bu oranı: %15 ve daha ucuz olan fırsat sayılır. */
export const DEAL_RATIO = 0.85;
/** Karşılaştırma için en az bu kadar benzer ilan gerekir. */
export const DEAL_MIN_PEERS = 3;

export interface DealInfo {
  listingId: string;
  /** İlanın m² fiyatı, TL. */
  unit: number;
  /** Benzerlerin ortanca m² fiyatı, TL. */
  median: number;
  /** Ortancanın yüzde kaç altında (ör. 18). */
  below: number;
  peers: number;
  /** Karşılaştırmanın yapıldığı yer: ilçe ya da şehir adı. */
  area: string;
}

const isOpen = (l: Listing) => l.status === 'Aktif' || l.status === 'Opsiyonlu';
const isClosed = (l: Listing) => l.status === 'Satıldı' || l.status === 'Kiralandı';

/** İlanın TL cinsinden m² fiyatı; m² ya da kur yoksa undefined. Kapanmış ilanda gerçekleşen bedel kullanılır. */
export function unitPrice(l: Listing, r: Rates | null | undefined): number | undefined {
  const m2 = l.net || l.gross;
  const p = isClosed(l) && l.closedPrice ? l.closedPrice : l.price;
  if (!m2 || !p) return undefined;
  const tl = convert(p, l.currency, 'TRY', (l.currency || 'TRY') === 'TRY' ? { date: '', perTry: { TRY: 1 }, fetchedAt: 0 } : r);
  return tl ? tl / m2 : undefined;
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Fırsat ilanlar, ilan kimliğine göre. Pasif ilanlar karşılaştırmaya girmez. */
export function findDeals(listings: Listing[], r: Rates | null | undefined): Map<string, DealInfo> {
  const priced = listings
    .filter((l) => l.status !== 'Pasif')
    .map((l) => ({ l, u: unitPrice(l, r) }))
    .filter((x): x is { l: Listing; u: number } => x.u != null);
  const out = new Map<string, DealInfo>();
  for (const { l, u } of priced) {
    if (!isOpen(l)) continue;
    const like = priced.filter((x) => x.l.id !== l.id && x.l.deal === l.deal && x.l.type === l.type && (x.l.city || '') === (l.city || ''));
    let peers = like.filter((x) => x.l.district === l.district);
    let area = l.district;
    if (peers.length < DEAL_MIN_PEERS) {
      peers = like;
      area = l.city || 'şehir';
    }
    if (peers.length < DEAL_MIN_PEERS) continue;
    const md = median(peers.map((x) => x.u));
    if (u <= md * DEAL_RATIO) {
      out.set(l.id, { listingId: l.id, unit: Math.round(u), median: Math.round(md), below: Math.round((1 - u / md) * 100), peers: peers.length, area });
    }
  }
  return out;
}

export const dealText = (d: DealInfo) => `${d.area} ortalamasının %${d.below} altında`;
