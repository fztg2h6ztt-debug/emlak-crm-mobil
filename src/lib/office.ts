// Ofisin günlük işine yardımcı saf işlevler: takip listesi, filtreler, gösterilen ilanlar, hatırlatma metni, Excel'e aktarma.
import type { Appointment, Client, ClientHeat, Listing, Office } from '../data/types';
import { DAYS, fdate, lower, parseDay } from './format';

/** Müşterinin durumuna göre kaç günde bir aranması gerektiği. */
export const FOLLOW_DAYS: Record<ClientHeat, number> = { Sıcak: 3, Ilık: 7, Soğuk: 30 };

export interface FollowUp {
  client: Client;
  /** Son görüşmeden bu yana geçen gün; hiç görüşülmediyse kayıt tarihinden. */
  days: number;
  /** Aranma zamanını kaç gün geçtiği (0 = bugün). */
  overdue: number;
}

const dayDiff = (from: string, to: string) => Math.round((parseDay(to).getTime() - parseDay(from).getTime()) / 86_400_000);

/** Aranma zamanı gelen müşteriler; en çok gecikenler ve sıcaklar önce. */
export function followUps(clients: Client[], today: string): FollowUp[] {
  const rank: Record<string, number> = { Sıcak: 0, Ilık: 1, Soğuk: 2 };
  return clients
    .map((c) => {
      const since = c.last || c.created;
      const days = since ? dayDiff(since, today) : 0;
      return { client: c, days, overdue: days - (FOLLOW_DAYS[c.heat] ?? 7) };
    })
    .filter((f) => f.overdue >= 0)
    .sort((a, b) => b.overdue - a.overdue || (rank[a.client.heat] ?? 3) - (rank[b.client.heat] ?? 3));
}

/** Hazır liste ile kayıtlarda kullanılmış değerlerin birleşimi, Türkçe sıralı. */
export function withUsed(base: readonly string[], used: string[]): string[] {
  const set = new Set<string>(base);
  for (const u of used) if (u && u.trim()) set.add(u.trim());
  return [...set].sort((a, b) => a.localeCompare(b, 'tr'));
}

export interface ListingFilter {
  q?: string;
  deal?: string;
  type?: string;
  district?: string;
  status?: string;
  rooms?: string;
  priceMin?: number;
  priceMax?: number;
  m2Min?: number;
}

/** Portföy filtresi. Metrekare için net yoksa brüt kullanılır. */
export function filterListings(listings: Listing[], f: ListingFilter): Listing[] {
  const k = lower((f.q ?? '').trim());
  return listings.filter((l) => {
    const m2 = l.net ?? l.gross;
    return (
      (!f.deal || l.deal === f.deal) &&
      (!f.type || l.type === f.type) &&
      (!f.district || l.district === f.district) &&
      (!f.status || l.status === f.status) &&
      (!f.rooms || l.rooms === f.rooms) &&
      (!f.priceMin || l.price >= f.priceMin) &&
      (!f.priceMax || l.price <= f.priceMax) &&
      (!f.m2Min || (m2 != null && m2 >= f.m2Min)) &&
      (!k || lower([l.title, l.hood, l.district, l.city, l.owner].join(' ')).includes(k))
    );
  });
}

/** Müşteriye yapılmış (tamamlanmış) yer göstermelerdeki ilanlar, en yenisi önce. */
export function shownListings(clientId: string, appts: Appointment[]): { listingId: string; date: string }[] {
  const seen = new Map<string, string>();
  for (const a of appts) {
    if (a.clientId !== clientId || !a.listingId || !a.done || a.kind !== 'Yer gösterme') continue;
    if (!seen.has(a.listingId) || a.date > seen.get(a.listingId)!) seen.set(a.listingId, a.date);
  }
  return [...seen].map(([listingId, date]) => ({ listingId, date })).sort((a, b) => b.date.localeCompare(a.date));
}

/** Müşteriye WhatsApp'tan gönderilecek randevu hatırlatması. */
export function apptReminderText(a: Appointment, c: Client | undefined, l: Listing | undefined, o: Office): string {
  const first = c?.name.split(/\s+/)[0];
  const when = `${fdate(a.date)} ${DAYS[parseDay(a.date).getDay()]} saat ${a.time}`;
  const what = l ? `${l.title} (${[l.district, l.hood].filter(Boolean).join(' / ')}) için ${lower(a.kind)}` : lower(a.kind);
  const lines = [`Merhaba${first ? ' ' + first : ''},`, `${when} ${what} randevumuzu hatırlatmak isterim.`];
  if (a.note) lines.push(a.note);
  lines.push('', [o.agent, o.name].filter(Boolean).join(' · '));
  if (o.tel) lines.push(o.tel);
  return lines.join('\n').trim();
}

/** Excel'in Türkçe ayarında doğru açılması için noktalı virgüllü CSV. */
export function toCsv(head: string[], rows: (string | number | undefined)[][]): string {
  const cell = (v: string | number | undefined) => {
    const s = v == null ? '' : String(v);
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
}

export const listingsCsv = (ls: Listing[]) =>
  toCsv(
    ['Başlık', 'İşlem', 'Tip', 'Fiyat', 'Para birimi', 'Oda', 'Brüt m²', 'Net m²', 'Kat', 'Bina yaşı', 'Isıtma', 'Şehir', 'İlçe', 'Mahalle', 'Mal sahibi', 'Mal sahibi tel', 'Durum', 'Eklenme', 'Açıklama'],
    ls.map((l) => [l.title, l.deal, l.type, l.price, l.currency || 'TRY', l.rooms, l.gross, l.net, l.floor, l.age, l.heat, l.city, l.district, l.hood, l.owner, l.ownerTel, l.status, l.created, l.desc]),
  );

export const clientsCsv = (cs: Client[]) =>
  toCsv(
    ['Ad soyad', 'Telefon', 'Tür', 'Durum', 'Aradığı tip', 'Oda', 'İlçe', 'Bütçe en az', 'Bütçe en çok', 'Para birimi', 'Son görüşme', 'Kayıt', 'Not'],
    cs.map((c) => [c.name, c.tel, c.kind, c.heat, c.type, c.rooms, c.district, c.budMin, c.budMax, c.currency || 'TRY', c.last, c.created, c.note]),
  );

