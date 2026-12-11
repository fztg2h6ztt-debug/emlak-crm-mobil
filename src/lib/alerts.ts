// Fırsat bildirimleri: kayıtlı bir müşterinin kriterine uyan yeni portföy geldiğinde danışmana "bunu sunabilirsin" uyarısı.
// Özellikle aylar önce bütçesini verip unutulmuş müşteriler öne çıkar. Hepsi ofisin kendi verisinden hesaplanır.
import type { Appointment, Client, Listing, Office } from '../data/types';
import type { DealInfo } from './deals';
import { matchScore, MATCH_MIN } from './match';
import { dayDiff, shownListings } from './office';
import { listingShareText } from './share';

/** Son kaç gün içinde eklenen ilanlar için uyarı üretilir. */
export const ALERT_DAYS = 30;
/** Bu kadar gündür görüşülmeyen müşteri "unutulmuş" sayılır ve öne alınır. */
export const STALE_DAYS = 60;

export interface Alert {
  id: string;
  listing: Listing;
  client: Client;
  score: number;
  deal?: DealInfo;
  /** Müşterinin kaydından (bütçesini verdiğinden) bu yana geçen gün. */
  knownDays: number;
  /** Son görüşmeden bu yana geçen gün. */
  quietDays: number;
}

export const alertId = (listingId: string, clientId: string) => `${listingId}:${clientId}`;

/**
 * Uyarılar: son ALERT_DAYS gün içinde eklenen aktif ilanlar × ilan eklenmeden önce kayıtlı alıcı/kiracılar.
 * Müşteriye zaten gösterilmiş ya da satılmış ilan çıkmaz. Sıra: fırsat ilanlar, uzun süredir görüşülmeyenler, uyum puanı.
 */
export function buildAlerts(s: { listings: Listing[]; clients: Client[]; appts: Appointment[] }, today: string, deals: Map<string, DealInfo> = new Map()): Alert[] {
  const fresh = s.listings.filter((l) => (l.status === 'Aktif' || l.status === 'Opsiyonlu') && l.created && dayDiff(l.created, today) <= ALERT_DAYS);
  const out: Alert[] = [];
  for (const c of s.clients) {
    if (c.kind !== 'Alıcı' && c.kind !== 'Kiracı') continue;
    const shown = new Set(shownListings(c.id, s.appts).map((x) => x.listingId));
    for (const l of fresh) {
      if (shown.has(l.id) || (c.created && c.created > l.created)) continue;
      const score = matchScore(c, l);
      if (score < MATCH_MIN) continue;
      out.push({
        id: alertId(l.id, c.id), listing: l, client: c, score, deal: deals.get(l.id),
        knownDays: c.created ? Math.max(0, dayDiff(c.created, today)) : 0,
        quietDays: Math.max(0, dayDiff(c.last || c.created || today, today)),
      });
    }
  }
  const stale = (a: Alert) => (a.quietDays >= STALE_DAYS ? 1 : 0);
  return out.sort((a, b) => Number(!!b.deal) - Number(!!a.deal) || stale(b) - stale(a) || b.score - a.score || b.quietDays - a.quietDays);
}

/** "6 ay önce", "3 hafta önce", "bugün". */
export function agoDays(d: number): string {
  if (d <= 0) return 'bugün';
  if (d < 14) return `${d} gün önce`;
  if (d < 60) return `${Math.round(d / 7)} hafta önce`;
  if (d < 365) return `${Math.round(d / 30)} ay önce`;
  const y = Math.floor(d / 365);
  const m = Math.round((d - y * 365) / 30);
  return m ? `${y} yıl ${m} ay önce` : `${y} yıl önce`;
}

/** "4 aydır", "3 haftadır", "10 gündür". */
export function sinceDays(d: number): string {
  if (d < 14) return `${Math.max(d, 1)} gündür`;
  if (d < 60) return `${Math.round(d / 7)} haftadır`;
  if (d < 365) return `${Math.round(d / 30)} aydır`;
  return `${Math.floor(d / 365)} yıldır`;
}

/** Danışmana uyarının nedeni: "Bütçesini 6 ay önce verdi · 4 aydır görüşülmedi". */
export function alertWhy(a: Alert): string {
  const parts = [a.knownDays >= 30 ? `Bütçesini ${agoDays(a.knownDays)} verdi` : 'Yeni müşteri'];
  if (a.quietDays >= 7) parts.push(`${sinceDays(a.quietDays)} görüşülmedi`);
  return parts.join(' · ');
}

/** Müşteriye WhatsApp'tan gidecek kısa mesaj; altında ilanın paylaşım metni. */
export function offerText(a: Alert, o: Office): string {
  const first = a.client.name.trim().split(/\s+/)[0];
  const c = a.client;
  const want = [c.district ? `${c.district} bölgesinde` : '', c.rooms, c.type ? c.type.toLocaleLowerCase('tr') : ''].filter(Boolean).join(' ');
  const fit = c.budMax ? 'Bütçenize ve kriterlerinize' : 'Kriterlerinize';
  const cheap = a.deal ? ', bölgedeki benzerlerinden uygun fiyatlı' : '';
  const lines = [`Merhaba${first ? ' ' + first : ''},`];
  if (a.knownDays >= 30) {
    const when = agoDays(a.knownDays);
    const W = when.charAt(0).toLocaleUpperCase('tr') + when.slice(1);
    lines.push(want ? `${W} ${want} aradığınızı konuşmuştuk.` : `${W} aradığınız ev için görüşmüştük.`);
  }
  lines.push(`${fit} uyan yeni bir portföyümüz geldi${cheap}:`);
  return [...lines, '', listingShareText(a.listing, o), '', 'Görmek isterseniz size uygun bir saat ayarlayalım.'].join('\n');
}
