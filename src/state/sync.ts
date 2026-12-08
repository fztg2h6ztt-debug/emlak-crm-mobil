// Yerel durum ile sunucu arasındaki farkı bulur.
// "synced", sunucuda olduğunu bildiğimiz kayıtların son halidir. Kullanıcı bir kaydı
// değiştirdiğinde reducer yeni bir nesne üretir; nesne synced'dekinden farklıysa gönderilir.
// Sunucudan gelen kayıtlar synced'e aynı nesneyle yazıldığı için geri gönderilmez.
import type { CrmState, LogEntry, Office } from '../data/types';
import type { Table } from '../lib/rows';

export const TABLES: Table[] = ['listings', 'clients', 'appts', 'tasks'];
/** Yeni kayıtlar bu sırayla yazılır (randevu, müşteri ve ilana bağlı olduğu için sonra). */
const UPSERT_ORDER: Table[] = ['listings', 'clients', 'appts', 'tasks'];
const DELETE_ORDER: Table[] = ['appts', 'tasks', 'clients', 'listings'];

type Rec = { id: string };
export interface Synced {
  rows: Record<Table, Map<string, Rec>>;
  log: Set<string>;
  office: Office | null;
}

export interface Ops {
  upserts: { table: Table; items: Rec[] }[];
  deletes: { table: Table; ids: string[] }[];
  log: LogEntry[];
  office: Office | null;
}

export function snapshot(s: CrmState): Synced {
  const rows = {} as Synced['rows'];
  for (const t of TABLES) rows[t] = new Map((s[t] as Rec[]).map((x) => [x.id, x]));
  return { rows, log: new Set(s.log.map((e) => e.id)), office: s.office };
}

export function emptySynced(office: Office | null = null): Synced {
  const rows = {} as Synced['rows'];
  for (const t of TABLES) rows[t] = new Map();
  return { rows, log: new Set(), office };
}

export function diff(synced: Synced, s: CrmState): Ops {
  const upserts: Ops['upserts'] = [];
  const deletes: Ops['deletes'] = [];
  for (const t of UPSERT_ORDER) {
    const known = synced.rows[t];
    const items = (s[t] as Rec[]).filter((x) => known.get(x.id) !== x);
    if (items.length) upserts.push({ table: t, items });
  }
  for (const t of DELETE_ORDER) {
    const present = new Set((s[t] as Rec[]).map((x) => x.id));
    const ids = [...synced.rows[t].keys()].filter((id) => !present.has(id));
    if (ids.length) deletes.push({ table: t, ids });
  }
  // Hareketler yalnızca eklenir; yerelde kırpılan eski kayıtlar sunucudan silinmez.
  const log = s.log.filter((e) => !synced.log.has(e.id)).reverse();
  const office = synced.office && (synced.office.name !== s.office.name || synced.office.tel !== s.office.tel || synced.office.agent !== s.office.agent) ? s.office : null;
  return { upserts, deletes, log, office };
}

export const isEmpty = (o: Ops) => !o.upserts.length && !o.deletes.length && !o.log.length && !o.office;

/** Gönderim başarılı olunca synced'i gönderilen nesnelerle günceller. */
export function markSynced(synced: Synced, o: Ops) {
  for (const u of o.upserts) for (const x of u.items) synced.rows[u.table].set(x.id, x);
  for (const d of o.deletes) for (const id of d.ids) synced.rows[d.table].delete(id);
  for (const e of o.log) synced.log.add(e.id);
  if (o.office) synced.office = o.office;
}
