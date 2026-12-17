// Çevrimdışı çalışma: henüz sunucuya gitmemiş değişiklikler (giden kutusu) ve bağlantı gelince güvenli birleştirme.
//
// Telefona kaydedilen kopyanın yanında, her bekleyen kaydın "sunucudaki son bilinen hali" (taban) de saklanır.
// Böylece uygulama internetsiz kapanıp açılsa da hangi değişikliğin gönderilmediği bilinir.
//
// Bağlantı gelince sunucudaki güncel hal çekilir ve yerel değişiklikler onun üzerine ALAN BAZINDA uygulanır:
// - Farklı alanları değiştirdiyseniz ikisi de korunur (ör. sen fiyatı, ofisten biri telefonu değiştirdi).
// - Aynı alanı ikiniz de değiştirdiyseniz bu telefondaki değer yazılır (son yazan kazanır) ve kullanıcıya
//   adıyla bildirilir; değişiklik geçmişi açıksa önceki değer orada da görünür.
// - Çevrimdışıyken düzenlenen kayıt bu arada başkası tarafından silindiyse kayıt geri eklenir (veri kaybolmaz).
// - Çevrimdışıyken silinen kayıt sunucudan da silinir. Ama bu arada ofisten biri onu değiştirdiyse silinmez,
//   onun yazdığı kaybolmasın diye kayıt kalır ve kullanıcıya bildirilir (gerekirse yeniden silebilir).
import type { CrmState, LogEntry } from '../data/types';
import { tx } from '../lib/i18n';
import { fromRow, toRow, type Row, type Table } from '../lib/rows';
import { snapshot, TABLES, type Synced } from './sync';

type Rec = { id: string };
const LOG_MAX = 50;

/** Telefonda saklanan bekleyen değişiklikler. base: sunucudaki son bilinen hal (yeni kayıtta null). */
export interface Pending {
  upserts: { table: Table; base: Rec | null; id: string }[];
  deletes: { table: Table; base: Rec }[];
  /** Henüz gönderilmemiş hareket kayıtlarının kimlikleri. */
  log: string[];
}

export const noPending = (): Pending => ({ upserts: [], deletes: [], log: [] });
export const pendingCount = (p: Pending | null | undefined) => (p ? p.upserts.length + p.deletes.length : 0);

/** Şu anki durumda sunucuya gitmemiş olanlar. */
export function pendingOf(sy: Synced, s: CrmState): Pending {
  const p = noPending();
  for (const t of TABLES) {
    const known = sy.rows[t];
    for (const x of s[t] as Rec[]) {
      const b = known.get(x.id);
      if (b === x) continue;
      // Aynı içerik (ör. telefondan yeniden okunan kopya) bekleyen sayılmaz.
      if (b && sameRow(t, b, x)) continue;
      p.upserts.push({ table: t, base: b ?? null, id: x.id });
    }
    const present = new Set((s[t] as Rec[]).map((x) => x.id));
    for (const [id, b] of known) if (!present.has(id)) p.deletes.push({ table: t, base: b });
  }
  p.log = s.log.filter((e) => !sy.log.has(e.id)).map((e) => e.id);
  return p;
}

/** Telefondan okunan kopya ve bekleyenlerden "sunucuda bilinen" hali yeniden kurar. */
export function restoreSynced(s: CrmState, p: Pending | null): Synced {
  const sy = snapshot(s);
  if (!p) return sy;
  for (const u of p.upserts) {
    if (u.base) sy.rows[u.table].set(u.id, u.base);
    else sy.rows[u.table].delete(u.id);
  }
  for (const d of p.deletes) sy.rows[d.table].set(d.base.id, d.base);
  for (const id of p.log) sy.log.delete(id);
  return sy;
}

/** Bozuk ya da eski biçimli saklanan veriyi güvenle okur. */
export function parsePending(v: unknown): Pending | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Partial<Pending>;
  const okTable = (t: unknown): t is Table => typeof t === 'string' && (TABLES as string[]).includes(t);
  const okRec = (r: unknown): r is Rec => !!r && typeof r === 'object' && typeof (r as Rec).id === 'string';
  return {
    upserts: Array.isArray(o.upserts) ? o.upserts.filter((u) => u && okTable(u.table) && typeof u.id === 'string' && (u.base === null || okRec(u.base))) : [],
    deletes: Array.isArray(o.deletes) ? o.deletes.filter((d) => d && okTable(d.table) && okRec(d.base)) : [],
    log: Array.isArray(o.log) ? o.log.filter((x) => typeof x === 'string') : [],
  };
}

// ------------------------------------------------------------------ birleştirme

const rowOf = (t: Table, x: Rec): Row => (toRow[t] as (v: Rec) => Row)(x);
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
function sameRow(t: Table, a: Rec, b: Rec) {
  return same(rowOf(t, a), rowOf(t, b));
}

/** İki kayıt arasında değişen sütunlar (veritabanı adlarıyla). */
export function changedFields(t: Table, base: Rec, next: Rec): string[] {
  const a = rowOf(t, base), b = rowOf(t, next);
  return Object.keys(b).filter((k) => k !== 'id' && !same(a[k], b[k]));
}

export interface Conflict {
  table: Table;
  id: string;
  /** Kullanıcıya gösterilecek kısa ad (ilan başlığı ya da müşteri adı). */
  label: string;
  kind: 'field' | 'restored' | 'kept';
  fields: string[];
}

export interface Rebased {
  state: CrmState;
  synced: Synced;
  conflicts: Conflict[];
  /** Sunucuya gönderilecek değişiklik sayısı. */
  applied: number;
}

const labelOf = (x: Rec | undefined) => {
  const r = x as { title?: string; name?: string; text?: string } | undefined;
  return r?.title || r?.name || r?.text || '';
};

