/// <reference types="jest" />
import type { Client, Listing } from '../src/data/types';
import { DEFAULTS, deedFee, loan, maxLoan, parseAmount, parseRate, schedule } from '../src/lib/calc';
import { buildDoc, BLANK, docHtml, docText, EMPTY_SETTINGS, initValues, NOTICE, TEMPLATES, templateOf } from '../src/lib/contracts';
import { emsal, emsalText, emsalVerdict, quantile } from '../src/lib/emsal';
import { distanceM, fitBounds, fromScreen, inTurkey, listingPos, panBy, parseGeocode, parseLatLng, project, toScreen, unproject, visibleTiles } from '../src/lib/geo';
import { filterListings } from '../src/lib/office';
import { coords, listingToRow, rowToListing } from '../src/lib/rows';

const listing = (o: Partial<Listing> = {}): Listing => ({
  id: 'l1', title: 'Moda 3+1', deal: 'Satılık', type: 'Daire', price: 10_000_000, rooms: '3+1', floor: '2', heat: 'Kombi', city: 'İstanbul',
  district: 'Kadıköy', hood: 'Moda', owner: 'Mehmet Yılmaz', ownerTel: '0532 111 11 11', status: 'Aktif', desc: '', photo: '', created: '2026-01-01', ...o,
});
const client = (o: Partial<Client> = {}): Client => ({
  id: 'c1', name: 'Ayşe Kaya', tel: '0532 000 00 00', kind: 'Alıcı', heat: 'Sıcak', type: '', rooms: '', district: '', note: '', created: '2026-01-01', last: '2026-12-01', ...o,
});
const office = { name: 'Günaydın Emlak', agent: 'Salih', tel: '0212 000 00 00' };

describe('harita hesapları', () => {
  it('Web Mercator gidiş dönüş aynı noktayı verir', () => {
    const p = { lat: 41.0151, lng: 28.9795 };
    const q = project(p, 15);
    const back = unproject(q.x, q.y, 15);
    expect(back.lat).toBeCloseTo(p.lat, 6);
    expect(back.lng).toBeCloseTo(p.lng, 6);
  });
  it('merkez ekranın ortasına düşer, ekrandan geri çevrilir', () => {
    const c = { lat: 40.99, lng: 29.03 };
    expect(toScreen(c, c, 14, 400, 300)).toEqual({ x: 200, y: 150 });
    const p = fromScreen(250, 100, c, 14, 400, 300);
    const s = toScreen(p, c, 14, 400, 300);
    expect(s.x).toBeCloseTo(250, 6);
    expect(s.y).toBeCloseTo(100, 6);
  });
  it('sürükleme haritayı parmakla aynı yöne taşır', () => {
    const c = { lat: 41, lng: 29 };
    const n = panBy(c, 12, 100, 0);
    expect(n.lng).toBeLessThan(29);
    expect(n.lat).toBeCloseTo(41, 6);
  });
  it('yalnızca görünen kareler istenir', () => {
    const t = visibleTiles({ lat: 41, lng: 29 }, 12, 512, 512);
    expect(t.length).toBeGreaterThanOrEqual(4);
    expect(t.length).toBeLessThanOrEqual(9);
    expect(t[0].url).toMatch(/^https:\/\/tile\.openstreetmap\.org\/12\/\d+\/\d+\.png$/);
  });
  it('iğneler ekrana sığdırılır', () => {
    const f = fitBounds([{ lat: 41.0, lng: 28.9 }, { lat: 41.1, lng: 29.1 }], 400, 400);
    expect(f.zoom).toBeGreaterThanOrEqual(10);
    expect(f.zoom).toBeLessThanOrEqual(12);
    expect(f.center.lat).toBeCloseTo(41.05, 1);
  });
  it('yapıştırılan koordinat ve harita bağlantıları okunur', () => {
    expect(parseLatLng('41.0151, 28.9795')).toEqual({ lat: 41.0151, lng: 28.9795 });
    expect(parseLatLng('https://www.google.com/maps/place/X/@40.9876,29.0251,17z')).toEqual({ lat: 40.9876, lng: 29.0251 });
    expect(parseLatLng('https://maps.google.com/?q=41.1,29.2')).toEqual({ lat: 41.1, lng: 29.2 });
    expect(parseLatLng('https://www.openstreetmap.org/?mlat=41.2&mlon=29.3#map=17/41.2/29.3')).toEqual({ lat: 41.2, lng: 29.3 });
    expect(parseLatLng('Moda Caddesi')).toBeNull();
    expect(parseLatLng('200, 300')).toBeNull();
  });
  it('adres araması cevabı ve konum kontrolü', () => {
    expect(parseGeocode([{ lat: '41.0', lon: '29.0' }])).toEqual({ lat: 41, lng: 29 });
    expect(parseGeocode([])).toBeNull();
    expect(parseGeocode({ error: 'x' })).toBeNull();
    expect(inTurkey({ lat: 39.9, lng: 32.8 })).toBe(true);
    expect(inTurkey({ lat: 48.8, lng: 2.3 })).toBe(false);
    expect(listingPos(listing())).toBeNull();
    expect(listingPos(listing({ lat: 41, lng: 29 }))).toEqual({ lat: 41, lng: 29 });
  });
  it('mesafe: Kadıköy ile Beşiktaş arası 3–6 km', () => {
    const d = distanceM({ lat: 40.9909, lng: 29.0303 }, { lat: 41.0422, lng: 29.0083 });
    expect(d).toBeGreaterThan(3000);
    expect(d).toBeLessThan(6500);
  });
});

