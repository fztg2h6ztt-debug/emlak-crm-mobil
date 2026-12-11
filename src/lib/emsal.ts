// Emsal fiyat analizi: ilanın m² fiyatını ofisin kendi kayıtlarındaki benzer ilanlarla
// (satılmış ve kiralanmış olanların gerçekleşen bedeliyle) ve kullanıcının elle eklediği emsallerle karşılaştırır.
// Dış sitelerden ilan çekilmez; sahibinden vb. sitelerdeki emsaller elle eklenebilir.
import type { Listing } from '../data/types';
import { unitPrice } from './deals';
import { convert, type Rates } from './fx';

/** Bir kapsamda en az bu kadar emsal varsa o kapsam kullanılır, yoksa bir üst kapsama çıkılır. */
export const EMSAL_MIN = 3;

/** Elle girilen emsal; fiyat TL. */
export interface ManualComp {
  id: string;
  label: string;
  price: number;
  m2: number;
  /** Gerçekleşmiş satış mı, ilan fiyatı mı. */
  sold?: boolean;
}

export interface Comp {
  id: string;
  label: string;
  /** TL cinsinden m² fiyatı */
  unit: number;
  m2: number;
  /** TL cinsinden toplam bedel */
  price: number;
  sold: boolean;
  manual: boolean;
  listingId?: string;
}

export interface EmsalResult {
  /** Karşılaştırmanın yapıldığı yer: "Moda mahallesi", "Kadıköy", "İstanbul" ya da "Elle eklenenler" */
  scope: string;
  comps: Comp[];
  median: number;
  q1: number;
  q3: number;
  min: number;
  max: number;
  /** İlanın m² fiyatı, TL (m² ya da fiyat yoksa undefined) */
  subjectUnit?: number;
  subjectM2?: number;
  /** İlanın emsal ortancasına göre farkı, yüzde (+ pahalı, − ucuz) */
  diffPct?: number;
  /** Önerilen fiyat aralığı (çeyrekler arası × ilanın m²'si), TL */
  low?: number;
  mid?: number;
  high?: number;
}

const TRY_ONLY: Rates = { date: '', perTry: { TRY: 1 }, fetchedAt: 0 };

export function quantile(xs: number[], q: number): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

const m2Of = (l: Listing) => l.net || l.gross || 0;
const closed = (l: Listing) => l.status === 'Satıldı' || l.status === 'Kiralandı';

/** Toplam bedeli TL'ye çevirir; kur yoksa ve para birimi TL değilse undefined. */
function priceTl(l: Listing, r: Rates | null | undefined): number | undefined {
  const p = closed(l) && l.closedPrice ? l.closedPrice : l.price;
  return convert(p, l.currency, 'TRY', (l.currency || 'TRY') === 'TRY' ? TRY_ONLY : r);
}

