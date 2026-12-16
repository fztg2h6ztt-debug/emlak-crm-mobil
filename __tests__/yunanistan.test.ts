// Yunanca seçilince Yunanistan pazarı: euro, bölge birimleri, masraflar, Golden Visa, belge ve harita.
import { GR_ISLAND_UNITS, GR_REGIONS, GR_UNITS, grUnit } from '../src/data/gr-bolgeler';
import { buildDoc, docHtml, docText, GR_TEMPLATES, templateOf, TEMPLATES } from '../src/lib/contracts';
import { cleanFeatures, GOLDEN_VISA } from '../src/lib/features';
import { intlPhone, intlPhoneGr } from '../src/lib/format';
import { defaultCenter, geocodeQuery, geocodeUrl } from '../src/lib/geo';
import { goldenVisa, greekCosts, gvThreshold, gvZone, GV_HIGH, GV_LOW, nonEuRuleApplies } from '../src/lib/greece';
import { setLang } from '../src/lib/i18n';
import { getMarket, homeCurrency, marketOf } from '../src/lib/market';
import { priceLabel, pricesFor, PRICES } from '../src/lib/plan';
import { canonIl, districtOptions, ilceler, ilList } from '../src/lib/region';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

afterEach(() => setLang('tr', false));

describe('pazar', () => {
  it('Yunanca Yunanistan, Türkçe ve İngilizce Türkiye', () => {
    expect(marketOf('el')).toBe('GR');
    expect(marketOf('tr')).toBe('TR');
    expect(marketOf('en')).toBe('TR');
    expect(getMarket()).toBe('TR');
    expect(homeCurrency()).toBe('TRY');
    setLang('el', false);
    expect(getMarket()).toBe('GR');
    expect(homeCurrency()).toBe('EUR');
  });
  it('Türkçede harita İstanbul, Yunancada Atina', () => {
    expect(defaultCenter().lat).toBeCloseTo(41.015, 2);
    setLang('el', false);
    expect(defaultCenter().lat).toBeCloseTo(37.98, 2);
  });
});

describe('bölgeler', () => {
  it('13 bölge, 74 bölge birimi', () => {
    expect(Object.keys(GR_REGIONS)).toHaveLength(13);
    expect(GR_UNITS).toHaveLength(74);
    expect(new Set(GR_UNITS).size).toBe(74);
    for (const u of GR_ISLAND_UNITS) expect(GR_UNITS).toContain(u);
  });
  it('yazımları bölge birimine çevirir', () => {
    expect(grUnit('Athens')).toBe('Κεντρικός Τομέας Αθηνών');
    expect(grUnit('ΑΘΗΝΑ')).toBe('Κεντρικός Τομέας Αθηνών');
    expect(grUnit('Selanik')).toBe('Θεσσαλονίκη');
    expect(grUnit('θεσσαλονικη')).toBe('Θεσσαλονίκη');
    expect(grUnit('Santorini')).toBe('Θήρα');
    expect(grUnit('Girit')).toBe('Ηράκλειο');
    expect(grUnit('Πειραιάς')).toBe('Πειραιάς');
    expect(grUnit('İstanbul')).toBe('');
  });
  it('il listesi ve ilçeler pazara göre', () => {
    expect(ilList()).toContain('İstanbul');
    expect(canonIl('istanbul')).toBe('İstanbul');
    expect(ilceler('İstanbul').length).toBeGreaterThan(30);
    setLang('el', false);
    expect(ilList()).toBe(GR_UNITS);
    expect(canonIl('mykonos')).toBe('Μύκονος');
    expect(ilceler('Μύκονος')).toEqual([]);
    expect(districtOptions('Μύκονος', [{ city: 'Mykonos', district: 'Άνω Μερά' }, { city: 'Θήρα', district: 'Οία' }], 'Μύκονος')).toEqual(['Άνω Μερά']);
  });
});

describe('Yunanistan masrafları', () => {
  it('ikinci elde %3,09 devir vergisi, vergi değeri büyükse ondan', () => {
    const c = greekCosts({ price: 300_000, notaryPct: 0, registryPct: 0, lawyerPct: 0, agentPct: 0 });
    expect(c.taxRate).toBe(3.09);
    expect(c.lines.find((l) => l.key === 'tax')!.amount).toBe(9270);
    expect(c.total).toBe(9270);
    const o = greekCosts({ price: 300_000, objectiveValue: 400_000, notaryPct: 0, registryPct: 0, lawyerPct: 0, agentPct: 0 });
    expect(o.lines[0].amount).toBe(12_360);
  });
  it('varsayılan oranlarla toplam fiyatın yaklaşık %7-8i', () => {
    const c = greekCosts({ price: 200_000 });
    // vergi 6.180 + noter 1.984 + sicil 950 + avukat 2.480 + emlakçı 4.960
    expect(c.total).toBe(16_554);
    expect(c.totalPct).toBeGreaterThan(7);
    expect(c.totalPct).toBeLessThan(11);
  });
  it('yeni yapıda KDV seçilince devir vergisi yerine %24', () => {
    const c = greekCosts({ price: 100_000, newBuildVat: true, notaryPct: 0, registryPct: 0, lawyerPct: 0, agentPct: 0 });
    expect(c.lines[0]).toMatchObject({ key: 'vat', amount: 24_000 });
  });
  it('AB dışı alıcıya 1 Temmuz 2027den itibaren %15,45', () => {
    expect(nonEuRuleApplies('2027-06-30')).toBe(false);
    expect(nonEuRuleApplies('2027-07-01')).toBe(true);
    const before = greekCosts({ price: 100_000, nonEuResident: true, contractDate: '2027-06-30', notaryPct: 0, registryPct: 0, lawyerPct: 0, agentPct: 0 });
    expect(before.nonEuApplied).toBe(false);
    expect(before.total).toBe(3090);
    const after = greekCosts({ price: 100_000, nonEuResident: true, contractDate: '2027-07-01', notaryPct: 0, registryPct: 0, lawyerPct: 0, agentPct: 0 });
    expect(after.nonEuApplied).toBe(true);
    expect(after.taxRate).toBe(15.45);
    expect(after.total).toBe(15_450);
  });
});

