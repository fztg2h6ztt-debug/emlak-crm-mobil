import type { Client, Listing } from '../src/data/types';
import { findDate, parseSpeech } from '../src/lib/asistan/parse';
import { buildPlan, findClients, summary } from '../src/lib/asistan/plan';

// 17 Aralık 2026 perşembe, öğleden sonra.
const NOW = new Date(2026, 11, 17, 15, 0);
const TODAY = '2026-12-17';

const L = (o: Partial<Listing>): Listing => ({
  id: 'l', title: 'İlan', deal: 'Satılık', type: 'Daire', price: 8_500_000, rooms: '3+1', floor: '', heat: '', city: 'İstanbul', district: 'Başakşehir',
  hood: '', owner: '', ownerTel: '', status: 'Aktif', desc: '', photo: '', created: '2026-12-01', ...o,
});
const C = (o: Partial<Client>): Client => ({
  id: 'c', name: 'Ahmet Yılmaz', tel: '0532 000 00 00', kind: 'Alıcı', heat: 'Ilık', type: '', rooms: '2+1', district: 'Esenyurt', budMin: 5_000_000, budMax: 7_000_000,
  currency: 'TRY', note: '', created: '2026-11-01', last: '2026-12-01', ...o,
});

const AHMET = "Bugün Ahmet Bey ile görüştüm. 9 milyon TL bütçesi var. Başakşehir'de 3+1, tercihen site içerisinde daire arıyor. Eşiyle konuşup cuma günü dönüş yapacak.";

describe('sesli asistan: konuşmayı anlama', () => {
  const p = parseSpeech(AHMET, NOW);

  it('Ahmet Bey örneğindeki her bilgiyi çıkarır', () => {
    expect(p.name).toBe('Ahmet Bey');
    expect(p.nameTokens).toEqual(['ahmet']);
    expect(p.budget).toEqual({ max: 9_000_000, currency: 'TRY' });
    expect(p.district).toBe('Başakşehir');
    expect(p.rooms).toBe('3+1');
    expect(p.type).toBe('Daire');
    expect(p.site).toBe(true);
    expect(p.noteDate).toBe(TODAY);
  });

  it('cuma gününü bir sonraki cumaya koyar ve sebebini yazar', () => {
    expect(p.followUp).toMatchObject({ date: '2026-12-18', label: 'Cuma', defaulted: false });
    expect(p.followUp?.reason).toBe('Eşiyle konuşup cuma günü dönüş yapacak');
  });

  it('bütçe, kriter ve yakın dönüş sözü olan müşteriyi sıcak sayar, nedenini söyler', () => {
    expect(p.heat.value).toBe('Sıcak');
    expect(p.heat.reasons.join(' ')).toContain('bütçesi belli');
    expect(p.heat.reasons.join(' ')).toContain('dönüş sözü');
  });

  it('acelesi olmayan, belirsiz müşteriyi soğuk sayar', () => {
    const q = parseSpeech('Mehmet Bey aradı, şimdilik sadece bakıyor, acelesi yok.', NOW);
    expect(q.name).toBe('Mehmet Bey');
    expect(q.heat.value).toBe('Soğuk');
  });

  it('yazıyla söylenen sayıları ve aralıkları okur', () => {
    expect(parseSpeech('Ayşe Hanım dokuz buçuk milyon bütçesi var', NOW).budget).toEqual({ max: 9_500_000, currency: 'TRY' });
    expect(parseSpeech('Ayşe Hanım 8 ile 9 milyon arası bakıyor', NOW).budget).toEqual({ min: 8_000_000, max: 9_000_000, currency: 'TRY' });
    expect(parseSpeech('bütçesi 8-9 milyon', NOW).budget).toEqual({ min: 8_000_000, max: 9_000_000, currency: 'TRY' });
    expect(parseSpeech('bütçesi 9 milyon 500 bin lira', NOW).budget?.max).toBe(9_500_000);
    expect(parseSpeech('kirası en çok 35 bin TL olsun, kiralık daire arıyor', NOW)).toMatchObject({ budget: { max: 35_000 }, kind: 'Kiracı' });
    expect(parseSpeech('500 bin euro bütçesi var', NOW).budget).toEqual({ max: 500_000, currency: 'EUR' });
  });

  it('küçük harfle gelen yazıyı da anlar', () => {
    const q = parseSpeech('bugün ayşe hanımla telefonda konuştum kadıköyde iki artı bir arıyor yarın arayacak', NOW);
    expect(q.name).toBe('Ayşe Hanım');
    expect(q.district).toBe('Kadıköy');
    expect(q.rooms).toBe('2+1');
    expect(q.followUp?.date).toBe('2026-12-18');
    expect(q.noteKind).toBe('Telefon');
  });

  it('unvansız adı da bulur', () => {
    expect(parseSpeech('Bugün Mehmet Kaya ile görüştüm, ofise geldi.', NOW)).toMatchObject({ name: 'Mehmet Kaya', noteKind: 'Yüz yüze' });
  });

  it('tarihleri hesaplar', () => {
    expect(findDate('haftaya cuma dönecek', NOW)?.date).toBe('2026-12-25');
    expect(findDate('pazartesi arayacak', NOW)?.date).toBe('2026-12-21');
    expect(findDate('perşembe dönecek', NOW)?.date).toBe('2026-12-24');
    expect(findDate('iki gün sonra arayacak', NOW)?.date).toBe('2026-12-19');
    expect(findDate('5 ocakta dönecek', NOW)?.date).toBe('2027-01-05');
    expect(findDate('ayın 20sinde gelecek', NOW)?.date).toBe('2026-12-20');
  });

  it('tarih söylenmemişse takibi 3 gün sonraya koyar ve bunu belirtir', () => {
    const q = parseSpeech('Ahmet Bey düşünüp haber verecek.', NOW);
    expect(q.followUp).toMatchObject({ date: '2026-12-20', defaulted: true });
  });
});

