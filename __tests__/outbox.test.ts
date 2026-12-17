/// <reference types="jest" />
import { sampleState } from '../src/data/sample';
import type { CrmState } from '../src/data/types';
import { offlineText, signOutWarning } from '../src/lib/offline';
import { fromRow, toRow, type Row, type Table } from '../src/lib/rows';
import { parseBackup, reducer } from '../src/state/Store';
import { cacheText, changedFields, describeRebase, parsePending, pendingCount, pendingOf, readCache, rebase, restoreSynced } from '../src/state/outbox';
import { diff, isEmpty, markSynced, snapshot, TABLES } from '../src/state/sync';

const base = () => sampleState(new Date(2026, 11, 8));
/** Sunucudan gelmiş gibi: satıra çevrilip geri okunmuş yeni nesneler. */
const fromServer = (s: CrmState): CrmState => {
  const out = { ...s, log: s.log.map((e) => ({ ...e })) } as CrmState;
  for (const t of TABLES) (out as unknown as Record<Table, unknown[]>)[t] = (s[t] as { id: string }[]).map((x) => fromRow[t](JSON.parse(JSON.stringify((toRow[t] as (v: unknown) => Row)(x)))));
  return out;
};
const edit = (s: CrmState, id: string, patch: object) => reducer(s, { type: 'saveListing', listing: { ...s.listings.find((l) => l.id === id)!, ...patch } });

describe('bekleyen değişiklikler (giden kutusu)', () => {
  it('çevrimdışı düzenleme bekleyen olarak görünür ve uygulama kapanıp açılınca kaybolmaz', () => {
    const s0 = base();
    const sy = snapshot(s0);
    const l = s0.listings[0];
    let s1 = edit(s0, l.id, { price: 999 });
    s1 = reducer(s1, { type: 'deleteClient', id: s0.clients[0].id });
    s1 = reducer(s1, { type: 'addTask', text: 'Yeni', due: '2026-12-20' });
    const p = pendingOf(sy, s1);
    expect(pendingCount(p)).toBe(4); // ilan, silinen müşteri, müşteriye bağlı randevuların bağlantısı ve yeni görev
    expect(p.upserts.find((u) => u.id === l.id)?.base).toBe(l);

    // Telefona yaz, uygulamayı kapat, aç.
    const back = readCache(cacheText(s1, p), parseBackup)!;
    const sy2 = restoreSynced(back.state, back.pending);
    const want = diff(sy, s1), got = diff(sy2, back.state);
    expect(got.upserts.map((u) => [u.table, u.items.map((x) => x.id)])).toEqual(want.upserts.map((u) => [u.table, u.items.map((x) => x.id)]));
    expect(got.deletes).toEqual(want.deletes);
    expect(got.log.map((e) => e.id)).toEqual(want.log.map((e) => e.id));
  });

  it('gönderildikten sonra bekleyen kalmaz', () => {
    const s0 = base();
    const sy = snapshot(s0);
    const s1 = edit(s0, s0.listings[0].id, { price: 5 });
    markSynced(sy, diff(sy, s1));
    expect(pendingCount(pendingOf(sy, s1))).toBe(0);
  });

  it('eski biçimli kopya okunur; bekleyen yok sayılır', () => {
    const s0 = base();
    const r = readCache(JSON.stringify(s0), parseBackup)!;
    expect(r.state.listings).toHaveLength(s0.listings.length);
    expect(r.pending).toBeNull();
    expect(readCache('bozuk{', parseBackup)).toBeNull();
    expect(readCache(null, parseBackup)).toBeNull();
  });

  it('bozuk bekleyen kayıtlar atılır', () => {
    const p = parsePending({ upserts: [{ table: 'listings', id: 'a', base: null }, { table: 'x', id: 'b', base: null }, { table: 'clients', id: 3 }], deletes: [{ table: 'tasks', base: { id: 't' } }, { table: 'tasks' }], log: ['e', 5] });
    expect(p).toEqual({ upserts: [{ table: 'listings', id: 'a', base: null }], deletes: [{ table: 'tasks', base: { id: 't' } }], log: ['e'] });
    expect(parsePending('x')).toBeNull();
  });
});