/** Emsal analizi. Manuel emsaller her zaman dahil edilir; kayıtlı ilanlardan en dar yeterli kapsam seçilir. */
export function emsal(subject: Listing, listings: Listing[], r: Rates | null | undefined, manual: ManualComp[] = []): EmsalResult | null {
  const base = listings
    .filter((l) => l.id !== subject.id && l.status !== 'Pasif' && l.deal === subject.deal && l.type === subject.type)
    .map((l) => ({ l, u: unitPrice(l, r), p: priceTl(l, r) }))
    .filter((x): x is { l: Listing; u: number; p: number } => x.u != null && x.p != null);

  const city = subject.city || '';
  const sameCity = base.filter((x) => (x.l.city || '') === city);
  const levels: { scope: string; list: typeof base }[] = [];
  if (subject.hood) levels.push({ scope: `${subject.hood} mahallesi`, list: sameCity.filter((x) => x.l.district === subject.district && x.l.hood === subject.hood) });
  if (subject.district) levels.push({ scope: subject.district, list: sameCity.filter((x) => x.l.district === subject.district) });
  levels.push({ scope: city || 'Tüm portföy', list: sameCity });

  const manualComps: Comp[] = manual
    .filter((m) => m.price > 0 && m.m2 > 0)
    .map((m) => ({ id: m.id, label: m.label || 'Elle eklenen emsal', unit: m.price / m.m2, m2: m.m2, price: m.price, sold: !!m.sold, manual: true }));

  // Manuel emsallerle birlikte EMSAL_MIN'e ulaşan en dar kapsam.
  let pick = levels.find((lv) => lv.list.length + manualComps.length >= EMSAL_MIN) ?? levels[levels.length - 1];
  // Aynı oda sayısında yeterli emsal varsa onlar daha iyi karşılaştırmadır.
  let list = pick.list;
  let scope = pick.scope;
  if (subject.rooms && subject.type !== 'Arsa') {
    const sameRooms = list.filter((x) => x.l.rooms === subject.rooms);
    if (sameRooms.length + manualComps.length >= EMSAL_MIN && sameRooms.length >= 2) {
      list = sameRooms;
      scope = `${scope}, ${subject.rooms}`;
    }
  }
  const comps: Comp[] = [
    ...list.map(({ l, u, p }) => ({ id: l.id, listingId: l.id, label: l.title || [l.hood, l.district].filter(Boolean).join(', '), unit: u, m2: m2Of(l), price: p, sold: closed(l) && !!l.closedPrice, manual: false })),
    ...manualComps,
  ];
  if (!list.length && manualComps.length) scope = 'Elle eklenen emsaller';
  if (!comps.length) return null;

  const units = comps.map((c) => c.unit);
  const median = quantile(units, 0.5);
  const q1 = quantile(units, 0.25);
  const q3 = quantile(units, 0.75);
  const res: EmsalResult = { scope, comps: comps.sort((a, b) => a.unit - b.unit), median, q1, q3, min: Math.min(...units), max: Math.max(...units) };

  const sm2 = m2Of(subject);
  if (sm2) {
    res.subjectM2 = sm2;
    res.low = q1 * sm2;
    res.mid = median * sm2;
    res.high = q3 * sm2;
    const su = unitPrice(subject, r);
    if (su != null) {
      res.subjectUnit = su;
      res.diffPct = median ? ((su - median) / median) * 100 : undefined;
    }
  }
  return res;
}

/** Kısa yorum: "Emsal ortancasının %12 üstünde" gibi. */
export function emsalVerdict(r: EmsalResult): string {
  if (r.diffPct == null) return 'İlanın m² bilgisi ya da fiyatı eksik; önerilen aralık m² girilince hesaplanır.';
  const d = Math.round(r.diffPct);
  if (Math.abs(d) <= 5) return 'Fiyat emsallerle uyumlu (ortancaya %5 yakın).';
  return d > 0 ? `Fiyat emsal ortancasının %${d} üstünde.` : `Fiyat emsal ortancasının %${-d} altında.`;
}

/** TL tutarını ilanın para birimine çevirir (kur yoksa undefined). */
export const fromTl = (tl: number | undefined, cur: string | undefined, r: Rates | null | undefined) =>
  tl == null ? undefined : (cur || 'TRY') === 'TRY' ? tl : convert(tl, 'TRY', cur || 'TRY', r);

/** Paylaşılabilir analiz metni. */
export function emsalText(subject: Listing, r: EmsalResult, fmt: (n: number) => string): string {
  const lines = [
    `Emsal fiyat analizi: ${subject.title}`,
    `Karşılaştırma: ${r.scope}, ${r.comps.length} emsal`,
    `m² fiyatı ortanca ${fmt(r.median)}, aralık ${fmt(r.q1)} – ${fmt(r.q3)}`,
  ];
  if (r.subjectUnit != null) lines.push(`Bu ilanın m² fiyatı ${fmt(r.subjectUnit)}. ${emsalVerdict(r)}`);
  if (r.low != null && r.high != null) lines.push(`Önerilen fiyat aralığı (${r.subjectM2} m²): ${fmt(r.low)} – ${fmt(r.high)}`);
  lines.push('Emsaller ofis kayıtları ve elle eklenen bilgilerden hesaplanmıştır; ekspertiz değerlemesi yerine geçmez.');
  return lines.join('\n');
}