describe('sesli asistan: kartı bulma ve plan', () => {
  const listings = [
    L({ id: 'site', title: 'Site içi 3+1', features: ['Site içinde', 'Kapalı otopark'] }),
    L({ id: 'cadde', title: 'Cadde 3+1', price: 8_000_000 }),
    L({ id: 'pahali', title: 'Pahalı', price: 14_000_000 }),
    L({ id: 'kiralik', deal: 'Kiralık', price: 40_000 }),
  ];

  it('tek Ahmet varsa kartı bulur, değişiklikleri eski ve yeni hâliyle listeler', () => {
    const clients = [C({ id: 'a' }), C({ id: 'b', name: 'Ayşe Demir' })];
    const plan = buildPlan(parseSpeech(AHMET, NOW), clients, listings, TODAY);
    if (plan.status !== 'ready') throw new Error('plan hazır değil');
    expect(plan.isNew).toBe(false);
    expect(plan.client.id).toBe('a');
    expect(plan.client).toMatchObject({ budMax: 9_000_000, district: 'Başakşehir', rooms: '3+1', type: 'Daire', heat: 'Sıcak', last: TODAY });
    expect(plan.client.budMin).toBe(5_000_000);
    expect(plan.client.tel).toBe('0532 000 00 00');
    const labels = plan.changes.map((c) => c.label);
    expect(labels).toEqual(['Bütçe', 'İlçe', 'Oda', 'Tip', 'Sıcaklık', 'Kart notu']);
    expect(plan.changes.find((c) => c.label === 'İlçe')).toEqual({ label: 'İlçe', from: 'Esenyurt', to: 'Başakşehir' });
    expect(plan.note).toMatchObject({ date: TODAY, kind: 'Telefon', text: AHMET });
    expect(plan.task).toMatchObject({ due: '2026-12-18', text: 'Ahmet Yılmaz takibi: eşiyle konuşup cuma günü dönüş yapacak' });
  });

  it('uygun portföyleri bulur, site içindekini öne alır, pahalıyı ve kiralığı göstermez', () => {
    const plan = buildPlan(parseSpeech(AHMET, NOW), [C({ id: 'a' })], listings, TODAY);
    if (plan.status !== 'ready') throw new Error('plan hazır değil');
    expect(plan.matches.map((m) => m.listing.id)).toEqual(['site', 'cadde']);
    expect(plan.matches[0].site).toBe(true);
    expect(summary(plan)).toBe('Ahmet Yılmaz kartı güncellendi, görüşme notu kaydedildi, cuma için takip görevi eklendi, 2 uygun ilan buldum.');
  });

  it('aynı adda iki müşteri varsa sorar', () => {
    const clients = [C({ id: 'a' }), C({ id: 'b', name: 'Ahmet Kara' })];
    const plan = buildPlan(parseSpeech(AHMET, NOW), clients, listings, TODAY);
    expect(plan.status).toBe('pick');
    if (plan.status === 'pick') {
      expect(plan.reason).toBe('many');
      expect(plan.candidates.map((c) => c.id)).toEqual(['a', 'b']);
    }
    const chosen = buildPlan(parseSpeech(AHMET, NOW), clients, listings, TODAY, { clientId: 'b' });
    expect(chosen.status === 'ready' && chosen.client.name).toBe('Ahmet Kara');
  });

  it('kart yoksa sorar; danışman isterse yeni kart açar', () => {
    const plan = buildPlan(parseSpeech(AHMET, NOW), [C({ id: 'b', name: 'Ayşe Demir' })], listings, TODAY);
    expect(plan).toMatchObject({ status: 'pick', reason: 'none', candidates: [] });
    const fresh = buildPlan(parseSpeech(AHMET, NOW), [], listings, TODAY, { createNew: true });
    if (fresh.status !== 'ready') throw new Error('plan hazır değil');
    expect(fresh.isNew).toBe(true);
    expect(fresh.client).toMatchObject({ name: 'Ahmet Bey', kind: 'Alıcı', budMax: 9_000_000, district: 'Başakşehir', created: TODAY, note: 'Site içinde daire tercih ediyor.' });
  });

  it('adı söylenmemişse sorar', () => {
    expect(buildPlan(parseSpeech('Başakşehirde 3+1 arıyor', NOW), [C({})], listings, TODAY)).toMatchObject({ status: 'pick', reason: 'noname' });
  });

  it('küçük söyleyiş farkını tolere eder ama başka adı karıştırmaz', () => {
    const cs = [C({ id: 'a', name: 'Ahmed Yılmaz' }), C({ id: 'b', name: 'Mehmet Kaya' })];
    expect(findClients(['ahmet'], cs).map((c) => c.id)).toEqual(['a']);
    expect(findClients(['ali'], cs)).toEqual([]);
  });

  it('satıcı müşterinin tipini kendiliğinden alıcıya çevirmez', () => {
    const plan = buildPlan(parseSpeech('Ahmet Bey satın almak istiyor', NOW), [C({ id: 'a', kind: 'Satıcı' })], listings, TODAY);
    expect(plan.status === 'ready' && plan.client.kind).toBe('Satıcı');
  });
});
