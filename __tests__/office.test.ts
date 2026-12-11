/// <reference types="jest" />
import type { Appointment, Client, Listing } from '../src/data/types';
import { apptReminderText, clientsCsv, filterListings, followUps, shownListings, toCsv, withUsed } from '../src/lib/office';
import { SB_ACCOUNT, listingShareText, sahibindenSearch, sbSlug } from '../src/lib/share';

const listing = (o: Partial<Listing> = {}): Listing => ({
  id: 'l1', title: 'Moda 3+1', deal: 'Satılık', type: 'Daire', price: 10_000_000, rooms: '3+1', floor: '2', heat: 'Kombi', city: 'İstanbul',
  district: 'Kadıköy', hood: 'Moda', owner: '', ownerTel: '', status: 'Aktif', desc: '', photo: '', created: '2026-01-01', ...o,
});
const client = (o: Partial<Client> = {}): Client => ({
  id: 'c1', name: 'Ayşe Kaya', tel: '0532 000 00 00', kind: 'Alıcı', heat: 'Sıcak', type: '', rooms: '', district: '', note: '', created: '2026-01-01', last: '2026-12-01', ...o,
});
const appt = (o: Partial<Appointment> = {}): Appointment => ({ id: 'a1', date: '2026-12-10', time: '14:00', kind: 'Yer gösterme', clientId: 'c1', listingId: 'l1', note: '', done: true, ...o });

describe('aranacak müşteriler', () => {
  it('sıcak müşteri 3 günde, soğuk 30 günde aranır', () => {
    const r = followUps([client({ id: 'a', last: '2026-12-08' }), client({ id: 'b', heat: 'Soğuk', last: '2026-12-01' }), client({ id: 'c', last: '2026-12-10' })], '2026-12-11');
    expect(r.map((f) => f.client.id)).toEqual(['a']);
    expect(r[0].days).toBe(3);
  });
  it('en çok geciken önce gelir', () => {
    const r = followUps([client({ id: 'a', last: '2026-12-05' }), client({ id: 'b', heat: 'Ilık', last: '2026-11-01' })], '2026-12-11');
    expect(r.map((f) => f.client.id)).toEqual(['b', 'a']);
  });
  it('hiç görüşülmediyse kayıt tarihi sayılır', () => {
    expect(followUps([client({ last: '', created: '2026-12-01' })], '2026-12-11')).toHaveLength(1);
  });
});

describe('ilçe listesi', () => {
  it('kayıtlarda kullanılan ilçeleri ekler, tekrar etmez', () => {
    expect(withUsed(['Kadıköy', 'Şişli'], ['Çankaya', 'Kadıköy', ''])).toEqual(['Çankaya', 'Kadıköy', 'Şişli']);
  });
});

describe('portföy filtresi', () => {
  const ls = [listing({ id: 'a', price: 5_000_000, net: 80 }), listing({ id: 'b', price: 12_000_000, net: 140, rooms: '4+1' }), listing({ id: 'c', price: 9_000_000, gross: 120 })];
  it('fiyat aralığı', () => expect(filterListings(ls, { priceMin: 6_000_000, priceMax: 10_000_000 }).map((l) => l.id)).toEqual(['c']));
  it('en az m², net yoksa brüt', () => expect(filterListings(ls, { m2Min: 100 }).map((l) => l.id)).toEqual(['b', 'c']));
  it('oda', () => expect(filterListings(ls, { rooms: '4+1' }).map((l) => l.id)).toEqual(['b']));
  it('şehirde arama', () => expect(filterListings([listing({ city: 'Ankara' })], { q: 'ankara' })).toHaveLength(1));
});

describe('gösterilen ilanlar', () => {
  it('yalnızca tamamlanmış yer göstermeler, ilan başına en son tarih', () => {
    const r = shownListings('c1', [
      appt({ id: '1', date: '2026-12-01' }),
      appt({ id: '2', date: '2026-12-09' }),
      appt({ id: '3', listingId: 'l2', done: false }),
      appt({ id: '4', listingId: 'l3', kind: 'Telefon' }),
      appt({ id: '5', clientId: 'c2', listingId: 'l4' }),
    ]);
    expect(r).toEqual([{ listingId: 'l1', date: '2026-12-09' }]);
  });
});

