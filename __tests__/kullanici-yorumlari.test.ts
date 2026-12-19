import { applyDeal, cleanFeatures, dealLabel, DEVREN, oneOf, setOneOf, KITCHEN, BALCONY } from '../src/lib/features';
import { floorsColumn, floorsOf, listingToRow, noteFloorsColumn, rowToListing } from '../src/lib/rows';
import { formatTel, telInput } from '../src/lib/format';
import { centerDistance } from '../src/lib/keyboard';
import { monthCells, shiftMonth } from '../src/components/ui';
import { filterListings } from '../src/lib/office';
import { autoValue, fillBody, fromBuiltIn, placeholders, toDocTemplate } from '../src/lib/customContracts';
import { BLANK, EMPTY_SETTINGS, TEMPLATES, buildDoc, type DocCtx } from '../src/lib/contracts';
import { needsPlace } from '../src/lib/autoPlace';
import { missingFloors } from '../src/state/cloud';
import type { Listing } from '../src/data/types';

const base: Listing = {
  id: 'l1', title: 'Devren dükkan', deal: 'Satılık', type: 'Dükkan', price: 500000, rooms: '', floor: 'Zemin', heat: '',
  city: 'İstanbul', district: 'Başakşehir', hood: 'Kayabaşı', owner: 'Ayşe', ownerTel: '0532 111 22 33', status: 'Aktif', desc: '', photo: '', created: '2026-12-19',
};

describe('devren satılık / kiralık', () => {
  test('Devren Kiralık seçilince işlem Kiralık, işaret özelliklerde', () => {
    const r = applyDeal('Devren Kiralık', ['Köşe']);
    expect(r).toEqual({ deal: 'Kiralık', features: ['Köşe', DEVREN] });
    expect(dealLabel({ deal: r.deal, features: r.features })).toBe('Devren Kiralık');
  });
  test('düz Satılık seçilince devren işareti kalkar', () => {
    expect(applyDeal('Satılık', [DEVREN, 'Köşe'])).toEqual({ deal: 'Satılık', features: ['Köşe'] });
  });
  test('veritabanına gidip gelince devren kalır, işlem kuralı (Satılık/Kiralık) bozulmaz', () => {
    const l = { ...base, features: [DEVREN] };
    const row = listingToRow(l);
    expect(row.deal).toBe('Satılık');
    expect(dealLabel(rowToListing(row))).toBe('Devren Satılık');
  });
  test('portföy filtresi devreni ayrı seçer', () => {
    const list = [base, { ...base, id: 'l2', features: [DEVREN] }];
    expect(filterListings(list, { deal: 'Devren Satılık' }).map((l) => l.id)).toEqual(['l2']);
    expect(filterListings(list, { deal: 'Satılık' }).map((l) => l.id)).toEqual(['l1']);
  });
});

describe('mutfak ve balkon', () => {
  test('her gruptan tek seçim', () => {
    let f = setOneOf([], KITCHEN, 'Açık mutfak');
    f = setOneOf(f, KITCHEN, 'Kapalı mutfak');
    f = setOneOf(f, BALCONY, 'Balkonlu');
    expect(f).toEqual(['Kapalı mutfak', 'Balkonlu']);
    expect(oneOf(f, KITCHEN)).toBe('Kapalı mutfak');
    expect(setOneOf(f, BALCONY, '')).toEqual(['Kapalı mutfak']);
  });
  test('temizlemede korunur, ikisi birden gelirse ilki kalır', () => {
    expect(cleanFeatures(['Balkonsuz', 'Açık mutfak', 'Kapalı mutfak', 'Asansör'], 'Daire')).toEqual(['Asansör', 'Açık mutfak', 'Balkonsuz']);
  });
});

describe('kat sayısı', () => {
  test('0-200 tam sayı geçerli', () => {
    expect(floorsOf(8)).toBe(8);
    expect(floorsOf(0)).toBe(0);
    expect(floorsOf(201)).toBeNull();
    expect(floorsOf(2.5)).toBeNull();
    expect(floorsOf(undefined)).toBeNull();
  });
  test('sütun varken yazılır ve okunur', () => {
    floorsColumn.known = true;
    const row = listingToRow({ ...base, floors: 8 });
    expect(row.floors).toBe(8);
    expect(rowToListing(row).floors).toBe(8);
  });
  test('sunucuda sütun yoksa hiç yazılmaz (kayıt bozulmaz)', () => {
    floorsColumn.known = false;
    expect('floors' in listingToRow({ ...base, floors: 8 })).toBe(false);
    floorsColumn.known = undefined;
  });
  test('okunan satırlarda floors anahtarı varsa sütun var sayılır', () => {
    noteFloorsColumn([{ id: 'a', floors: null }]);
    expect(floorsColumn.known).toBe(true);
    noteFloorsColumn([{ id: 'a' }]);
    expect(floorsColumn.known).toBe(false);
    noteFloorsColumn([]);
    expect(floorsColumn.known).toBe(false);
    floorsColumn.known = undefined;
  });
  test('sütun yok hatası tanınır', () => {
    expect(missingFloors({ message: "Could not find the 'floors' column of 'listings' in the schema cache" })).toBe(true);
    expect(missingFloors({ message: 'new row violates row-level security policy' })).toBe(false);
  });
});