describe('ada parsel ve konum kaydı', () => {
  it('filtre ada ve parseli boşluk ve baştaki sıfır fark etmeden eşler', () => {
    const ls = [listing({ id: 'a', ada: '123', parsel: '5' }), listing({ id: 'b', ada: '124', parsel: '5' }), listing({ id: 'c' })];
    expect(filterListings(ls, { ada: ' 0123 ' }).map((l) => l.id)).toEqual(['a']);
    expect(filterListings(ls, { parsel: '5' }).map((l) => l.id)).toEqual(['a', 'b']);
    expect(filterListings(ls, { ada: '123', parsel: '6' })).toHaveLength(0);
    expect(filterListings(ls, { ada: '' })).toHaveLength(3);
  });
  it('veritabanı satırına ada, parsel ve konum yazılır ve geri okunur', () => {
    const r = listingToRow(listing({ ada: ' 12 ', parsel: '7', lat: 41.0151234567, lng: 28.97951 }));
    expect(r).toMatchObject({ ada: '12', parsel: '7', lat: 41.015123, lng: 28.97951 });
    const back = rowToListing(r);
    expect(back).toMatchObject({ ada: '12', parsel: '7', lat: 41.015123, lng: 28.97951 });
  });
  it('yarım ya da bozuk konum yazılmaz', () => {
    expect(coords(41, undefined)).toEqual({ lat: null, lng: null });
    expect(coords(0, 0)).toEqual({ lat: null, lng: null });
    expect(coords(91, 29)).toEqual({ lat: null, lng: null });
    expect(listingToRow(listing())).toMatchObject({ ada: '', parsel: '', lat: null, lng: null });
    const back = rowToListing({ ...listingToRow(listing()), lat: null, lng: null });
    expect(back.lat).toBeUndefined();
    expect(back.ada).toBeUndefined();
  });
});

describe('konut kredisi', () => {
  it('2 milyon TL, 120 ay, aylık %2,89 için taksit bankanın verdiğiyle aynı (59.757 TL)', () => {
    expect(Math.round(loan(2_000_000, 2.89, 120).payment)).toBe(59757);
  });
  it('faizsiz kredide taksit anapara bölü vade', () => {
    expect(loan(1_200_000, 0, 12).payment).toBe(100_000);
  });
  it('ödeme planı borcu sıfırlar ve toplam tutar taksit toplamına eşit', () => {
    const rows = schedule(500_000, 3, 24);
    expect(rows).toHaveLength(24);
    expect(rows[23].balance).toBe(0);
    const sum = rows.reduce((a, r) => a + r.principal, 0);
    expect(sum).toBeCloseTo(500_000, 4);
  });
  it('taksitten en yüksek kredi tersine hesaplanır', () => {
    const k = loan(3_000_000, 2.95, 60);
    expect(maxLoan(k.payment, 2.95, 60)).toBeCloseTo(3_000_000, 2);
  });
  it('varsayılan oran kaynağıyla birlikte tutulur', () => {
    expect(DEFAULTS.loanRate).toBe(2.89);
    expect(DEFAULTS.loanRateSource).toMatch(/2026/);
  });
});

