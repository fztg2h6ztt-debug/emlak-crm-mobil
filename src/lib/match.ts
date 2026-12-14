import type { Client, Listing } from '../data/types';

/**
 * Müşteri talebi ile ilan arasındaki uyum, 0–100.
 * İşlem türü uymuyorsa (alıcı–satılık, kiracı–kiralık) veya ilan aktif ya da opsiyonlu değilse 0.
 * Bütçe 40 puan (±%10 tolerans yarım puan), tip, oda ve ilçe 20'şer puan.
 * Müşterinin belirtmediği kriter hesaba katılmaz. Para birimleri farklıysa bütçe tutmuş sayılmaz.
 */
export function matchScore(c: Client, l: Listing): number {
  const want = c.kind === 'Alıcı' ? 'Satılık' : c.kind === 'Kiracı' ? 'Kiralık' : null;
  if (!want || l.deal !== want || (l.status !== 'Aktif' && l.status !== 'Opsiyonlu')) return 0;
  let s = 0;
  let max = 40;
  const p = l.price;
  const mn = c.budMin ?? 0;
  const mx = c.budMax || Infinity;
  const sameCur = (c.currency || 'TRY') === (l.currency || 'TRY') || (!c.budMin && !c.budMax);
  if (!sameCur) s += 0;
  else if (p >= mn && p <= mx) s += 40;
  else if (p >= mn * 0.9 && p <= mx * 1.1) s += 20;
  if (c.type) {
    max += 20;
    if (c.type === l.type) s += 20;
  }
  if (c.rooms) {
    max += 20;
    if (c.rooms === l.rooms) s += 20;
    else if (l.rooms && Math.abs(parseInt(c.rooms, 10) - parseInt(l.rooms, 10)) === 1) s += 8;
  }
  if (c.district) {
    max += 20;
    if (c.district === l.district) s += 20;
  }
  return Math.round((s / max) * 100);
}

export const MATCH_MIN = 50;

export interface Match {
  client: Client;
  listing: Listing;
  score: number;
}

export function matchesForClient(c: Client, listings: Listing[]): Match[] {
  return listings
    .map((l) => ({ client: c, listing: l, score: matchScore(c, l) }))
    .filter((m) => m.score >= MATCH_MIN)
    .sort((a, b) => b.score - a.score);
}

export function matchesForListing(l: Listing, clients: Client[]): Match[] {
  return clients
    .map((c) => ({ client: c, listing: l, score: matchScore(c, l) }))
    .filter((m) => m.score >= MATCH_MIN)
    .sort((a, b) => b.score - a.score);
}

/** Panel için: her müşterinin en iyi iki eşleşmesi, en yüksek puanlılar önce. */
export function topMatches(clients: Client[], listings: Listing[], n = 5): Match[] {
  return clients
    .flatMap((c) => matchesForClient(c, listings).slice(0, 2))
    .sort((a, b) => b.score - a.score)
    .slice(0, n);
}

/** Eşleşmenin kalıcı anahtarı (favori ve "yeni" işareti için). */
export const matchKey = (m: { client: Client; listing: Listing }) => `${m.client.id}:${m.listing.id}`;

/** Eşleşmenin neden tuttuğunu ya da nerede kaçtığını kısa cümlelerle söyler; danışman müşteriye anlatırken kullanır. */
export function matchReasons(c: Client, l: Listing): string[] {
  const out: string[] = [];
  const sameCur = (c.currency || 'TRY') === (l.currency || 'TRY');
  if (c.budMin || c.budMax) {
    const mn = c.budMin ?? 0;
    const mx = c.budMax || Infinity;
    if (!sameCur) out.push('Bütçe başka para biriminde');
    else if (l.price >= mn && l.price <= mx) out.push('Bütçeye uygun');
    else if (l.price > mx) out.push(`Bütçeyi %${Math.round(((l.price - mx) / mx) * 100)} aşıyor`);
    else if (mn) out.push(`Bütçenin %${Math.round(((mn - l.price) / mn) * 100)} altında`);
  }
  if (c.type) out.push(c.type === l.type ? `${l.type}` : `${l.type} (istenen ${c.type})`);
  if (c.rooms) out.push(c.rooms === l.rooms ? `${l.rooms}` : `${l.rooms || 'Oda yok'} (istenen ${c.rooms})`);
  if (c.district) out.push(c.district === l.district ? `${l.district}` : `${l.district || 'İlçe yok'} (istenen ${c.district})`);
  return out;
}

export interface EngineRun {
  /** Çalışma zamanı, ISO. */
  at: string;
  /** Bu çalışmada bulunan eşleşme anahtarları. */
  keys: string[];
}

export interface EngineResult {
  matches: Match[];
  /** Önceki çalışmada olmayan eşleşmeler. */
  fresh: Set<string>;
  /** Talebi olan (alıcı, kiracı) müşteri sayısı. */
  seekers: number;
  /** Hiç uygun ilanı olmayan talepler. */
  unmatched: Client[];
  /** Eşleşmeye girebilecek (aktif ya da opsiyonlu) ilan sayısı. */
  open: number;
}

/** Bütün talepleri bütün portföyle karşılaştırır; en yüksek puan önce. prev verilirse yeni eşleşmeler işaretlenir. */
export function runEngine(clients: Client[], listings: Listing[], prev?: EngineRun | null): EngineResult {
  const seekers = clients.filter((c) => c.kind === 'Alıcı' || c.kind === 'Kiracı');
  const all: Match[] = [];
  const unmatched: Client[] = [];
  for (const c of seekers) {
    const ms = matchesForClient(c, listings);
    if (!ms.length) unmatched.push(c);
    all.push(...ms);
  }
  all.sort((a, b) => b.score - a.score || a.client.name.localeCompare(b.client.name, 'tr'));
  const before = new Set(prev?.keys ?? []);
  const fresh = new Set(prev ? all.map(matchKey).filter((k) => !before.has(k)) : []);
  const open = listings.filter((l) => l.status === 'Aktif' || l.status === 'Opsiyonlu').length;
  return { matches: all, fresh, seekers: seekers.length, unmatched, open };
}

/** Favoriye alınmış eşleşmeler; artık tutmayan (ilan satıldı, müşteri silindi) anahtarlar düşer. */
export function favoriteMatches(favs: string[], clients: Client[], listings: Listing[]): Match[] {
  const out: Match[] = [];
  for (const k of favs) {
    const [cid, lid] = k.split(':');
    const c = clients.find((x) => x.id === cid);
    const l = listings.find((x) => x.id === lid);
    if (c && l) out.push({ client: c, listing: l, score: matchScore(c, l) });
  }
  return out;
}
