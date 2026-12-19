// Supabase ile konuşan işlemler: üyelik, tüm kayıtları çekme, değişiklikleri gönderme, fotoğraf.
import type { SupabaseClient } from '@supabase/supabase-js';

import type { CrmState } from '../data/types';
import { planOf, type Plan } from '../lib/plan';
import { floorsColumn, fromRow, logToRow, noteFloorsColumn, rowToLog, toRow, type Row } from '../lib/rows';
import type { Ops } from './sync';

export interface Me {
  userId: string;
  email: string;
  officeId: string;
  role: 'owner' | 'agent';
  name: string;
  joinCode: string;
  /** Ofisin planı; plan sütunu henüz yoksa ücretsiz. */
  plan: Plan;
  planUntil?: string;
}

export interface Member {
  userId: string;
  name: string;
  role: 'owner' | 'agent';
}

/** Sunucu "floors sütunu yok" dediyse. */
export const missingFloors = (error: unknown) => /floors/i.test(String((error as { message?: string })?.message ?? '')) && /column|sütun|schema/i.test(String((error as { message?: string })?.message ?? ''));

const fail = (error: unknown) => {
  if (error) throw error;
};

export async function loadMembership(sb: SupabaseClient, userId: string, email: string): Promise<{ me: Me; officeName: string; officeTel: string } | null> {
  // plan ve plan_until 2026-12-11'de eklendi; offices tablosunda okuma izni sütun bazında, o yüzden sütunlar tek tek yazılı.
  const { data, error } = await sb.from('members').select('office_id, name, role, offices(name, tel, join_code, plan, plan_until)').eq('user_id', userId).maybeSingle();
  fail(error);
  if (!data) return null;
  const o = (Array.isArray(data.offices) ? data.offices[0] : data.offices) as { name: string; tel: string; join_code: string; plan?: string; plan_until?: string } | null;
  const p = planOf(o);
  return {
    me: { userId, email, officeId: String(data.office_id), role: data.role as Me['role'], name: String(data.name ?? ''), joinCode: o?.join_code ?? '', plan: p.plan, ...(p.until ? { planUntil: p.until } : {}) },
    officeName: o?.name ?? '',
    officeTel: o?.tel ?? '',
  };
}

export async function loadMembers(sb: SupabaseClient): Promise<Member[]> {
  const { data, error } = await sb.from('members').select('user_id, name, role').order('joined_at');
  fail(error);
  return (data ?? []).map((m) => ({ userId: String(m.user_id), name: String(m.name ?? ''), role: m.role as Member['role'] }));
}

/** Ofisin bütün kayıtları. Erişim kuralları yalnızca kullanıcının ofisini döndürür. */
export async function fetchAll(sb: SupabaseClient, me: Me, officeName: string, officeTel: string): Promise<{ state: CrmState; members: Member[] }> {
  const all = (t: string, order: string, asc = false) => sb.from(t).select('*').order(order, { ascending: asc }).limit(5000);
  const [l, c, a, t, act, members] = await Promise.all([
    all('listings', 'created'),
    all('clients', 'created'),
    all('appts', 'date', true),
    all('tasks', 'updated_at', true),
    sb.from('activity').select('*').order('at', { ascending: false }).limit(50),
    loadMembers(sb),
  ]);
  for (const r of [l, c, a, t, act]) fail(r.error);
  noteFloorsColumn((l.data ?? []) as Row[]);
  const names = Object.fromEntries(members.map((m) => [m.userId, m.name]));
  return {
    members,
    state: {
      office: { name: officeName, tel: officeTel, agent: me.name },
      listings: (l.data as Row[]).map(fromRow.listings) as CrmState['listings'],
      clients: (c.data as Row[]).map(fromRow.clients) as CrmState['clients'],
      appts: (a.data as Row[]).map(fromRow.appts) as CrmState['appts'],
      tasks: (t.data as Row[]).map(fromRow.tasks) as CrmState['tasks'],
      log: (act.data as Row[]).map((r) => rowToLog(r, names)),
      sample: false,
    },
  };
}

/** Farkları sunucuya yazar. Hata olursa fırlatır; o ana kadar yazılanlar sunucuda kalır. */
export async function push(sb: SupabaseClient, me: Me, o: Ops) {
  for (const u of o.upserts) {
    const f = toRow[u.table] as (x: unknown) => Row;
    let { error } = await sb.from(u.table).upsert(u.items.map(f), { onConflict: 'id' });
    // Kat sayısı sütunu sunucuda henüz yoksa ilan onsuz yazılır; sütun eklenince kendiliğinden yazılmaya başlar.
    if (error && u.table === 'listings' && missingFloors(error)) {
      floorsColumn.known = false;
      ({ error } = await sb.from(u.table).upsert(u.items.map(f), { onConflict: 'id' }));
    }
    fail(error);
  }
  for (const d of o.deletes) {
    const { error } = await sb.from(d.table).delete().in('id', d.ids);
    fail(error);
  }
  if (o.log.length) {
    const { error } = await sb.from('activity').upsert(o.log.map(logToRow), { onConflict: 'id', ignoreDuplicates: true });
    fail(error);
  }
  if (o.office) {
    if (me.role === 'owner') {
      const { error } = await sb.from('offices').update({ name: o.office.name, tel: o.office.tel }).eq('id', me.officeId);
      fail(error);
    }
    const { error } = await sb.from('members').update({ name: o.office.agent }).eq('user_id', me.userId);
    fail(error);
  }
}

/** Telefondaki fotoğrafı ofisin klasörüne yükler, herkese açık adresini döndürür. */
export async function uploadPhoto(sb: SupabaseClient, officeId: string, listingId: string, uri: string, mime = 'image/jpeg'): Promise<string> {
  const body = await (await fetch(uri)).arrayBuffer();
  const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
  const path = `${officeId}/${listingId}-${Date.now()}.${ext}`;
  const { error } = await sb.storage.from('photos').upload(path, body, { contentType: mime, upsert: true });
  fail(error);
  return sb.storage.from('photos').getPublicUrl(path).data.publicUrl;
}

const LOGO = '_logo';

/** Ofis logosunun adresi; yoksa boş. Önbellek yenilensin diye sonuna değişiklik zamanı eklenir. */
export async function loadLogo(sb: SupabaseClient, officeId: string): Promise<string> {
  const { data, error } = await sb.storage.from('photos').list(officeId, { search: LOGO, limit: 5 });
  if (error) return '';
  const f = (data ?? []).find((x) => x.name === LOGO);
  if (!f) return '';
  const v = (f as { updated_at?: string }).updated_at ?? '';
  return sb.storage.from('photos').getPublicUrl(`${officeId}/${LOGO}`).data.publicUrl + (v ? `?v=${encodeURIComponent(v)}` : '');
}

/** Logoyu ofisin klasörüne yükler. Üzerine yazma izni olmadığı için önce eskisi silinir. */
export async function uploadLogo(sb: SupabaseClient, officeId: string, uri: string, mime = 'image/png'): Promise<string> {
  const body = await (await fetch(uri)).arrayBuffer();
  if (body.byteLength > 2_000_000) throw new Error('Logo en çok 2 MB olabilir.');
  const path = `${officeId}/${LOGO}`;
  await sb.storage.from('photos').remove([path]);
  const { error } = await sb.storage.from('photos').upload(path, body, { contentType: mime });
  fail(error);
  return loadLogo(sb, officeId);
}

export async function removeLogo(sb: SupabaseClient, officeId: string): Promise<void> {
  const { error } = await sb.storage.from('photos').remove([`${officeId}/${LOGO}`]);
  fail(error);
}
