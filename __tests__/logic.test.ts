/// <reference types="jest" />
import { sampleState } from '../src/data/sample';
import type { Client, Listing } from '../src/data/types';
import { addDays, intlPhone, isTime, money, moneyTotals, parseDay, today, ymd } from '../src/lib/format';
import { matchScore, matchesForClient, topMatches } from '../src/lib/match';
import { listingShareText } from '../src/lib/share';
import { parseBackup, reducer } from '../src/state/Store';

const listing = (o: Partial<Listing> = {}): Listing => ({
  id: 'l1', title: 'Test 3+1', deal: 'Satılık', type: 'Daire', price: 10_000_000, rooms: '3+1', floor: '2', heat: 'Kombi', city: 'İstanbul',
  district: 'Kadıköy', hood: 'Moda', owner: '', ownerTel: '', status: 'Aktif', desc: '', photo: '', created: '2026-01-01', ...o,
});
const client = (o: Partial<Client> = {}): Client => ({
  id: 'c1', name: 'Ayşe', tel: '', kind: 'Alıcı', heat: 'Sıcak', type: 'Daire', rooms: '3+1', district: 'Kadıköy', budMin: 8_000_000, budMax: 12_000_000,
  note: '', created: '2026-01-01', last: '2026-01-01', ...o,
});

describe('eşleştirme puanı', () => {
  it('tüm kriterler uyunca 100', () => expect(matchScore(client(), listing())).toBe(100));
  it('para birimi farklıysa bütçe puanı verilmez', () => {
    expect(matchScore(client({ currency: 'EUR' }), listing())).toBeLessThan(100);
    expect(matchScore(client({ currency: 'EUR' }), listing({ currency: 'EUR' }))).toBe(100);
  });
  it('kiracı satılık ilanla eşleşmez', () => expect(matchScore(client({ kind: 'Kiracı' }), listing())).toBe(0));
  it('satıcı hiçbir ilanla eşleşmez', () => expect(matchScore(client({ kind: 'Satıcı' }), listing())).toBe(0));
  it('satılmış ilan eşleşmez', () => expect(matchScore(client(), listing({ status: 'Satıldı' }))).toBe(0));
  it('opsiyonlu ilan eşleşir', () => expect(matchScore(client(), listing({ status: 'Opsiyonlu' }))).toBe(100));
  it('bütçenin %10 üstü yarım bütçe puanı alır', () => expect(matchScore(client(), listing({ price: 13_000_000 }))).toBe(80));
  it('bütçenin çok üstü bütçe puanı almaz', () => expect(matchScore(client(), listing({ price: 20_000_000 }))).toBe(60));
  it('bir oda farkı kısmi puan', () => expect(matchScore(client(), listing({ rooms: '2+1' }))).toBe(88));
  it('belirtilmeyen kriter hesaba katılmaz', () => expect(matchScore(client({ type: '', rooms: '', district: '' }), listing({ district: 'Şişli' }))).toBe(100));
  it('üst bütçe yoksa sınırsız sayılır', () => expect(matchScore(client({ budMax: undefined }), listing({ price: 99_000_000 }))).toBe(100));
  it('%50 altını listelemez ve sıralar', () => {
    const ls = [listing({ id: 'a', district: 'Şişli', rooms: '1+1', type: 'Villa' }), listing({ id: 'b' }), listing({ id: 'c', rooms: '4+1' })];
    expect(matchesForClient(client(), ls).map((m) => m.listing.id)).toEqual(['b', 'c']);
  });
});

describe('örnek veriler', () => {
  const s = sampleState(new Date(2026, 11, 5));
  it('bugüne göre randevu kurar', () => expect(s.appts.filter((a) => a.date === '2026-12-05')).toHaveLength(3));
  it('her alıcı ve kiracı en az bir ilanla eşleşir', () => {
    for (const c of s.clients.filter((x) => x.kind === 'Alıcı' || x.kind === 'Kiracı')) expect(matchesForClient(c, s.listings).length).toBeGreaterThan(0);
  });
  it('panelde en çok 5 öneri', () => expect(topMatches(s.clients, s.listings).length).toBeLessThanOrEqual(5));
});