describe('randevu hatırlatması', () => {
  it('ad, gün, saat ve ilanı içerir', () => {
    const t = apptReminderText(appt(), client(), listing(), { name: 'Deniz Emlak', agent: 'Salih', tel: '0212 000 00 00' });
    expect(t).toContain('Merhaba Ayşe,');
    expect(t).toContain('10 Aralık Perşembe saat 14:00');
    expect(t).toContain('Moda 3+1 (Kadıköy / Moda) için yer gösterme');
    expect(t).toContain('Salih · Deniz Emlak');
  });
});

describe('Excel dışa aktarma', () => {
  it('noktalı virgül, tırnak ve satır sonu kaçışı', () => {
    expect(toCsv(['a', 'b'], [['x;y', 'say "hi"'], [1, undefined]])).toBe('a;b\r\n"x;y";"say ""hi"""\r\n1;');
  });
  it('müşteri başlığı ve satırı', () => {
    const csv = clientsCsv([client()]).split('\r\n');
    expect(csv[0].startsWith('Ad soyad;Telefon')).toBe(true);
    expect(csv[1].startsWith('Ayşe Kaya;0532 000 00 00;Alıcı;Sıcak')).toBe(true);
  });
});

describe('ilan metni', () => {
  it('İstanbul dışındaki şehri yazar', () => {
    const o = { name: '', agent: '', tel: '' };
    expect(listingShareText(listing({ city: 'Ankara', district: 'Çankaya', hood: '' }), o)).toContain('📍 Ankara / Çankaya');
    expect(listingShareText(listing(), o)).toContain('📍 Kadıköy / Moda');
  });
});

import { addMonths, authExpiring, commissionSummary, fromDmy, toDmy } from '../src/lib/office';
import { listingPhotos, listingToRow, rowToListing } from '../src/lib/rows';

describe('tarih yazımı', () => {
  it('GG.AA.YYYY çevirisi', () => {
    expect(fromDmy('5.3.2027')).toBe('2027-03-05');
    expect(fromDmy('31.02.2027')).toBe('');
    expect(fromDmy('abc')).toBe('');
    expect(toDmy('2027-03-05')).toBe('05.03.2027');
  });
  it('ay ekleme ay sonunu taşırmaz', () => {
    expect(addMonths(1, '2027-01-31')).toBe('2027-02-28');
    expect(addMonths(6, '2026-12-11')).toBe('2027-06-11');
  });
});

describe('yetki belgesi', () => {
  it('15 gün içinde biten ve geçmiş aktif ilanlar', () => {
    const r = authExpiring(
      [listing({ id: 'a', authUntil: '2026-12-20' }), listing({ id: 'b', authUntil: '2026-12-01' }), listing({ id: 'c', authUntil: '2027-03-01' }), listing({ id: 'd', authUntil: '2026-12-15', status: 'Satıldı' })],
      '2026-12-11',
    );
    expect(r.map((x) => [x.listing.id, x.left])).toEqual([['b', -10], ['a', 9]]);
  });
});

describe('komisyon', () => {
  it('bu ayın ve tahsil edilmeyenlerin toplamı', () => {
    const s = commissionSummary(
      [
        listing({ id: 'a', status: 'Satıldı', closedAt: '2026-12-03', commission: 400_000, commissionPaid: true }),
        listing({ id: 'b', status: 'Kiralandı', closedAt: '2026-11-20', commission: 50_000 }),
        listing({ id: 'c', status: 'Aktif', commission: 99 }),
      ],
      '2026-12-11',
    );
    expect(s.monthCount).toBe(1);
    expect(s.month).toBe('400.000 TL');
    expect(s.unpaidCount).toBe(1);
    expect(s.unpaid).toBe('50.000 TL');
  });
});

describe('fotoğraflar', () => {
  it('eski kayıtta kapak listeye girer, yeni kapak başa alınır', () => {
    expect(listingPhotos({ photo: 'a', photos: undefined })).toEqual(['a']);
    expect(listingPhotos({ photo: 'a', photos: ['b', 'a'] })).toEqual(['b', 'a']);
    expect(listingPhotos({ photo: 'x', photos: ['b'] })).toEqual(['x', 'b']);
  });
  it('satıra kapak ve liste birlikte yazılır, geri okunur', () => {
    const l = listing({ currency: 'TRY', photo: 'p1', photos: ['p1', 'p2'], authUntil: '2027-01-01', commission: 5, commissionPaid: true, buyerId: 'c9' });
    const r = listingToRow(l);
    expect(r.photo).toBe('p1');
    expect(r.photos).toEqual(['p1', 'p2']);
    expect(rowToListing(r)).toEqual(l);
  });
});