/**
 * Bekleyen yerel değişiklikleri sunucudaki güncel halin üzerine alan bazında uygular.
 * sy: sunucuda olduğunu bildiğimiz son hal; local: telefondaki hal; server: şimdi çekilen hal.
 * Dönen synced sunucudaki halle aynıdır; dönen state ile farkı (diff) sunucuya gönderilir.
 */
export function rebase(sy: Synced, local: CrmState, server: CrmState): Rebased {
  const conflicts: Conflict[] = [];
  let applied = 0;
  const out = { ...server } as CrmState;

  for (const t of TABLES) {
    const known = sy.rows[t];
    const srv = new Map((server[t] as Rec[]).map((x) => [x.id, x]));
    const merged = new Map(srv);
    const localIds = new Set<string>();
    const fresh: Rec[] = [];

    for (const x of local[t] as Rec[]) {
      localIds.add(x.id);
      const base = known.get(x.id);
      const cur = srv.get(x.id);
      if (!base) {
        // Çevrimdışıyken eklenen kayıt (sunucuda aynı kimlik zaten varsa sunucudaki kalır, tekrar yazılmaz).
        if (!cur) {
          fresh.push(x);
          applied++;
        }
        continue;
      }
      if (base === x || sameRow(t, base, x)) continue; // bu telefonda değişmemiş: sunucudaki hal geçerli
      const fields = changedFields(t, base, x);
      applied++;
      if (!cur) {
        // Başkası silmiş, biz düzenlemişiz: veri kaybolmasın diye kayıt geri eklenir.
        merged.set(x.id, x);
        conflicts.push({ table: t, id: x.id, label: labelOf(x), kind: 'restored', fields });
        continue;
      }
      const b = rowOf(t, base), l = rowOf(t, x), s = rowOf(t, cur);
      const row: Row = { ...s };
      const clash: string[] = [];
      for (const f of fields) {
        if (!same(s[f], b[f]) && !same(s[f], l[f])) clash.push(f);
        row[f] = l[f];
      }
      merged.set(x.id, fromRow[t](row) as Rec);
      if (clash.length) conflicts.push({ table: t, id: x.id, label: labelOf(x), kind: 'field', fields: clash });
    }

    // Bu telefonda silinenler: sunucuda hâlâ varsa silinir.
    for (const [id, base] of known) {
      if (localIds.has(id) || !merged.has(id)) continue;
      const cur = merged.get(id)!;
      applied++;
      if (!sameRow(t, base, cur)) {
        // Başkası bu arada değiştirmiş: onun yazdığı kaybolmasın diye silinmez.
        conflicts.push({ table: t, id, label: labelOf(cur), kind: 'kept', fields: changedFields(t, base, cur) });
        continue;
      }
      merged.delete(id);
    }

    // Sıra: yeni eklenenler başta, sonra sunucunun sırası.
    const order = [...fresh, ...(server[t] as Rec[]).filter((x) => merged.has(x.id)).map((x) => merged.get(x.id)!)];
    const seen = new Set(order.map((x) => x.id));
    for (const [id, x] of merged) if (!seen.has(id)) order.unshift(x); // geri eklenen kayıtlar
    (out as unknown as Record<Table, Rec[]>)[t] = order;
  }

  // Hareketler: sunucudakiler + bu telefonda yazılıp gönderilmemiş olanlar.
  const srvLog = new Set(server.log.map((e) => e.id));
  const mine: LogEntry[] = local.log.filter((e) => !sy.log.has(e.id) && !srvLog.has(e.id));
  out.log = [...mine, ...server.log].sort((a, b) => b.t - a.t).slice(0, LOG_MAX);
  out.office = { ...server.office };
  out.sample = false;

  return { state: out, synced: snapshot(server), conflicts, applied };
}

/** Kullanıcıya gösterilecek kısa özet. */
export function describeRebase(r: Pick<Rebased, 'conflicts' | 'applied'>): string {
  if (!r.applied) return '';
  const names = (k: Conflict['kind']) => r.conflicts.filter((c) => c.kind === k).map((c) => c.label || tx('Bir kayıt')).join(', ');
  const parts = [r.applied === 1 ? tx('İnternetsizken yaptığın değişiklik kaydedildi.') : tx('İnternetsizken yaptığın {0} değişiklik kaydedildi.', { 0: r.applied })];
  const clash = names('field'), restored = names('restored'), kept = names('kept');
  if (clash) parts.push(tx('{0}: aynı bilgiyi ofisten biri de değiştirmişti; senin yazdığın kaldı.', { 0: clash }));
  if (restored) parts.push(tx('{0}: bu arada silinmişti, düzenlemen kaybolmasın diye geri eklendi.', { 0: restored }));
  if (kept) parts.push(tx('{0}: sildiğin kayıt bu arada ofisten biri tarafından değiştirilmişti, o yüzden silinmedi.', { 0: kept }));
  return parts.join(' ');
}

/** Telefona yazılan kopya: kayıtlar ve henüz gönderilmemiş değişiklikler birlikte (tek yazımda, yarım kalmasın). */
export function cacheText(s: CrmState, p: Pending | null): string {
  return JSON.stringify({ v: 2, state: s, pending: p ?? noPending() });
}

/** Telefondaki kopyayı okur. Eski biçim (yalnızca kayıtlar) de okunur; o durumda bekleyen yok sayılır. */
export function readCache(raw: string | null, parse: (text: string) => CrmState | null): { state: CrmState; pending: Pending | null } | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw);
    if (o && o.v === 2 && o.state) {
      const state = parse(JSON.stringify(o.state));
      return state ? { state, pending: parsePending(o.pending) } : null;
    }
  } catch {
    return null;
  }
  const state = parse(raw);
  return state ? { state, pending: null } : null;
}