describe('bağlantı gelince alan bazında birleştirme', () => {
  it('bekleyen yoksa sunucudaki hal aynen gelir, gönderilecek bir şey kalmaz', () => {
    const s0 = base();
    const srv = fromServer(edit(s0, s0.listings[1].id, { status: 'Opsiyonlu' }));
    const r = rebase(snapshot(s0), s0, srv);
    expect(r.applied).toBe(0);
    expect(r.state.listings.find((l) => l.id === s0.listings[1].id)?.status).toBe('Opsiyonlu');
    expect(isEmpty(diff(r.synced, r.state))).toBe(true);
    expect(describeRebase(r)).toBe('');
  });

  it('farklı alanlar: ikisinin değişikliği de korunur', () => {
    const s0 = base();
    const l = s0.listings[0];
    const local = edit(s0, l.id, { price: 7_500_000 });
    const srv = fromServer(edit(s0, l.id, { ownerTel: '0532 000 00 00' }));
    const r = rebase(snapshot(s0), local, srv);
    const m = r.state.listings.find((x) => x.id === l.id)!;
    expect(m.price).toBe(7_500_000);
    expect(m.ownerTel).toBe('0532 000 00 00');
    expect(r.conflicts).toEqual([]);
    const o = diff(r.synced, r.state);
    expect(o.upserts).toEqual([{ table: 'listings', items: [m] }]);
  });

  it('aynı alan: bu telefondaki değer yazılır, çakışma bildirilir', () => {
    const s0 = base();
    const l = s0.listings[0];
    const r = rebase(snapshot(s0), edit(s0, l.id, { price: 1 }), fromServer(edit(s0, l.id, { price: 2 })));
    expect(r.state.listings.find((x) => x.id === l.id)!.price).toBe(1);
    expect(r.conflicts).toEqual([{ table: 'listings', id: l.id, label: l.title, kind: 'field', fields: ['price'] }]);
    expect(describeRebase(r)).toContain('aynı bilgiyi ofisten biri de değiştirmişti');
  });

  it('başkası sildiyse, düzenlenen kayıt geri eklenir', () => {
    const s0 = base();
    const l = s0.listings[0];
    const srv = fromServer(reducer(s0, { type: 'deleteListing', id: l.id }));
    const r = rebase(snapshot(s0), edit(s0, l.id, { price: 3 }), srv);
    expect(r.state.listings.some((x) => x.id === l.id)).toBe(true);
    expect(r.conflicts[0]).toMatchObject({ kind: 'restored', id: l.id });
    expect(diff(r.synced, r.state).upserts[0].items.map((x) => x.id)).toContain(l.id);
  });

  it('bu telefonda silinen kayıt sunucudan da silinir', () => {
    const s0 = base();
    const l = s0.listings[2];
    const r = rebase(snapshot(s0), reducer(s0, { type: 'deleteListing', id: l.id }), fromServer(s0));
    expect(r.state.listings.some((x) => x.id === l.id)).toBe(false);
    expect(r.conflicts).toEqual([]);
    expect(diff(r.synced, r.state).deletes).toEqual([{ table: 'listings', ids: [l.id] }]);
  });

  it('silinen kaydı bu arada başkası değiştirdiyse silinmez, kullanıcıya söylenir', () => {
    const s0 = base();
    const l = s0.listings[2];
    const r = rebase(snapshot(s0), reducer(s0, { type: 'deleteListing', id: l.id }), fromServer(edit(s0, l.id, { title: 'Yeni başlık' })));
    expect(r.state.listings.find((x) => x.id === l.id)?.title).toBe('Yeni başlık');
    expect(r.conflicts).toEqual([expect.objectContaining({ kind: 'kept', fields: ['title'] })]);
    expect(diff(r.synced, r.state).deletes).toEqual([]);
    expect(describeRebase(r)).toContain('silinmedi');
  });

  it('çevrimdışı eklenenler ve hareket kayıtları gönderilir; sunucudaki yenilikler de gelir', () => {
    const s0 = base();
    const local = reducer(s0, { type: 'addTask', text: 'Tapu randevusu', due: '2026-12-21' });
    const other = reducer(s0, { type: 'addTask', text: 'Başkasının görevi', due: '' });
    const r = rebase(snapshot(s0), local, fromServer(other));
    const texts = r.state.tasks.map((t) => t.text);
    expect(texts).toEqual(expect.arrayContaining(['Tapu randevusu', 'Başkasının görevi']));
    const o = diff(r.synced, r.state);
    expect(o.upserts).toEqual([{ table: 'tasks', items: [expect.objectContaining({ text: 'Tapu randevusu' })] }]);
    expect(o.log.map((e) => e.text)).toContain('Görev eklendi: Tapu randevusu');
    expect(r.state.log.map((e) => e.text)).toContain('Görev eklendi: Başkasının görevi');
    expect(describeRebase(r)).toBe('İnternetsizken yaptığın değişiklik kaydedildi.');
  });

  it('değişen alanlar veritabanı adlarıyla bulunur', () => {
    const s0 = base();
    const l = s0.listings[0];
    expect(changedFields('listings', l, { ...l, ownerTel: 'x', price: l.price + 1 } as typeof l)).toEqual(['price', 'owner_tel']);
  });
});

describe('metinler', () => {
  it('çevrimdışı şeridi ve çıkış uyarısı', () => {
    expect(offlineText(0)).toBe('Çevrimdışı: telefondaki son kopya gösteriliyor.');
    expect(offlineText(3)).toContain('3 değişiklik bağlantı gelince kaydedilecek.');
    expect(signOutWarning(0)).toBe('');
    expect(signOutWarning(2)).toContain('2 değişiklik henüz ofise kaydedilmedi');
  });
});