describe('Golden Visa', () => {
  it('bölgeye göre eşik', () => {
    expect(gvZone('Κεντρικός Τομέας Αθηνών')).toBe('high');
    expect(gvZone('Ανατολική Αττική')).toBe('high');
    expect(gvThreshold('Thessaloniki')).toBe(GV_HIGH);
    expect(gvThreshold('Μύκονος')).toBe(GV_HIGH);
    expect(gvThreshold('Santorini')).toBe(GV_HIGH);
    expect(gvThreshold('Χαλκιδική')).toBe(GV_LOW);
    expect(gvThreshold('Πάτρα')).toBe(GV_LOW);
    expect(gvThreshold('Patras')).toBe(GV_LOW);
    expect(gvZone('Κέρκυρα')).toBe('island');
    expect(gvThreshold('Κέρκυρα')).toBe(GV_HIGH);
    expect(gvThreshold('Κέρκυρα', true)).toBe(GV_LOW);
    expect(gvThreshold('İzmir')).toBe(null);
  });
  it('fiyat, alan ve satılık şartı', () => {
    expect(goldenVisa({ status: 'Satılık', priceEur: 850_000, city: 'Athens', area: 130 }).eligible).toBe(true);
    expect(goldenVisa({ status: 'Satılık', priceEur: 650_000, city: 'Athens', area: 130 }).eligible).toBe(false);
    expect(goldenVisa({ status: 'Satılık', priceEur: 450_000, city: 'Χαλκιδική', area: 130 }).eligible).toBe(true);
    expect(goldenVisa({ status: 'Satılık', priceEur: 450_000, city: 'Χαλκιδική', area: 100 }).eligible).toBe(false);
    expect(goldenVisa({ status: 'Kiralık', priceEur: 900_000, city: 'Athens', area: 200 }).eligible).toBe(false);
    expect(goldenVisa({ status: 'Satılık', priceEur: 450_000, city: 'Χαλκιδική', area: 0 }).eligible).toBe(null);
    expect(goldenVisa({ status: 'Satılık', priceEur: null, city: 'Athens', area: 130 }).eligible).toBe(null);
    const conv = goldenVisa({ status: 'Satılık', priceEur: 260_000, city: 'Athens', area: 60, conversion: true });
    expect(conv.threshold).toBe(250_000);
    expect(conv.eligible).toBe(true);
  });
  it('işaret ilan özelliklerinde saklanır', () => {
    expect(cleanFeatures(['Asansör', GOLDEN_VISA, 'uydurma'], 'Daire')).toEqual(['Asansör', GOLDEN_VISA]);
    expect(cleanFeatures([GOLDEN_VISA], 'Arsa')).toEqual([GOLDEN_VISA]);
    expect(cleanFeatures(['Asansör'], 'Daire')).toEqual(['Asansör']);
  });
});

describe('telefon', () => {
  it('Türkiyede değişmez, Yunanistanda 30 eklenir', () => {
    expect(intlPhone('0532 111 22 33')).toBe('905321112233');
    expect(intlPhoneGr('691 234 5678')).toBe('306912345678');
    expect(intlPhoneGr('210 123 4567')).toBe('302101234567');
    expect(intlPhoneGr('+30 691 234 5678')).toBe('306912345678');
    expect(intlPhoneGr('0532 111 22 33')).toBe('905321112233');
    setLang('el', false);
    expect(intlPhone('6912345678')).toBe('306912345678');
  });
});

describe('harita araması', () => {
  it('Yunanistanda Yunanistan ile aranır', () => {
    const l = { hood: 'Κολωνάκι', district: 'Αθήνα', city: 'Κεντρικός Τομέας Αθηνών' };
    expect(geocodeQuery(l, 'TR')).not.toContain('Ελλάδα');
    expect(geocodeQuery(l, 'GR')).toContain('Ελλάδα');
    expect(geocodeUrl('x', 'GR')).toContain('countrycodes=gr');
    expect(geocodeUrl('x', 'TR')).toContain('countrycodes=tr');
  });
});