describe('tapu harcı', () => {
  it('alıcı ve satıcı %2, toplam %4', () => {
    const d = deedFee(5_000_000, 2);
    expect(d).toMatchObject({ buyer: 100_000, seller: 100_000, total: 200_000, raised: false });
  });
  it('beyan emlak vergi değerinden düşükse matrah yükselir', () => {
    const d = deedFee(3_000_000, 2, { taxValue: 4_000_000 });
    expect(d.base).toBe(4_000_000);
    expect(d.raised).toBe(true);
    expect(d.total).toBe(160_000);
  });
  it('tamamı alıcıdaysa satıcı ödemez, döner sermaye alıcıya eklenir', () => {
    const d = deedFee(1_000_000, 2, { buyerPaysAll: true, fee: 3000 });
    expect(d).toMatchObject({ buyer: 43_000, seller: 0, total: 43_000, fee: 3000 });
  });
  it('Türkçe yazılmış tutarlar ve oranlar okunur', () => {
    expect(parseAmount('1.250.000')).toBe(1_250_000);
    expect(parseAmount('1.250.000,50')).toBe(1_250_000.5);
    expect(parseAmount('')).toBe(0);
    expect(parseRate('2,89')).toBe(2.89);
    expect(parseRate('3.1')).toBe(3.1);
  });
});

describe('emsal analizi', () => {
  const comps = [
    listing({ id: 'a', price: 9_000_000, net: 100 }),
    listing({ id: 'b', price: 11_000_000, net: 100 }),
    listing({ id: 'c', price: 10_000_000, net: 100, status: 'Satıldı', closedPrice: 9_500_000 }),
    listing({ id: 'd', price: 30_000_000, net: 100, hood: 'Fenerbahçe' }),
    listing({ id: 'e', price: 50_000, net: 100, deal: 'Kiralık' }),
    listing({ id: 'f', price: 8_000_000, net: 100, status: 'Pasif' }),
  ];
  const subject = listing({ id: 's', price: 12_000_000, net: 100 });
  it('önce aynı mahalle, aynı işlem ve tip; pasif ve kiralık sayılmaz', () => {
    const r = emsal(subject, [subject, ...comps], null)!;
    expect(r.scope).toMatch(/Moda/);
    expect(r.comps.map((c) => c.id).sort()).toEqual(['a', 'b', 'c']);
    expect(r.median).toBe(95_000);
  });
  it('satılanda gerçekleşen bedel kullanılır', () => {
    const r = emsal(subject, comps, null)!;
    expect(r.comps.find((c) => c.id === 'c')).toMatchObject({ price: 9_500_000, sold: true });
  });
  it('fark ve önerilen aralık hesaplanır', () => {
    const r = emsal(subject, comps, null)!;
    expect(Math.round(r.diffPct!)).toBe(26);
    expect(r.low).toBe(9_250_000);
    expect(r.high).toBe(10_250_000);
    expect(emsalVerdict(r)).toMatch(/%26 üstünde/);
  });
  it('mahallede yetmezse ilçeye çıkılır, elle eklenenler dahil edilir', () => {
    const r = emsal(listing({ id: 's', hood: 'Fenerbahçe', net: 100 }), comps, null)!;
    expect(r.scope).toMatch(/^Kadıköy/);
    const m = emsal(listing({ id: 's', hood: 'Fenerbahçe', net: 100 }), comps, null, [
      { id: 'm1', label: 'Sahibinden', price: 28_000_000, m2: 100 },
      { id: 'm2', label: 'Komşu', price: 32_000_000, m2: 100, sold: true },
    ])!;
    expect(m.scope).toMatch(/Fenerbahçe/);
    expect(m.comps).toHaveLength(3);
  });
  it('emsal yoksa sonuç yok; metin ekspertiz uyarısı içerir', () => {
    expect(emsal(listing({ type: 'Arsa' }), comps, null)).toBeNull();
    const r = emsal(subject, comps, null)!;
    expect(emsalText(subject, r, (n) => String(Math.round(n)))).toMatch(/ekspertiz değerlemesi yerine geçmez/);
  });
  it('çeyrekler', () => {
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3);
    expect(quantile([1, 2, 3, 4], 0.25)).toBe(1.75);
    expect(quantile([], 0.5)).toBe(0);
  });
});

