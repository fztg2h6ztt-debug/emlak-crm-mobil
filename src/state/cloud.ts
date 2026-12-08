// Supabase ile konuşan işlemler: üyelik, tüm kayıtları çekme, değişiklikleri gönderme, fotoğraf.
import type { SupabaseClient } from '@supabase/supabase-js';

import type { CrmState } from '../data/types';
import { fromRow, logToRow, rowToLog, toRow, type Row } from '../lib/rows';
import type { Ops } from './sync';

export interface Me {
  userId: string;
  email: string;
  officeId: string;
  role: 'owner' | 'agent';
  name: string;
  joinCode: string;
}

export interface Member {
  userId: string;
  name: string;
  role: 'owner' | 'agent';
}

const fail = (error: unknown) => {
  if (error) throw error;
};

export async function loadMembership(sb: SupabaseClient, userId: string, email: string): Promise<{ me: Me; officeName: string; officeTel: string } | null> {
  const { data, error } = await sb.from('members').select('office_id, name, role, offices(name, tel, join_code)').eq('user_id', userId).maybeSingle();
  fail(error);
  if (!data) return null;
  const o = (Array.isArray(data.offices) ? data.offices[0] : data.offices) as { name: string; tel: string; join_code: string } | null;
  return {
    me: { userId, email, officeId: String(data.office_id), role: data.role as Me['role'], name: String(data.name ?? ''), joinCode: o?.join_code ?? '' },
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
    const { error } = await sb.from(u.table).upsert(u.items.map(f), { onConflict: 'id' });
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