describe('sahibinden metni', () => {
  it('formdaki alanları sırayla yazar, boşları atlar', () => {
    const { sahibindenText } = require('../src/lib/share');
    const t = sahibindenText({ id: 'x', title: 'Moda 3+1', deal: 'Satılık', type: 'Daire', price: 1000, currency: 'TRY', gross: 120, rooms: '3+1', floor: '', heat: '', city: 'İstanbul', district: 'Kadıköy', hood: '', owner: '', ownerTel: '', status: 'Aktif', desc: 'Deniz manzaralı', photo: '', created: '2026-12-11' });
    expect(t).toContain('Kategori: Emlak > Konut > Satılık > Daire');
    expect(t).toContain('Fiyat: 1000 TL');
    expect(t).not.toContain('Isıtma');
    expect(t.endsWith('Deniz manzaralı')).toBe(true);
  });
});

describe('sahibinden bağlantısı', () => {
  const { sahibindenLink } = require('../src/lib/share');
  it('bağlantıdan ilan numarasını çıkarır', () => {
    expect(sahibindenLink('https://www.sahibinden.com/ilan/emlak-konut-satilik-moda-3-1-1234567890/detay')).toEqual({
      url: 'https://www.sahibinden.com/ilan/emlak-konut-satilik-moda-3-1-1234567890/detay', no: '1234567890',
    });
    expect(sahibindenLink('sahibinden.com/ilan/x-1234567890/detay').url).toBe('https://sahibinden.com/ilan/x-1234567890/detay');
  });
  it('yalnızca ilan numarası yazılınca da sahibinden adresini verir', () => {
    const want = { no: '1234567890', url: 'https://www.sahibinden.com/1234567890' };
    expect(sahibindenLink(' 1234567890 ')).toEqual(want);
    expect(sahibindenLink('#1234567890')).toEqual(want);
    expect(sahibindenLink('İlan No: 1234 567 890')).toEqual(want);
    expect(sahibindenLink('ilan numarası 1234567890')).toEqual(want);
    expect(sahibindenLink('12345')).toEqual({});
    expect(sahibindenLink('abc 1234567890')).toEqual({});
  });
  it('başka siteye giden bağlantıyı kabul etmez', () => {
    expect(sahibindenLink('https://sahibinden.com.kotu.site/ilan/1')).toEqual({});
    expect(sahibindenLink('https://example.com/sahibinden.com')).toEqual({});
    expect(sahibindenLink('')).toEqual({});
  });
  it('veritabanı satırına gidip gelir', () => {
    const { listingToRow, rowToListing } = require('../src/lib/rows');
    const l = { id: 'x', title: 't', deal: 'Satılık', type: 'Daire', price: 1, currency: 'TRY', rooms: '', floor: '', heat: '', city: '', district: 'K', hood: '', owner: '', ownerTel: '', status: 'Aktif', desc: '', photo: '', created: '2026-12-11', sahibinden: '1234567890' };
    expect(rowToListing(listingToRow(l, 'o')).sahibinden).toBe('1234567890');
  });
});

describe('görüşme notları', () => {
  const { reducer } = require('../src/state/Store');
  const { cleanNotes, clientToRow, rowToClient } = require('../src/lib/rows');
  const client = { id: 'c1', name: 'Ayşe Kaya', tel: '', kind: 'Alıcı', heat: 'Ilık', type: '', rooms: '', district: '', note: '', created: '2026-12-01', last: '2026-12-05' };
  const base = { listings: [], clients: [client], appts: [], tasks: [], log: [], office: { name: 'Ofis', agent: 'Salih', tel: '' } };

  it('not ekler, en yenisi önce, görüşme tarihini ileri taşır', () => {
    let s = reducer(base, { type: 'addNote', clientId: 'c1', note: { id: 'n1', date: '2026-12-10', kind: 'Telefon', text: 'Bütçe 5 milyon' } });
    s = reducer(s, { type: 'addNote', clientId: 'c1', note: { id: 'n2', date: '2026-12-11', kind: 'Yüz yüze', text: 'Moda dairesini gördü' } });
    const c = s.clients[0];
    expect(c.notes.map((n: { id: string }) => n.id)).toEqual(['n2', 'n1']);
    expect(c.notes[0].by).toBe('Salih');
    expect(c.last).toBe('2026-12-11');
    expect(s.log[0].text).toBe('Görüşme notu: Ayşe Kaya');
  });
  it('düz not görüşme tarihini değiştirmez, silme çalışır', () => {
    let s = reducer(base, { type: 'addNote', clientId: 'c1', note: { id: 'n1', date: '2026-12-11', kind: 'Not', text: 'Kredi onayı bekliyor' } });
    expect(s.clients[0].last).toBe('2026-12-05');
    s = reducer(s, { type: 'deleteNote', clientId: 'c1', noteId: 'n1' });
    expect(s.clients[0].notes).toBeUndefined();
  });
  it('bozuk kayıtları atar ve veritabanına gidip gelir', () => {
    expect(cleanNotes([{ id: 'a', date: 'dün', kind: 'Telefon', text: 'x' }, null, 'x', { id: 'b', date: '2026-12-11', kind: 'Bilinmeyen', text: 'y' }])).toEqual([
      { id: 'b', date: '2026-12-11', kind: 'Not', text: 'y' },
    ]);
    const c = { ...client, notes: [{ id: 'n1', date: '2026-12-11', kind: 'Telefon', text: 'Aradım', by: 'Salih' }] };
    expect(rowToClient(clientToRow(c))).toEqual({ ...c, currency: 'TRY' });
    expect(rowToClient(clientToRow(client)).notes).toBeUndefined();
  });
});