describe('telefon numarası biçimi', () => {
  test('0555 555 55 55', () => {
    expect(formatTel('05555555555')).toBe('0555 555 55 55');
    expect(formatTel('0555 5555 555')).toBe('0555 555 55 55');
    expect(formatTel('0555')).toBe('0555');
    expect(formatTel('05551')).toBe('0555 1');
  });
  test('baştaki sıfırsız ve +90', () => {
    expect(formatTel('5551234567')).toBe('555 123 45 67');
    expect(formatTel('+905551234567')).toBe('+90 555 123 45 67');
  });
  test('fazla rakam kesilir, 00 ile başlayan uluslararası numara olduğu gibi', () => {
    expect(formatTel('055512345678')).toBe('0555 123 45 67');
    expect(formatTel('00441234567890')).toBe('00441234567890');
  });
  test('Yunanistan pazarında dokunulmaz', () => {
    expect(telInput('6941234567', 'GR')).toBe('6941234567');
  });
});

describe('klavye açılınca alan ortalanır', () => {
  test('klavyenin altındaki alan görünen bölgenin ortasına gelir', () => {
    // Görünen bölge 100-500, ortası 300. Alan 600-650 (ortası 625): 325 aşağı kaydırılır.
    expect(centerDistance(600, 50, 100, 500)).toBe(325);
  });
  test('yukarıda kalan alan geri kaydırılır', () => {
    expect(centerDistance(120, 40, 100, 500)).toBe(-160);
  });
  test('bölgeye sığmayan uzun alan üste hizalanır', () => {
    expect(centerDistance(600, 450, 100, 500)).toBe(488);
  });
});

describe('ay takvimi', () => {
  test('ay ileri geri, yıl geçişi', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    expect(shiftMonth('2026-12', 14)).toBe('2028-02');
  });
  test('pazartesiden başlayan haftalar', () => {
    const c = monthCells('2027-03');
    // 1 Mart 2027 pazartesi
    expect(c[0]).toBe('2027-03-01');
    expect(c.filter(Boolean)).toHaveLength(31);
    expect(c.length % 7).toBe(0);
    const d = monthCells('2026-12');
    // 1 Aralık 2026 salı: önde bir boş hücre
    expect(d[0]).toBe('');
    expect(d[1]).toBe('2026-12-01');
  });
});

describe('ofisin kendi sözleşme şablonu', () => {
  const ctx: DocCtx = { office: { name: 'Mostar Emlak', agent: 'Salih', tel: '0212' }, settings: EMPTY_SETTINGS, listing: base };
  test('boşluklar {Alan adı} olarak okunur, tekrarlar bir kez', () => {
    expect(placeholders('{Kiracı adı} ve {Mal sahibi} … {kiracı adı} {Ödeme günü}')).toEqual(['Kiracı adı', 'Mal sahibi', 'Ödeme günü']);
  });
  test('bilinen adlar kayıttan dolar', () => {
    expect(autoValue('Mal sahibi', ctx)).toBe('Ayşe');
    expect(autoValue('ADRES', ctx)).toBe('Kayabaşı Mah., Başakşehir, İstanbul');
    expect(autoValue('Ödeme günü', ctx)).toBe('');
  });
  test('belge: doldurulmayan boşluk noktalı satır, paragraflar ayrı', () => {
    const t = toDocTemplate({ id: 'x', title: 'Kira', body: 'Taraf {Mal sahibi}.\n\nÖdeme {Ödeme günü}.', signs: 'Kiraya veren, Kiracı' });
    const v = { 'f:mal sahibi': 'Ayşe' };
    const d = buildDoc(t, ctx, v);
    expect(d.sections.map((s) => s.paras?.[0])).toEqual(['Taraf Ayşe.', `Ödeme ${BLANK}.`]);
    expect(d.signs.map((s) => s.role)).toEqual(['Kiraya veren', 'Kiracı']);
    expect(t.fields.map((f) => f.label)).toEqual(['Mal sahibi', 'Ödeme günü']);
  });
  test('fillBody boş metinde paragraf çıkarmaz', () => {
    expect(fillBody('  \n\n ', {})).toEqual([]);
  });
  test('hazır şablon düzenlenebilir metne çevrilir, alanlar boşluk olur', () => {
    const k = fromBuiltIn(TEMPLATES[0], ctx);
    expect(k.body.length).toBeGreaterThan(50);
    expect(placeholders(k.body).length).toBeGreaterThan(0);
    expect(k.signs).toBeTruthy();
  });
});

describe('adresten konum', () => {
  test('konumu olmayan ama ilçesi olan ilan yerleştirilir', () => {
    expect(needsPlace(base)).toBe(true);
    expect(needsPlace({ ...base, lat: 41, lng: 28.8 })).toBe(false);
    expect(needsPlace({ ...base, district: '', hood: '' })).toBe(false);
  });
});

describe('ilan metinleri (ekran ekran deneme bulguları)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { listingShareText, sahibindenText } = require('../src/lib/share');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { plainFeatures } = require('../src/lib/features');
  const office = { name: 'Ofis', agent: 'Ali', tel: '' };
  const l = { ...base, features: [DEVREN, 'Açık mutfak', 'Balkonsuz', 'Köşe', 'Golden Visa'] };
  test('devren, mutfak ve balkon özellik listesinde tekrarlanmaz; Golden Visa kalır', () => {
    expect(plainFeatures(l)).toEqual(['Köşe', 'Golden Visa']);
    const t: string = listingShareText(l, office);
    expect(t).toContain('✅ Köşe · Golden Visa');
    expect(t).toContain('Açık mutfak');
  });
  test('m² boşken "- m²" yazılmaz', () => {
    const t: string = listingShareText(l, office);
    expect(t).not.toContain('- m²');
    expect(t).not.toContain('📐');
    expect(listingShareText({ ...l, gross: 120 }, office)).toContain('📐 120 m² brüt');
  });
  test('sahibinden kategorisi devren bilgisini korur', () => {
    expect(sahibindenText(l)).toContain('Kategori: Emlak > İşyeri > Devren Satılık > Dükkan');
  });
});
