// Uygulama nesneleri ile veritabanı satırları arasında çeviri.
// Veritabanında sütun adları alt çizgilidir; boş tarih ve bağlantılar null olarak tutulur.
import type { Appointment, Client, LogEntry, Listing, Task } from '../data/types';

export type Table = 'listings' | 'clients' | 'appts' | 'tasks';
export type Row = Record<string, unknown>;

const nul = (s: string | undefined) => (s ? s : null);
const str = (v: unknown) => (v == null ? '' : String(v));
const num = (v: unknown) => (v == null || v === '' ? undefined : Number(v));

export function listingToRow(l: Listing): Row {
  return {
    id: l.id, title: l.title, deal: l.deal, type: l.type, price: l.price, currency: l.currency || 'TRY', gross: l.gross ?? null, net: l.net ?? null, rooms: l.rooms, floor: l.floor,
    age: l.age ?? null, heat: l.heat, city: l.city, district: l.district, hood: l.hood, owner: l.owner, owner_tel: l.ownerTel, status: l.status,
    descr: l.desc, photo: l.photo, created: l.created,
  };
}
export function rowToListing(r: Row): Listing {
  return {
    id: str(r.id), title: str(r.title), deal: str(r.deal) as Listing['deal'], type: str(r.type), price: Number(r.price ?? 0), currency: (str(r.currency) || 'TRY') as Listing['currency'], gross: num(r.gross), net: num(r.net),
    rooms: str(r.rooms), floor: str(r.floor), age: num(r.age), heat: str(r.heat), city: str(r.city), district: str(r.district), hood: str(r.hood),
    owner: str(r.owner), ownerTel: str(r.owner_tel), status: str(r.status) as Listing['status'], desc: str(r.descr), photo: str(r.photo), created: str(r.created),
  };
}

export function clientToRow(c: Client): Row {
  return {
    id: c.id, name: c.name, tel: c.tel, kind: c.kind, heat: c.heat, type: c.type, rooms: c.rooms, district: c.district, bud_min: c.budMin ?? null,
    bud_max: c.budMax ?? null, currency: c.currency || 'TRY', note: c.note, created: c.created, last: nul(c.last),
  };
}
export function rowToClient(r: Row): Client {
  return {
    id: str(r.id), name: str(r.name), tel: str(r.tel), kind: str(r.kind) as Client['kind'], heat: str(r.heat) as Client['heat'], type: str(r.type),
    rooms: str(r.rooms), district: str(r.district), budMin: num(r.bud_min), budMax: num(r.bud_max), currency: (str(r.currency) || 'TRY') as Client['currency'], note: str(r.note), created: str(r.created), last: str(r.last),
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
  return { id: t.id, text: t.text, due: nul(t.due), done: t.done };
}
export function rowToTask(r: Row): Task {
  return { id: str(r.id), text: str(r.text), due: str(r.due), done: !!r.done };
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