describe('sahibindenSearch', () => {
  const base = { kind: 'Alıcı' as const, type: '', rooms: '', district: '', currency: 'TRY' as const };
  it('alıcı için satılık daire, ilçe, oda ve bütçeyle adres kurar', () => {
    const r = sahibindenSearch({ ...base, type: 'Daire', rooms: '2+1', district: 'Kadıköy', budMin: 3000000, budMax: 5000000 })!;
    expect(r.url).toBe('https://www.sahibinden.com/satilik-daire/istanbul-kadikoy?a20=38470&price_min=3000000&price_max=5000000');
    expect(r.skipped).toEqual([]);
  });
  it('kiracı için kiralık arar, Türkçe harfleri sadeleştirir', () => {
    const r = sahibindenSearch({ ...base, kind: 'Kiracı', type: 'Daire', rooms: '3+1', district: 'Küçükçekmece', budMax: 40000 })!;
    expect(r.url).toBe('https://www.sahibinden.com/kiralik-daire/istanbul-kucukcekmece?a20=38474&price_max=40000');
  });
  it('tip ve ilçe yoksa tüm satılık konutta İstanbul geneli arar', () => {
    expect(sahibindenSearch(base)!.url).toBe('https://www.sahibinden.com/satilik/istanbul');
  });
  it('dolar ve euro bütçeyi para birimiyle, diğerlerini atlar', () => {
    expect(sahibindenSearch({ ...base, budMax: 300000, currency: 'USD' })!.url).toBe('https://www.sahibinden.com/satilik/istanbul?price_max=300000&price_currency=2');
    const g = sahibindenSearch({ ...base, budMax: 300000, currency: 'GBP' })!;
    expect(g.url).toBe('https://www.sahibinden.com/satilik/istanbul');
    expect(g.skipped.length).toBe(1);
  });
  it('arsa ve işyerinde oda süzgeci koymaz', () => {
    const r = sahibindenSearch({ ...base, type: 'Arsa', rooms: '2+1', district: 'Şile' })!;
    expect(r.url).toBe('https://www.sahibinden.com/satilik-arsa/istanbul-sile');
    expect(r.skipped).toEqual(['oda 2+1']);
  });
  it('satıcı ve ev sahibi için düğme yok', () => {
    expect(sahibindenSearch({ ...base, kind: 'Satıcı' })).toBeNull();
    expect(sahibindenSearch({ ...base, kind: 'Ev sahibi' })).toBeNull();
  });
  it('ilçe adlarını sahibinden biçimine çevirir', () => {
    expect(['Şişli', 'Üsküdar', 'Eyüpsultan', 'Beyoğlu', 'Çatalca', 'Ataşehir'].map(sbSlug)).toEqual(['sisli', 'uskudar', 'eyupsultan', 'beyoglu', 'catalca', 'atasehir']);
  });
});

describe('SB_ACCOUNT', () => {
  it('sahibinden hesap sayfaları yalnızca sahibinden alan adlarında ve https', () => {
    for (const u of Object.values(SB_ACCOUNT)) {
      const h = new URL(u);
      expect(h.protocol).toBe('https:');
      expect(h.hostname.endsWith('.sahibinden.com')).toBe(true);
    }
    expect(SB_ACCOUNT.login).toBe('https://secure.sahibinden.com/giris');
  });
});
