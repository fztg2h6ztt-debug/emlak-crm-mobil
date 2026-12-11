/// <reference types="jest" />
import type { Appointment, Client, Listing } from '../src/data/types';
import { alertWhy, buildAlerts, offerText } from '../src/lib/alerts';
import { dealText, findDeals } from '../src/lib/deals';
import { FREE_LIMITS, canAdd, canInvite, listingNeedsSlot, planOf, usage } from '../src/lib/plan';
import { presentationHtml } from '../src/lib/presentation';
import { agentReport, monthlyReport } from '../src/lib/reports';

const listing = (o: Partial<Listing> = {}): Listing => ({
  id: 'l1', title: 'Moda 3+1', deal: 'Satılık', type: 'Daire', price: 10_000_000, rooms: '3+1', floor: '2', heat: 'Kombi', city: 'İstanbul',
  district: 'Kadıköy', hood: 'Moda', owner: '', ownerTel: '', status: 'Aktif', desc: '', photo: '', created: '2026-12-05', net: 100, ...o,
});
const client = (o: Partial<Client> = {}): Client => ({
  id: 'c1', name: 'Ayşe Demir', tel: '05321112233', kind: 'Alıcı', heat: 'Ilık', type: 'Daire', rooms: '3+1', district: 'Kadıköy', budMin: 8_000_000, budMax: 12_000_000,
  note: '', created: '2026-06-10', last: '2026-07-01', ...o,
});
const office = { name: 'Kuzu Emlak', agent: 'Salih', tel: '0216 000 00 00' };
const TODAY = '2026-12-11';

describe('plan ve sınırlar', () => {
  it('plan sütunu yoksa ya da süresi geçmişse ücretsiz', () => {
    expect(planOf({}).plan).toBe('free');
    expect(planOf({ plan: 'premium' }).plan).toBe('premium');
    expect(planOf({ plan: 'premium', plan_until: '2026-01-01' }, Date.parse('2026-12-11')).plan).toBe('free');
    expect(planOf({ plan: 'premium', plan_until: '2027-01-01' }, Date.parse('2026-12-11')).plan).toBe('premium');
  });
  it('ücretsizde 20 aktif portföy, 50 müşteri; satılan ve pasif sayılmaz', () => {
    const ls = [...Array.from({ length: 20 }, (_, i) => listing({ id: `a${i}` })), listing({ id: 's', status: 'Satıldı' }), listing({ id: 'p', status: 'Pasif' })];
    const u = usage(ls, []);
    expect(u.listings).toBe(FREE_LIMITS.listings);
    expect(canAdd('listing', 'free', u)).toBe(false);
    expect(canAdd('listing', 'premium', u)).toBe(true);
    expect(canAdd('client', 'free', usage([], Array.from({ length: 49 }, (_, i) => client({ id: `c${i}` }))))).toBe(true);
    expect(canAdd('client', 'free', usage([], Array.from({ length: 50 }, (_, i) => client({ id: `c${i}` }))))).toBe(false);
  });
  it('pasif ilanı aktife almak yeni kayıt sayılır, aktifi düzenlemek sayılmaz', () => {
    expect(listingNeedsSlot(listing({ status: 'Pasif' }), listing())).toBe(true);
    expect(listingNeedsSlot(listing(), listing({ price: 9 }))).toBe(false);
    expect(listingNeedsSlot(undefined, listing())).toBe(true);
    expect(listingNeedsSlot(undefined, listing({ status: 'Pasif' }))).toBe(false);
  });
  it('ekip daveti yalnızca premiumda', () => {
    expect(canInvite('free')).toBe(false);
    expect(canInvite('premium')).toBe(true);
  });
});

describe('fırsat portföy', () => {
  const peers = [
    listing({ id: 'p1', price: 10_000_000 }), listing({ id: 'p2', price: 11_000_000 }), listing({ id: 'p3', price: 9_500_000, status: 'Satıldı', closedPrice: 9_800_000 }),
  ];
  it('benzerlerin m² ortancasının %15 altındaki ilan fırsat sayılır', () => {
    const d = findDeals([...peers, listing({ id: 'cheap', price: 8_000_000 })], null);
    expect(d.get('cheap')?.below).toBe(20);
    expect(dealText(d.get('cheap')!)).toBe('Kadıköy ortalamasının %20 altında');
    expect(d.has('p1')).toBe(false);
  });
  it('yeterli benzer yoksa işaretlenmez, pasif benzer sayılmaz', () => {
    const d = findDeals([peers[0], peers[1], listing({ id: 'x', status: 'Pasif' }), listing({ id: 'cheap', price: 5_000_000 })], null);
    expect(d.size).toBe(0);
  });
  it('döviz ilanı kur yoksa karşılaştırmaya girmez', () => {
    expect(findDeals([...peers, listing({ id: 'eur', price: 100_000, currency: 'EUR' })], null).has('eur')).toBe(false);
  });
});

