/// <reference types="jest" />
import type { Appointment, Client, Listing, Office } from '../src/data/types';
import { cleanOffers, listingToRow, rowToListing } from '../src/lib/rows';
import { ownerReport, parseAmount, parseOfferDate, reportHtml, reportPdfData, reportsDue, reportText } from '../src/lib/ownerReport';
import { reducer } from '../src/state/Store';
import { sampleState } from '../src/data/sample';

const listing = (o: Partial<Listing> = {}): Listing => ({
  id: 'l1', title: 'Moda 3+1', deal: 'Satılık', type: 'Daire', price: 10_000_000, rooms: '3+1', floor: '2', heat: 'Kombi', city: 'İstanbul',
  district: 'Kadıköy', hood: 'Moda', owner: 'Hasan Yıldız', ownerTel: '0532 111 22 33', status: 'Aktif', desc: 'Tam adres: Moda Cd. No:5 D:3', photo: '', created: '2026-11-01', ...o,
});
const client = (o: Partial<Client> = {}): Client => ({
  id: 'c1', name: 'Ayşe Demirtaş', tel: '0555 999 88 77', kind: 'Alıcı', heat: 'Sıcak', type: 'Daire', rooms: '3+1', district: 'Kadıköy', budMin: 8_000_000, budMax: 12_000_000,
  note: 'Gizli not', created: '2026-01-01', last: '2026-01-01', ...o,
});
const appt = (o: Partial<Appointment>): Appointment => ({ id: Math.random().toString(36), date: '2026-12-08', time: '14:00', kind: 'Yer gösterme', clientId: 'c1', listingId: 'l1', note: 'Ayşe çok beğendi', done: true, ...o });
const office: Office = { name: 'Deniz Emlak', agent: 'Salih', tel: '0216 000 00 00' };
const TODAY = '2026-12-11';

describe('mal sahibi raporu', () => {
  const clients = [client(), client({ id: 'c2', name: 'Mehmet Kaya', tel: '0544 123 45 67' }), client({ id: 'c3', name: 'Zeynep', kind: 'Kiracı' })];
  const appts = [
    appt({ date: '2026-12-08' }),
    appt({ date: '2026-12-10', clientId: 'c2' }),
    appt({ date: '2026-11-20', clientId: 'c2' }), // 7 günün dışında
    appt({ date: '2026-12-14', done: false }), // planlanan
    appt({ date: '2026-12-09', kind: 'Telefon', done: true, clientId: 'c3' }),
    appt({ date: '2026-12-09', listingId: 'baska' }),
  ];
  const l = listing({
    offers: [
      { id: 'o1', date: '2026-12-09', amount: 9_200_000, clientId: 'c1', note: 'Ayşe Hanım peşin' },
      { id: 'o2', date: '2026-12-10', amount: 9_500_000 },
      { id: 'o3', date: '2026-11-15', amount: 9_800_000, clientId: 'c2' },
    ],
  });
  const r = ownerReport(l, { appts, clients, office }, { period: 7, today: TODAY, note: 'İki alıcı tekrar görmek istedi.' });

  it('gösterim, ilgilenen ve teklif sayıları dönemle sınırlı', () => {
    expect(r.showings).toBe(2);
    expect(r.showingsTotal).toBe(3);
    expect(r.upcoming).toBe(1);
    // c1 ve c2 gösterim, c3 telefon randevusu; teklifler c1 (zaten sayıldı) ve müşterisiz bir teklif
    expect(r.interested).toBe(4);
    expect(r.offers).toHaveLength(2);
    expect(r.offersTotal).toBe(3);
    expect(r.bestOffer).toContain('9.800.000');
    expect(r.matching).toBe(2);
    expect(r.range).toBe('5 Aralık – 11 Aralık');
  });

  it('30 gün ve baştan beri daha fazlasını sayar', () => {
    const r30 = ownerReport(l, { appts, clients, office }, { period: 30, today: TODAY });
    expect(r30.showings).toBe(3);
    expect(r30.offers).toHaveLength(3);
    const all = ownerReport(l, { appts, clients, office }, { period: 0, today: TODAY });
    expect(all.range).toBe('1 Kasım – 11 Aralık');
    expect(all.daysListed).toBe(40);
  });

  it('rapora müşteri adı, telefonu, notu ya da tam adres girmez', () => {
    const outputs = [reportText(r), reportHtml(r), JSON.stringify(reportPdfData(r))];
    for (const out of outputs) {
      for (const secret of ['Ayşe', 'Demirtaş', 'Mehmet', 'Kaya', 'Zeynep', '0555', '0544', 'Gizli not', 'çok beğendi', 'peşin', 'No:5']) expect(out).not.toContain(secret);
      expect(out).toContain('Deniz Emlak');
    }
    expect(reportText(r)).toContain('Merhaba Hasan Yıldız');
    expect(reportText(r)).toContain('İki alıcı tekrar görmek istedi.');
  });

  it('HTML kaçışlı, logo yalnız güvenli adresten', () => {
    const bad = ownerReport(listing({ title: '<script>x</script>' }), { appts: [], clients: [], office }, { today: TODAY, logo: 'javascript:alert(1)' });
    expect(reportHtml(bad)).not.toContain('<script>');
    expect(bad.logo).toBe('');
    expect(ownerReport(l, { appts: [], clients: [], office }, { today: TODAY, logo: 'https://x.supabase.co/logo.png' }).logo).toBe('https://x.supabase.co/logo.png');
  });

  it('rapor zamanı gelen ilanlar', () => {
    const ls = [
      listing({ id: 'a', created: '2026-12-01' }),
      listing({ id: 'b', created: '2026-12-08' }), // yeni
      listing({ id: 'c', created: '2026-10-01', reportSent: '2026-12-06' }), // yakında gönderilmiş
      listing({ id: 'd', created: '2026-10-01', reportSent: '2026-11-20' }),
      listing({ id: 'e', created: '2026-10-01', status: 'Satıldı' }),
      listing({ id: 'f', created: '2026-10-01', owner: '', ownerTel: '' }),
    ];
    expect(reportsDue(ls, TODAY).map((x) => x.id)).toEqual(['d', 'a']);
  });

  it('tarih ve tutar okunur', () => {
    expect(parseOfferDate('9.12.2026', TODAY)).toBe('2026-12-09');
    expect(parseOfferDate('2026-12-11', TODAY)).toBe('2026-12-11');
    expect(parseOfferDate('31.02.2026', TODAY)).toBeNull();
    expect(parseOfferDate('12.12.2026', TODAY)).toBeNull(); // ileri tarih
    expect(parseAmount('4.250.000 TL')).toBe(4_250_000);
    expect(parseAmount('abc')).toBe(0);
  });
});

