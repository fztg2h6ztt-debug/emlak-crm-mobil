/// <reference types="jest" />
import { sampleState } from '../src/data/sample';
import type { CrmState } from '../src/data/types';
import { fromRow, logToRow, rowToLog, sameRecord, toRow, type Row, type Table } from '../src/lib/rows';
import { parseBackup, reducer } from '../src/state/Store';
import { diff, emptySynced, isEmpty, markSynced, snapshot } from '../src/state/sync';

const base = () => sampleState(new Date(2026, 11, 8));

describe('satır çevirisi', () => {
  const s = base();
  it.each(['listings', 'clients', 'appts', 'tasks'] as Table[])('%s gidip geri gelince aynı', (t) => {
    for (const x of s[t]) {
      const row = (toRow[t] as (v: unknown) => Row)(x);
      // Para birimi olmayan eski kayıtlar TL olarak geri gelir.
      const want = t === 'listings' || t === 'clients' ? { ...x, currency: (x as { currency?: string }).currency ?? 'TRY' } : x;
      expect(fromRow[t](JSON.parse(JSON.stringify(row)))).toEqual(want);
    }
  });
  it('boş tarih ve bağlantılar null yazılır', () => {
    expect(toRow.tasks({ id: 't', text: 'x', due: '', done: false } as never)).toMatchObject({ due: null });
    expect(toRow.appts({ ...s.appts[0], clientId: '', listingId: '' } as never)).toMatchObject({ client_id: null, listing_id: null });
    expect(toRow.clients({ ...s.clients[0], last: '', budMin: undefined } as never)).toMatchObject({ last: null, bud_min: null });
  });
  it('sunucunun eklediği alanlar karşılaştırmayı bozmaz', () => {
    const l = s.listings[0];
    const fromServer = fromRow.listings({ ...(toRow.listings as (v: unknown) => Row)(l), office_id: 'o', created_by: 'u', updated_at: '2026-12-08T10:00:00Z' });
    expect(sameRecord('listings', l, fromServer)).toBe(true);
    expect(sameRecord('listings', l, { ...l, price: 1 })).toBe(false);
  });
  it('hareket kaydı yazanın adını taşır', () => {
    const e = rowToLog({ ...logToRow({ id: 'x', t: 1765190400000, text: 'Yeni portföy' }), user_id: 'u1' }, { u1: 'Berk' });
    expect(e).toEqual({ id: 'x', t: 1765190400000, text: 'Yeni portföy', by: 'Berk' });
  });
});