describe('fırsat bildirimleri', () => {
  const appts: Appointment[] = [];
  it('aylar önce bütçesini veren müşteriye uyan yeni ilan bildirilir', () => {
    const a = buildAlerts({ listings: [listing()], clients: [client()], appts }, TODAY);
    expect(a).toHaveLength(1);
    expect(alertWhy(a[0])).toBe('Bütçesini 6 ay önce verdi · 5 aydır görüşülmedi');
  });
  it('eski ilan, uymayan, satıcı ya da ilandan sonra gelen müşteri bildirilmez', () => {
    expect(buildAlerts({ listings: [listing({ created: '2026-09-01' })], clients: [client()], appts }, TODAY)).toHaveLength(0);
    expect(buildAlerts({ listings: [listing({ district: 'Şişli', rooms: '1+1', type: 'Villa' })], clients: [client()], appts }, TODAY)).toHaveLength(0);
    expect(buildAlerts({ listings: [listing()], clients: [client({ kind: 'Satıcı' })], appts }, TODAY)).toHaveLength(0);
    expect(buildAlerts({ listings: [listing()], clients: [client({ created: '2026-12-09' })], appts }, TODAY)).toHaveLength(0);
    expect(buildAlerts({ listings: [listing({ status: 'Satıldı' })], clients: [client()], appts }, TODAY)).toHaveLength(0);
  });
  it('müşteriye zaten gösterilmiş ilan bildirilmez', () => {
    const shown: Appointment[] = [{ id: 'a', date: '2026-12-08', time: '10:00', kind: 'Yer gösterme', clientId: 'c1', listingId: 'l1', note: '', done: true }];
    expect(buildAlerts({ listings: [listing()], clients: [client()], appts: shown }, TODAY)).toHaveLength(0);
  });
  it('fırsat ilan ve uzun süredir aranmayan müşteri öne çıkar', () => {
    const ls = [listing({ id: 'n' }), listing({ id: 'd' })];
    const deals = new Map([['d', { listingId: 'd', unit: 1, median: 2, below: 20, peers: 3, area: 'Kadıköy' }]]);
    const cs = [client({ id: 'fresh', last: '2026-12-10' }), client({ id: 'old', last: '2026-05-01' })];
    const a = buildAlerts({ listings: ls, clients: cs, appts }, TODAY, deals);
    expect(a[0].listing.id).toBe('d');
    expect(a[0].client.id).toBe('old');
  });
  it('WhatsApp mesajı müşteriyi adıyla selamlar, eski görüşmeyi ve ilanı anar', () => {
    const [a] = buildAlerts({ listings: [listing()], clients: [client()], appts }, TODAY);
    const t = offerText(a, office);
    expect(t.startsWith('Merhaba Ayşe,\n6 ay önce Kadıköy bölgesinde 3+1 daire aradığınızı konuşmuştuk.')).toBe(true);
    expect(t).toContain('Bütçenize ve kriterlerinize uyan yeni bir portföyümüz geldi:');
    expect(t).toContain('Moda 3+1');
  });
});

describe('raporlar', () => {
  it('aylık kapanış, komisyon ve randevular', () => {
    const s = {
      listings: [listing({ status: 'Satıldı', closedAt: '2026-11-20', closedPrice: 9_000_000, commission: 270_000 }), listing({ id: 'n', created: '2026-12-01' })],
      clients: [client({ created: '2026-12-02' })],
      appts: [{ id: 'a', date: '2026-12-03', time: '10:00', kind: 'Yer gösterme', clientId: 'c1', listingId: 'l1', note: '', done: true }],
    };
    const { rows } = monthlyReport(s, TODAY, null);
    expect(rows[0]).toMatchObject({ month: '2026-12', newListings: 2, newClients: 1, shows: 1, appts: 1, closed: 0 });
    expect(rows[1]).toMatchObject({ month: '2026-11', closed: 1, volume: 9_000_000, commission: 270_000 });
  });
  it('danışman performansı hareket kayıtlarından', () => {
    const r = agentReport(
      [
        { by: 'Salih', text: 'Yeni portföy: Moda 3+1', t: 10 },
        { by: 'Salih', text: 'Fırsat gönderildi: Ayşe · Moda 3+1', t: 11 },
        { by: 'Zeynep', text: 'Görüşüldü: Ayşe', t: 12 },
        { by: 'Zeynep', text: 'Yeni portföy: eski', t: 1 },
      ],
      5,
    );
    expect(r[0]).toMatchObject({ name: 'Salih', listings: 1, offers: 1, total: 2 });
    expect(r[1]).toMatchObject({ name: 'Zeynep', contacts: 1, listings: 0 });
  });
});

describe('logolu sunum', () => {
  it('metni kaçırır, yalnız güvenli resim adreslerini alır', () => {
    const h = presentationHtml(listing({ title: '<script>x</script>', photo: 'javascript:alert(1)' }), office, 'https://example.com/logo.png');
    expect(h).not.toContain('<script>x');
    expect(h).not.toContain('javascript:');
    expect(h).toContain('https://example.com/logo.png');
    expect(h).toContain('Kuzu Emlak');
  });
});