describe('teklif kaydı', () => {
  it('veritabanı satırına gidip geri gelir, bozuk kayıtlar atılır', () => {
    const l = listing({ offers: [{ id: 'o1', date: '2026-12-09', amount: 9_200_000.4, currency: 'EUR', clientId: 'c1', note: 'x' }], reportSent: '2026-12-01', network: true });
    const row = listingToRow(l);
    expect(row.offers).toEqual([{ id: 'o1', date: '2026-12-09', amount: 9_200_000, currency: 'EUR', clientId: 'c1', note: 'x' }]);
    expect(row.report_sent).toBe('2026-12-01');
    expect(row.network).toBe(true);
    const back = rowToListing(row);
    expect(back.offers?.[0].amount).toBe(9_200_000);
    expect(back.network).toBe(true);
    expect(rowToListing({ ...row, offers: [], network: false, report_sent: null }).network).toBeUndefined();
    expect(cleanOffers([{ id: 'a', date: 'dün', amount: 5 }, { id: 'b', date: '2026-01-01', amount: 0 }, null, 'x'])).toEqual([]);
  });

  it('teklif ekle, sil, rapor gönderildi ve ağ işareti', () => {
    let s = sampleState(new Date(2026, 11, 11));
    const id = s.listings[0].id;
    s = reducer(s, { type: 'addOffer', listingId: id, offer: { id: 'o1', date: '2026-12-10', amount: 1_000_000 } });
    expect(s.listings[0].offers).toHaveLength(1);
    expect(s.log[0].text).toContain('Teklif');
    s = reducer(s, { type: 'deleteOffer', listingId: id, offerId: 'o1' });
    expect(s.listings[0].offers).toBeUndefined();
    s = reducer(s, { type: 'reportSent', listingId: id });
    expect(s.listings[0].reportSent).toBeTruthy();
    s = reducer(s, { type: 'setNetwork', listingId: id, on: true });
    expect(s.listings[0].network).toBe(true);
    s = reducer(s, { type: 'setNetwork', listingId: id, on: false });
    expect(s.listings[0].network).toBeUndefined();
  });
});