describe('fark bulma', () => {
  it('sunucuyla aynı durumda gönderilecek bir şey yok', () => {
    const s = base();
    expect(isEmpty(diff(snapshot(s), s))).toBe(true);
  });

  it('yeni ofise aktarımda her şey bağımlılık sırasıyla gönderilir', () => {
    const s = base();
    const o = diff(emptySynced(s.office), s);
    expect(o.upserts.map((u) => u.table)).toEqual(['listings', 'clients', 'appts', 'tasks']);
    expect(o.upserts[0].items).toHaveLength(s.listings.length);
    expect(o.deletes).toEqual([]);
    expect(o.log).toHaveLength(1);
  });

  it('yalnızca değişen kayıt gönderilir', () => {
    const s0 = base();
    const sy = snapshot(s0);
    const s1 = reducer(s0, { type: 'toggleTask', id: s0.tasks[0].id });
    const o = diff(sy, s1);
    expect(o.upserts).toEqual([{ table: 'tasks', items: [s1.tasks[0]] }]);
    expect(o.log.map((e) => e.text)).toEqual([`Görev tamamlandı: ${s0.tasks[0].text}`]);
  });

  it('müşteri silinince randevular önce güncellenir, müşteri sonra silinir', () => {
    const s0 = base();
    const sy = snapshot(s0);
    const c = s0.clients[0];
    const s1 = reducer(s0, { type: 'deleteClient', id: c.id });
    const o = diff(sy, s1);
    expect(o.upserts.map((u) => u.table)).toEqual(['appts']);
    expect(o.upserts[0].items.every((a) => (a as unknown as { clientId: string }).clientId === '')).toBe(true);
    expect(o.deletes).toEqual([{ table: 'clients', ids: [c.id] }]);
  });

  it('gönderim sonrası aynı değişiklik tekrar gönderilmez', () => {
    const s0 = base();
    const sy = snapshot(s0);
    const s1 = reducer(s0, { type: 'addTask', text: 'Yeni', due: '2026-12-09' });
    const o = diff(sy, s1);
    markSynced(sy, o);
    expect(isEmpty(diff(sy, s1))).toBe(true);
  });

  it('gönderim sürerken yapılan değişiklik bir sonraki turda gider', () => {
    const s0 = base();
    const sy = snapshot(s0);
    const s1 = reducer(s0, { type: 'toggleTask', id: s0.tasks[0].id });
    const o1 = diff(sy, s1);
    const s2 = reducer(s1, { type: 'toggleTask', id: s0.tasks[0].id }); // geri aldı
    markSynced(sy, o1);
    const o2 = diff(sy, s2);
    expect(o2.upserts).toEqual([{ table: 'tasks', items: [s2.tasks[0]] }]);
    expect((o2.upserts[0].items[0] as unknown as { done: boolean }).done).toBe(s0.tasks[0].done);
  });

  it('sunucudan gelen değişiklik geri gönderilmez', () => {
    const s0 = base();
    const sy = snapshot(s0);
    const row = { ...s0.listings[0], price: 1 };
    sy.rows.listings.set(row.id, row); // Store, gelen kaydı önce synced'e yazar
    const s1 = reducer(s0, { type: 'remoteUpsert', table: 'listings', row });
    expect(s1.listings.find((l) => l.id === row.id)).toBe(row);
    expect(isEmpty(diff(sy, s1))).toBe(true);
    sy.rows.clients.delete(s0.clients[1].id);
    const s2 = reducer(s1, { type: 'remoteDelete', table: 'clients', id: s0.clients[1].id });
    expect(isEmpty(diff(sy, s2))).toBe(true);
  });

  it('yerelde kırpılan eski hareketler sunucudan silinmez', () => {
    let s: CrmState = base();
    const sy = snapshot(s);
    for (let i = 0; i < 60; i++) s = reducer(s, { type: 'addTask', text: `G${i}`, due: '' });
    const o = diff(sy, s);
    expect(o.log).toHaveLength(50);
    expect(o.log[0].text).toBe('Görev eklendi: G10'); // eskiden yeniye
  });

  it('ofis adı ve danışman adı değişikliği gönderilir', () => {
    const s0 = base();
    const sy = snapshot(s0);
    const s1 = reducer(s0, { type: 'setOffice', office: { ...s0.office, agent: 'Ali' } });
    expect(diff(sy, s1).office).toEqual({ ...s0.office, agent: 'Ali' });
  });
});

describe('ortak kullanım için durum işlemleri', () => {
  it('aktarım var olan kayıtları ezmez, yenileri ekler', () => {
    const s0 = base();
    const local = { ...base(), listings: [{ ...s0.listings[0], title: 'Değişmiş' }, ...base().listings] };
    const s1 = reducer(s0, { type: 'merge', state: local });
    expect(s1.listings.find((l) => l.id === s0.listings[0].id)!.title).toBe(s0.listings[0].title);
    expect(s1.listings).toHaveLength(s0.listings.length + local.listings.length - 1);
  });
  it('başkasının hareketi bir kez ve tarih sırasıyla eklenir', () => {
    const s0 = base();
    const e = { id: 'r1', t: Date.now() + 1000, text: 'Yeni müşteri: X', by: 'Berk' };
    const s1 = reducer(reducer(s0, { type: 'remoteLog', entry: e }), { type: 'remoteLog', entry: e });
    expect(s1.log.filter((x) => x.id === 'r1')).toHaveLength(1);
    expect(s1.log[0].id).toBe('r1');
  });
  it('kendi hareketlerimize danışman adı eklenir', () => {
    const s0 = { ...base(), office: { name: 'O', tel: '', agent: 'Ali' } };
    expect(reducer(s0, { type: 'called', id: s0.clients[0].id }).log[0].by).toBe('Ali');
  });
  it('eski yedeklerde kimliksiz hareketlere kimlik verilir', () => {
    const s = parseBackup(JSON.stringify({ listings: [], clients: [], log: [{ t: 1, text: 'a' }] }));
    expect(s!.log[0].id).toBeTruthy();
  });
});
