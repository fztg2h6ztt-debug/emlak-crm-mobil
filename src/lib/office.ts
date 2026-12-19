// Ofisin günlük işine yardımcı saf işlevler: takip listesi, filtreler, gösterilen ilanlar, hatırlatma metni, Excel'e aktarma.
import type { Appointment, Client, ClientHeat, Listing, Office } from '../data/types';
import { addDays, DAYS, fdate, lower, moneyTotals, parseDay } from './format';
import { convert, type Rates } from './fx';
import { dealLabel } from './features';

/** Müşterinin durumuna göre kaç günde bir aranması gerektiği. */
export const FOLLOW_DAYS: Record<ClientHeat, number> = { Sıcak: 3, Ilık: 7, Soğuk: 30 };

export interface FollowUp {
  client: Client;
  /** Son görüşmeden bu yana geçen gün; hiç görüşülmediyse kayıt tarihinden. */
  days: number;
  /** Aranma zamanını kaç gün geçtiği (0 = bugün). */
  overdue: number;
}

export const dayDiff = (from: string, to: string) => Math.round((parseDay(to).getTime() - parseDay(from).getTime()) / 86_400_000);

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
  /** İl; boş il yazılmış eski ilanlar İstanbul sayılır. */
  city?: string;
  district?: string;
  status?: string;
  rooms?: string;
  priceMin?: number;
  priceMax?: number;
  m2Min?: number;
  ada?: string;
  parsel?: string;
}

/** Ada ve parsel karşılaştırması: boşluk ve baştaki sıfırlar önemsenmez ("0123" ile "123" aynı). */
const norm = (v: string | undefined) => lower((v ?? '').replace(/\s+/g, '')).replace(/^0+(?=\d)/, '');

/** Portföy filtresi. Metrekare için net yoksa brüt kullanılır. */
export function filterListings(listings: Listing[], f: ListingFilter): Listing[] {
  const k = lower((f.q ?? '').trim());
  return listings.filter((l) => {
    const m2 = l.net ?? l.gross;
    return (
      (!f.deal || dealLabel(l) === f.deal) &&
      (!f.type || l.type === f.type) &&
      (!f.city || lower((l.city || 'İstanbul').trim()) === lower(f.city.trim())) &&
      (!f.district || l.district === f.district) &&
      (!f.status || l.status === f.status) &&
      (!f.rooms || l.rooms === f.rooms) &&
      (!f.priceMin || l.price >= f.priceMin) &&
      (!f.priceMax || l.price <= f.priceMax) &&
      (!f.m2Min || (m2 != null && m2 >= f.m2Min)) &&
      (!f.ada?.trim() || norm(l.ada) === norm(f.ada)) &&
      (!f.parsel?.trim() || norm(l.parsel) === norm(f.parsel)) &&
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

/** Fiyatın güncel kurla TL, USD ve EUR karşılığı; kur yoksa boş sütunlar. */
const fxCols = (l: Listing, r?: Rates | null) => {
  const c = (to: string) => {
    const v = convert(l.price, l.currency, to, r);
    return v == null ? undefined : Math.round(v);
  };
  return [c('TRY'), c('USD'), c('EUR'), r ? r.date : undefined];
};

export const listingsCsv = (ls: Listing[], r?: Rates | null) =>
  toCsv(
    ['Başlık', 'İşlem', 'Tip', 'Fiyat', 'Para birimi', 'TL karşılığı', 'USD karşılığı', 'EUR karşılığı', 'Kur tarihi', 'Oda', 'Brüt m²', 'Net m²', 'Kat', 'Bina yaşı', 'Isıtma', 'Özellikler', 'Şehir', 'İlçe', 'Mahalle', 'Mal sahibi', 'Mal sahibi tel', 'Durum', 'Eklenme', 'Yetki bitişi', 'Kapanış tarihi', 'Kapanış bedeli', 'Komisyon', 'Komisyon tahsil', 'Açıklama'],
    ls.map((l) => [l.title, dealLabel(l), l.type, l.price, l.currency || 'TRY', ...fxCols(l, r), l.rooms, l.gross, l.net, l.floor, l.age, l.heat, l.features?.join(', '), l.city, l.district, l.hood, l.owner, l.ownerTel, l.status, l.created, l.authUntil, l.closedAt, l.closedPrice, l.commission, l.commission ? (l.commissionPaid ? 'Evet' : 'Hayır') : '', l.desc]),
  );

export const clientsCsv = (cs: Client[]) =>
  toCsv(
    ['Ad soyad', 'Telefon', 'Tür', 'Durum', 'Aradığı tip', 'Oda', 'İlçe', 'Bütçe en az', 'Bütçe en çok', 'Para birimi', 'Son görüşme', 'Kayıt', 'Not', 'Son görüşme notu', 'Görüşme notu sayısı'],
    cs.map((c) => [c.name, c.tel, c.kind, c.heat, c.type, c.rooms, c.district, c.budMin, c.budMax, c.currency || 'TRY', c.last, c.created, c.note, c.notes?.[0]?.text ?? '', c.notes?.length ?? 0]),
  );


/** "GG.AA.YYYY" → "YYYY-MM-DD"; geçersizse boş. */
export function fromDmy(s: string): string {
  const m = s.trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!m) return '';
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return '';
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
/** "YYYY-MM-DD" → "GG.AA.YYYY". */
export const toDmy = (s?: string) => (s ? s.split('-').reverse().join('.') : '');

/** Bugünden belli ay sonrası, YYYY-MM-DD. */
export function addMonths(n: number, from: string): string {
  const d = parseDay(from);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const AUTH_WARN_DAYS = 15;

/** Yetki belgesi bitmiş ya da yakında bitecek aktif ve opsiyonlu ilanlar, en yakını önce. */
export function authExpiring(listings: Listing[], today: string, days = AUTH_WARN_DAYS): { listing: Listing; left: number }[] {
  const limit = addDays(days, parseDay(today));
  return listings
    .filter((l) => l.authUntil && l.authUntil <= limit && (l.status === 'Aktif' || l.status === 'Opsiyonlu'))
    .map((l) => ({ listing: l, left: dayDiff(today, l.authUntil!) }))
    .sort((a, b) => a.left - b.left);
}

/** Yetki süresinin durumu, örn. "12 gün kaldı", "bugün bitiyor", "3 gün önce bitti". */
export const authLeftText = (left: number) => (left < 0 ? `${-left} gün önce bitti` : left === 0 ? 'bugün bitiyor' : `${left} gün kaldı`);

/** Bugünden yetki bitişine kalan gün. */
export const authLeft = (l: Listing, today: string) => (l.authUntil ? dayDiff(today, l.authUntil) : undefined);

export const CLOSED = (l: Listing) => l.status === 'Satıldı' || l.status === 'Kiralandı';

/** Komisyon özeti: bu ay kapanan işlerin komisyonu ve tahsil edilmemiş komisyon, para birimine göre ayrı. */
export function commissionSummary(listings: Listing[], today: string) {
  const month = today.slice(0, 7);
  const closed = listings.filter((l) => CLOSED(l) && l.commission);
  const thisMonth = closed.filter((l) => (l.closedAt ?? '').startsWith(month));
  const unpaid = closed.filter((l) => !l.commissionPaid);
  const sum = (ls: Listing[]) => (ls.length ? moneyTotals(ls.map((l) => ({ price: l.commission ?? 0, currency: l.currency }))) : '');
  return { monthCount: thisMonth.length, month: sum(thisMonth), unpaidCount: unpaid.length, unpaid: sum(unpaid), unpaidList: unpaid };
}
