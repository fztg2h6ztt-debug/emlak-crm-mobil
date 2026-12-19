// Uygulama nesneleri ile veritabanı satırları arasında çeviri.
// Veritabanında sütun adları alt çizgilidir; boş tarih ve bağlantılar null olarak tutulur.
import type { Appointment, Client, ClientNote, LogEntry, Listing, Offer, Task } from '../data/types';
import { CURRENCIES, NOTE_KINDS, NOTE_MAX, OFFER_MAX } from '../data/types';
import { cleanFeatures } from './features';
import { cleanPanoramas, tourLink } from './tour';

export type Table = 'listings' | 'clients' | 'appts' | 'tasks';
export type Row = Record<string, unknown>;

const nul = (s: string | undefined) => (s ? s : null);
const str = (v: unknown) => (v == null ? '' : String(v));
const opt = (v: unknown) => (v == null || v === '' ? undefined : String(v));
const num = (v: unknown) => (v == null || v === '' ? undefined : Number(v));

/** İlanın fotoğrafları, kapak önce. Eski kayıtlarda yalnızca photo vardır. */
export function listingPhotos(l: Pick<Listing, 'photo' | 'photos'>): string[] {
  const list = (l.photos ?? []).filter(Boolean);
  // Eski sürüm yalnızca kapağı değiştirdiyse yeni kapak listenin başına alınır.
  if (l.photo && !list.includes(l.photo)) return [l.photo, ...list].slice(0, 15);
  return list;
}

/**
 * Kat sayısı sütunu (floors) sunucuya sonradan eklenir. Sütun yokken yazmaya çalışmak bütün ilan kaydını bozardı;
 * bu yüzden sütunun olduğu bilinene kadar ya da sunucu yok dediğinde yazılmaz. Okunan satırda floors anahtarı
 * varsa sütun var demektir.
 */
export const floorsColumn: { known?: boolean } = {};
export function noteFloorsColumn(rows: Row[]) {
  if (rows.length) floorsColumn.known = rows.some((r) => 'floors' in r);
}

export function listingToRow(l: Listing): Row {
  return {
    ...(floorsColumn.known === false ? {} : { floors: floorsOf(l.floors) }),
    id: l.id, title: l.title, deal: l.deal, type: l.type, price: l.price, currency: l.currency || 'TRY', gross: l.gross ?? null, net: l.net ?? null, rooms: l.rooms, floor: l.floor,
    age: l.age ?? null, heat: l.heat, city: l.city, district: l.district, hood: l.hood, owner: l.owner, owner_tel: l.ownerTel, status: l.status,
    descr: l.desc, photo: listingPhotos(l)[0] ?? '', photos: listingPhotos(l), created: l.created,
    closed_at: nul(l.closedAt), closed_price: l.closedPrice ?? null, buyer_id: nul(l.buyerId), commission: l.commission ?? null,
    commission_paid: !!l.commissionPaid, auth_until: nul(l.authUntil),
    sahibinden: (l.sahibinden ?? '').trim(),
    offers: cleanOffers(l.offers), report_sent: nul(l.reportSent), network: !!l.network,
    ada: (l.ada ?? '').trim(), parsel: (l.parsel ?? '').trim(), ...coords(l.lat, l.lng),
    features: cleanFeatures(l.features),
    panoramas: cleanPanoramas(l.panoramas), tour_url: tourLink(l.tourUrl).url ?? '',
  };
}
export function rowToListing(r: Row): Listing {
  return {
    id: str(r.id), title: str(r.title), deal: str(r.deal) as Listing['deal'], type: str(r.type), price: Number(r.price ?? 0), currency: (str(r.currency) || 'TRY') as Listing['currency'], gross: num(r.gross), net: num(r.net),
    rooms: str(r.rooms), floor: str(r.floor), ...(floorsOf(num(r.floors)) != null ? { floors: floorsOf(num(r.floors))! } : {}), age: num(r.age), heat: str(r.heat), city: str(r.city), district: str(r.district), hood: str(r.hood),
    owner: str(r.owner), ownerTel: str(r.owner_tel), status: str(r.status) as Listing['status'], desc: str(r.descr), photo: str(r.photo),
    photos: Array.isArray(r.photos) && r.photos.length ? (r.photos as unknown[]).map(str).filter(Boolean) : undefined, created: str(r.created),
    closedAt: opt(r.closed_at), closedPrice: num(r.closed_price), buyerId: opt(r.buyer_id), commission: num(r.commission), commissionPaid: r.commission_paid ? true : undefined,
    authUntil: opt(r.auth_until),
    sahibinden: opt(r.sahibinden),
    offers: cleanOffers(r.offers).length ? cleanOffers(r.offers) : undefined,
    reportSent: opt(r.report_sent),
    network: r.network ? true : undefined,
    ada: opt(r.ada),
    parsel: opt(r.parsel),
    ...(cleanFeatures(r.features).length ? { features: cleanFeatures(r.features) } : {}),
    ...(cleanPanoramas(r.panoramas).length ? { panoramas: cleanPanoramas(r.panoramas) } : {}),
    ...(tourLink(str(r.tour_url)).url ? { tourUrl: tourLink(str(r.tour_url)).url } : {}),
    ...(() => {
      const c = coords(num(r.lat), num(r.lng));
      return c.lat == null ? {} : { lat: c.lat, lng: c.lng! };
    })(),
  };
}