describe('sözleşme şablonları', () => {
  const ctx = { office, settings: { yetkiNo: '3400123', address: 'Moda Cd. 1 Kadıköy', consultant: '' }, listing: listing({ ada: '12', parsel: '7' }), client: client(), day: '2026-12-10', time: '14:00' };
  it('beş şablon var: yer gösterme, satış ve kiralama yetkisi, kira, kapora', () => {
    expect(TEMPLATES.map((t) => t.kind)).toEqual(['gosterme', 'yetki-satis', 'yetki-kira', 'kira', 'kapora']);
    expect(templateOf('yok')).toBeUndefined();
  });
  it('yer gösterme belgesi ilan ve müşteriden doldurulur, ücretsiz gösterim yazar', () => {
    const t = templateOf('gosterme')!;
    const v = initValues(t, ctx);
    expect(v.tapu).toBe('12 ada 7 parsel');
    expect(v.adres).toBe('Moda Mah., Kadıköy, İstanbul');
    expect(v.saat).toBe('14:00');
    expect(v.bedel).toMatch(/%2/);
    const d = buildDoc(t, ctx, v, 'https://example.com/logo.png');
    const text = docText(d);
    expect(d.title).toMatch(/GÖSTERME BELGESİ/);
    expect(text).toMatch(/Ayşe Kaya/);
    expect(text).toMatch(/3400123/);
    expect(text).toMatch(/herhangi bir ücret alınmamıştır/);
    expect(d.signs.map((s) => s.role)).toEqual(['Alıcı adayı', 'Emlak danışmanı']);
    expect(d.notice).toBe(NOTICE);
    expect(d.logo).toBe('https://example.com/logo.png');
  });
  it('kiralıkta hizmet bedeli bir aylık kira, imza kiracı adayı', () => {
    const t = templateOf('gosterme')!;
    const c = { ...ctx, listing: listing({ deal: 'Kiralık', price: 40_000 }) };
    const d = buildDoc(t, c, initValues(t, c));
    expect(docText(d)).toMatch(/Bir aylık kira bedeli/);
    expect(d.signs[0].role).toBe('Kiracı adayı');
  });
  it('kimlik numarası ve eksik bilgiler boş satır olarak çıkar', () => {
    const t = templateOf('yetki-satis')!;
    const c = { office, settings: EMPTY_SETTINGS, listing: listing({ owner: '', ownerTel: '' }) };
    const text = docText(buildDoc(t, c, initValues(t, c)));
    expect(text).toContain(`T.C. kimlik no: ${BLANK}`);
    expect(text).toContain(`Yetki belgesi no: ${BLANK}`);
    expect(text).toMatch(/üç gün içinde yayından kaldırır/);
  });
  it('kira sözleşmesi TBK kurallarını anar', () => {
    const t = templateOf('kira')!;
    const text = docText(buildDoc(t, ctx, initValues(t, ctx)));
    expect(text).toMatch(/TBK m\. 342/);
    expect(text).toMatch(/TBK m\. 344/);
    expect(text).toMatch(/on beş gün/);
  });
  it('kapora protokolü noter satış vaadi yerine geçmediğini yazar', () => {
    const t = templateOf('kapora')!;
    expect(docText(buildDoc(t, ctx, initValues(t, ctx)))).toMatch(/noterde düzenlenmiş bir satış vaadi sözleşmesi yerine geçmediğini/);
  });
  it('ön izleme metni kaçışlanır, güvensiz logo konmaz', () => {
    const t = templateOf('gosterme')!;
    const c = { ...ctx, client: client({ name: '<script>x</script>' }) };
    const d = buildDoc(t, c, initValues(t, c), 'javascript:alert(1)');
    expect(d.logo).toBe('');
    const html = docHtml(d);
    expect(html).not.toContain('<script>x');
    expect(html).toContain('&lt;script&gt;');
  });
});

import { coordLine, EMPTY_QUERY, missingFor, parcelLine, queryFromListing, TKGM_LINKS } from '../src/lib/tapu';

describe('tapu sekmesi', () => {
  const base = { id: 'x', title: 'Moda 3+1', city: 'İstanbul', district: 'Kadıköy', hood: 'Moda', ada: ' 123 ', parsel: '4', lat: 40.98712345, lng: 29.02512345 } as any;
  it('ilandan sorgu bilgilerini doldurur', () => {
    const q = queryFromListing(base);
    expect(q.ada).toBe('123');
    expect(parcelLine(q)).toBe('İstanbul / Kadıköy / Moda · Ada 123 Parsel 4');
    expect(coordLine(q)).toBe('40.987123, 29.025123');
    expect(missingFor(q)).toEqual([]);
  });
  it('konumsuz ve eksik ilan', () => {
    const q = queryFromListing({ ...base, lat: undefined, lng: undefined, hood: '', parsel: '' });
    expect(coordLine(q)).toBe('');
    expect(missingFor(q)).toEqual(['mahalle', 'parsel']);
    expect(parcelLine(EMPTY_QUERY)).toBe('');
  });
  it('yalnızca resmi https adresleri', () => {
    for (const u of Object.values(TKGM_LINKS)) expect(u).toMatch(/^https:\/\/(parselsorgu\.tkgm\.gov\.tr|basvurusorgulama\.tkgm\.gov\.tr|webtapu\.tkgm\.gov\.tr|www\.tkgm\.gov\.tr|www\.turkiye\.gov\.tr)\//);
  });
});
