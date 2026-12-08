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