describe('durum', () => {
  const s0 = sampleState();
  it('yeni ilan başa eklenir ve kayda geçer', () => {
    const s = reducer(s0, { type: 'saveListing', listing: listing({ id: 'yeni' }) });
    expect(s.listings[0].id).toBe('yeni');
    expect(s.log[0].text).toContain('Yeni portföy');
  });
  it('ilan güncellenince sayısı değişmez', () => {
    const l = { ...s0.listings[0], price: 1 };
    const s = reducer(s0, { type: 'saveListing', listing: l });
    expect(s.listings).toHaveLength(s0.listings.length);
    expect(s.listings[0].price).toBe(1);
  });
  it('silinen müşterinin randevuları kalır, bağlantısı kopar', () => {
    const c = s0.clients[0];
    const s = reducer(s0, { type: 'deleteClient', id: c.id });
    expect(s.appts).toHaveLength(s0.appts.length);
    expect(s.appts.some((a) => a.clientId === c.id)).toBe(false);
  });
  it('tamamlanan randevu son görüşmeyi ileri taşır', () => {
    const a = s0.appts.find((x) => x.date === today())!;
    const before = s0.clients.find((c) => c.id === a.clientId)!;
    const s = reducer(s0, { type: 'toggleAppt', id: a.id });
    expect(s.appts.find((x) => x.id === a.id)!.done).toBe(true);
    expect(s.clients.find((c) => c.id === before.id)!.last).toBe(today());
  });
  it('görev ekle, tamamla, sil', () => {
    let s = reducer(s0, { type: 'addTask', text: 'Deneme', due: today() });
    const t = s.tasks[s.tasks.length - 1];
    s = reducer(s, { type: 'toggleTask', id: t.id });
    expect(s.tasks.find((x) => x.id === t.id)!.done).toBe(true);
    s = reducer(s, { type: 'deleteTask', id: t.id });
    expect(s.tasks.some((x) => x.id === t.id)).toBe(false);
  });
  it('tümünü silmek ofis bilgisini korur', () => {
    const s = reducer({ ...s0, office: { name: 'X Emlak', agent: 'A', tel: '1' } }, { type: 'clearAll' });
    expect(s.listings).toHaveLength(0);
    expect(s.office.name).toBe('X Emlak');
  });
  it('yedek gidip geri gelir', () => {
    const back = parseBackup(JSON.stringify(s0));
    expect(back?.listings).toHaveLength(s0.listings.length);
    expect(parseBackup('bozuk')).toBeNull();
    expect(parseBackup('{"listings":1}')).toBeNull();
  });
});

describe('biçim', () => {
  it('para birimiyle yazar ve ayrı toplar', () => {
    expect(money(14750000)).toBe('14.750.000 TL');
    expect(money(250000, 'EUR')).toBe('250.000 €');
    expect(moneyTotals([{ price: 100, currency: 'USD' }, { price: 5 }, { price: 50, currency: 'USD' }])).toBe('5 TL · 150 $');
  });
  it('yerel tarih', () => expect(ymd(parseDay('2026-03-01'))).toBe('2026-03-01'));
  it('gün ekleme ay sonunu geçer', () => expect(addDays(1, new Date(2026, 0, 31))).toBe('2026-02-01'));
  it('saat doğrulama', () => {
    expect(isTime('09:30')).toBe(true);
    expect(isTime('24:00')).toBe(false);
    expect(isTime('9:30')).toBe(false);
  });
  it('telefon uluslararası biçim', () => {
    expect(intlPhone('0532 555 01 12')).toBe('905325550112');
    expect(intlPhone('+90 532 555 01 12')).toBe('905325550112');
    expect(intlPhone('532 555 01 12')).toBe('905325550112');
  });
  it('paylaşım metni ofis bilgisini içerir', () => {
    const t = listingShareText(listing(), { name: 'Deniz Emlak', agent: 'Ali', tel: '0216 555 00 00' });
    expect(t).toContain('SATILIK DAİRE');
    expect(t).toContain('Deniz Emlak – Ali');
    expect(t).toContain('0216 555 00 00');
  });
});