describe('Yunanistan yer gösterme belgesi', () => {
  const office = { name: 'Günaydın Property', agent: 'Salih', tel: '+30 210 000 0000' } as never;
  const listing = { id: 'l1', title: 'Kolonaki 3+1', deal: 'Satılık', type: 'Daire', price: 850_000, currency: 'EUR', city: 'Κεντρικός Τομέας Αθηνών', district: 'Αθήνα', hood: 'Κολωνάκι', ada: '050680313001', gross: 140, rooms: '3+1', floor: '', heat: '', owner: '', ownerTel: '', status: 'Aktif', desc: '', photo: '', created: '2026-12-16' } as never;
  const client = { id: 'c1', name: 'John Smith', tel: '+44 7700 900000' } as never;
  const ctx = { office, settings: { yetkiNo: '123456701000', address: 'Σκουφά 10, Αθήνα', consultant: '' }, listing, client, day: '2026-12-16', time: '11:00' };

  it('Yunanca ve İngilizce şablon, Türkiye şablonlarından ayrı', () => {
    expect(GR_TEMPLATES.map((t) => t.kind)).toEqual(['gosterme-el', 'gosterme-en']);
    expect(TEMPLATES.some((t) => t.kind.startsWith('gosterme-'))).toBe(false);
    expect(templateOf('gosterme-el')?.lang).toBe('el');
  });
  it('Yunanca belge', () => {
    const t = templateOf('gosterme-el')!;
    const v = Object.fromEntries(t.fields.map((f) => [f.key, f.init ? f.init(ctx) : '']));
    expect(v.kaek).toBe('050680313001');
    expect(v.gun).toBe('16.12.2026');
    const d = buildDoc(t, ctx, v);
    const html = docHtml(d);
    expect(html).toContain('lang="el"');
    expect(html).toContain('ΔΕΛΤΙΟ ΥΠΟΔΕΙΞΗΣ ΑΚΙΝΗΤΟΥ');
    expect(html).toContain('050680313001');
    expect(html).toContain('Ημερομηνία και υπογραφή');
    expect(html).not.toContain('Tarih ve imza');
    expect(html).not.toContain('T.C. kimlik');
    expect(docText(d)).toContain('Υπογραφή:');
  });
  it('İngilizce belge', () => {
    const t = templateOf('gosterme-en')!;
    const v = Object.fromEntries(t.fields.map((f) => [f.key, f.init ? f.init(ctx) : '']));
    const html = docHtml(buildDoc(t, ctx, v));
    expect(html).toContain('lang="en"');
    expect(html).toContain('PROPERTY VIEWING RECORD');
    expect(html).toContain('John Smith');
    expect(html).toContain('2% of the purchase price plus 24% VAT');
  });
  it('Türkiye belgesi değişmedi', () => {
    const t = templateOf('gosterme')!;
    const v = Object.fromEntries(t.fields.map((f) => [f.key, f.init ? f.init(ctx) : '']));
    const html = docHtml(buildDoc(t, ctx, v));
    expect(html).toContain('lang="tr"');
    expect(html).toContain('Tarih ve imza');
  });
});

describe('Premium fiyatı', () => {
  it('Türkiyede TL, Yunanistanda euro', () => {
    expect(pricesFor('TR')).toMatchObject({ ...PRICES, cur: 'TRY' });
    expect(pricesFor('GR').cur).toBe('EUR');
    expect(priceLabel(149, 'TRY')).toBe('149 TL');
    expect(priceLabel(1490, 'TRY')).toBe('1.490 TL');
    expect(priceLabel(14.9, 'EUR')).toBe('14,90 €');
    expect(priceLabel(149, 'EUR')).toBe('149 €');
    expect(pricesFor('GR')).toMatchObject({ monthly: 6.99, yearly: 69.9 });
    expect(priceLabel(6.99, 'EUR')).toBe('6,99 €');
    expect(priceLabel(69.9, 'EUR')).toBe('69,90 €');
  });
});

describe('ofis ağı: ülke ayrımı', () => {
  const { networkMarket, networkGoldenVisa } = require('../src/lib/network');
  const base = { deal: 'Satılık', price: 450000, currency: 'EUR', gross: 130, net: 110 };
  test('şehirden ülke', () => {
    expect(networkMarket({ city: 'Χαλκιδική' })).toBe('GR');
    expect(networkMarket({ city: 'İstanbul' })).toBe('TR');
    expect(networkMarket({ city: '' })).toBe('TR');
  });
  test('Golden Visa işareti yalnız Yunanistan ilanında', () => {
    expect(networkGoldenVisa({ ...base, city: 'Χαλκιδική' })).toBe(true);
    expect(networkGoldenVisa({ ...base, city: 'Χαλκιδική', price: 300000 })).toBe(false);
    expect(networkGoldenVisa({ ...base, city: 'Χαλκιδική', currency: 'TRY' })).toBe(null);
    expect(networkGoldenVisa({ ...base, city: 'İstanbul' })).toBe(null);
  });
});