/** Kat sayısı 0-200 arası tam sayı; değilse yok. */
export function floorsOf(v: number | undefined): number | null {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 200 ? v : null;
}

/** Konum ya tam ve geçerli ya da hiç yok; yarım ya da bozuk koordinat yazılmaz. */
export function coords(lat: number | undefined, lng: number | undefined): { lat: number | null; lng: number | null } {
  const ok = typeof lat === 'number' && typeof lng === 'number' && isFinite(lat) && isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
  return ok ? { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 } : { lat: null, lng: null };
}

/** Teklifleri güvenli biçime getirir: bozuk kayıtlar atılır, en yenisi önce, en çok OFFER_MAX. */
export function cleanOffers(v: unknown): Offer[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((o): o is Offer => !!o && typeof o === 'object' && typeof o.id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(String(o.date)) && Number(o.amount) > 0)
    .map((o) => ({
      id: o.id,
      date: o.date,
      amount: Math.round(Number(o.amount)),
      ...((CURRENCIES as readonly string[]).includes(String(o.currency)) ? { currency: o.currency } : {}),
      ...(o.clientId ? { clientId: String(o.clientId) } : {}),
      ...(o.note ? { note: String(o.note).slice(0, 500) } : {}),
    }))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, OFFER_MAX);
}

/** Görüşme notlarını güvenli biçime getirir: bozuk kayıtlar atılır, en yenisi önce, en çok NOTE_MAX. */
export function cleanNotes(v: unknown): ClientNote[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((n): n is ClientNote => !!n && typeof n === 'object' && typeof n.id === 'string' && typeof n.text === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(String(n.date)))
    .map((n) => ({ id: n.id, date: n.date, kind: (NOTE_KINDS as readonly string[]).includes(n.kind) ? n.kind : 'Not', text: n.text.slice(0, 2000), ...(n.by ? { by: String(n.by) } : {}) }))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, NOTE_MAX);
}

export function clientToRow(c: Client): Row {
  return {
    id: c.id, name: c.name, tel: c.tel, kind: c.kind, heat: c.heat, type: c.type, rooms: c.rooms, district: c.district, bud_min: c.budMin ?? null,
    bud_max: c.budMax ?? null, currency: c.currency || 'TRY', note: c.note, created: c.created, last: nul(c.last),
    notes: cleanNotes(c.notes),
  };
}
export function rowToClient(r: Row): Client {
  return {
    id: str(r.id), name: str(r.name), tel: str(r.tel), kind: str(r.kind) as Client['kind'], heat: str(r.heat) as Client['heat'], type: str(r.type),
    rooms: str(r.rooms), district: str(r.district), budMin: num(r.bud_min), budMax: num(r.bud_max), currency: (str(r.currency) || 'TRY') as Client['currency'], note: str(r.note), created: str(r.created), last: str(r.last),
    notes: cleanNotes(r.notes).length ? cleanNotes(r.notes) : undefined,
  };
}

export function apptToRow(a: Appointment): Row {
  return { id: a.id, date: a.date, time: a.time, kind: a.kind, client_id: nul(a.clientId), listing_id: nul(a.listingId), note: a.note, done: a.done };
}
export function rowToAppt(r: Row): Appointment {
  return {
    id: str(r.id), date: str(r.date), time: str(r.time), kind: str(r.kind), clientId: str(r.client_id), listingId: str(r.listing_id), note: str(r.note), done: !!r.done,
  };
}

export function taskToRow(t: Task): Row {
  return { id: t.id, text: t.text, due: nul(t.due), done: t.done, assigned_to: nul(t.to) };
}
export function rowToTask(r: Row): Task {
  return { id: str(r.id), text: str(r.text), due: str(r.due), done: !!r.done, to: opt(r.assigned_to) };
}

export function logToRow(e: LogEntry): Row {
  return { id: e.id, text: e.text, at: new Date(e.t).toISOString() };
}
export function rowToLog(r: Row, names: Record<string, string> = {}): LogEntry {
  const by = r.user_id ? names[str(r.user_id)] : undefined;
  return { id: str(r.id), t: Date.parse(str(r.at)) || Date.now(), text: str(r.text), ...(by ? { by } : {}) };
}

type Any = Listing | Client | Appointment | Task;
export const toRow: Record<Table, (x: never) => Row> = { listings: listingToRow, clients: clientToRow, appts: apptToRow, tasks: taskToRow };
export const fromRow: Record<Table, (r: Row) => Any> = { listings: rowToListing, clients: rowToClient, appts: rowToAppt, tasks: rowToTask };

/** İki kaydın veritabanına yazılacak hali aynı mı (sunucunun eklediği alanlar hariç). */
export function sameRecord(table: Table, a: Any, b: Any): boolean {
  const f = toRow[table] as (x: Any) => Row;
  return JSON.stringify(f(a)) === JSON.stringify(f(b));
}
