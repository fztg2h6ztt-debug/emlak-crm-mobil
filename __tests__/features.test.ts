import { cleanFeatures, featureGroup, heatList, heatText, toggle } from '../src/lib/features';
import { listingToRow, rowToListing } from '../src/lib/rows';
import { listingShareText, sahibindenText } from '../src/lib/share';
import type { Listing } from '../src/data/types';

const base: Listing = {
  id: 'l1', title: 'Site içi 3+1', deal: 'Satılık', type: 'Daire', price: 1000000, rooms: '3+1', floor: '2', heat: 'Kombi',
  city: 'İstanbul', district: 'Başakşehir', hood: '', owner: '', ownerTel: '', status: 'Aktif', desc: '', photo: '', created: '2026-12-12',
};

describe('ısıtma çoklu seçim', () => {
  test('eski tek değer aynen okunur', () => {
    expect(heatList('Kombi')).toEqual(['Kombi']);
    expect(heatList('')).toEqual([]);
    expect(heatList(undefined)).toEqual([]);
  });
  test('birden çok değer, tekrarsız ve harf farkı eşlenir', () => {
    expect(heatList('Merkezi, yerden ısıtma, Merkezi')).toEqual(['Merkezi', 'Yerden ısıtma']);
  });
  test('bilinmeyen eski değer korunur', () => {
    expect(heatList('Şömine')).toEqual(['Şömine']);
    expect(heatText(['Şömine', 'Kombi'])).toBe('Kombi, Şömine');
  });
  test('metne çevirirken seçenek sırası', () => {
    expect(heatText(['Yerden ısıtma', 'Merkezi'])).toBe('Merkezi, Yerden ısıtma');
    expect(heatText([])).toBe('');
  });
  test('toggle', () => {
    expect(toggle(['Kombi'], 'Klima')).toEqual(['Kombi', 'Klima']);
    expect(toggle(['Kombi', 'Klima'], 'Kombi')).toEqual(['Klima']);
  });
});

describe('site ve işyeri özellikleri', () => {
  test('tipe göre grup', () => {
    expect(featureGroup('Daire')?.options).toContain('Kapalı otopark');
    expect(featureGroup('Rezidans')?.options).toContain('Fitness salonu');
    expect(featureGroup('İşyeri')?.options).toContain('Asma katlı');
    expect(featureGroup('Dükkan')?.options).toContain('Depolu');
    expect(featureGroup('Arsa')).toBeNull();
  });
  test('temizleme: bilinmeyen atılır, sıra seçenek listesinden', () => {
    expect(cleanFeatures(['Fitness salonu', 'Kapalı otopark', 'uydurma', 'Kapalı otopark'])).toEqual(['Kapalı otopark', 'Fitness salonu']);
    expect(cleanFeatures('bozuk')).toEqual([]);
  });
  test('tip değişince başka grubun özellikleri düşer', () => {
    expect(cleanFeatures(['Depolu', 'Sosyal tesis'], 'İşyeri')).toEqual(['Depolu']);
    expect(cleanFeatures(['Depolu', 'Sosyal tesis'], 'Daire')).toEqual(['Sosyal tesis']);
    expect(cleanFeatures(['Depolu'], 'Arsa')).toEqual([]);
  });
});

describe('veritabanı satırı', () => {
  test('özellikler ve çoklu ısıtma gidip gelir', () => {
    const l = { ...base, heat: 'Merkezi, Yerden ısıtma', features: ['Site içinde', 'Oyun', 'Açık otopark'] };
    const row = listingToRow(l);
    expect(row.heat).toBe('Merkezi, Yerden ısıtma');
    expect(row.features).toEqual(['Site içinde', 'Açık otopark']);
    const back = rowToListing(row);
    expect(back.heat).toBe('Merkezi, Yerden ısıtma');
    expect(back.features).toEqual(['Site içinde', 'Açık otopark']);
  });
  test('özelliksiz eski satır', () => {
    const row = listingToRow(base);
    expect(row.features).toEqual([]);
    delete row.features;
    expect(rowToListing(row).features).toBeUndefined();
    expect(rowToListing({ ...row, features: [] }).features).toBeUndefined();
  });
});

describe('paylaşım metinleri', () => {
  test('özellikler metinlerde', () => {
    const l = { ...base, features: ['Kapalı otopark', 'Sosyal tesis'] };
    const office = { name: 'Ofis', agent: '', tel: '' } as never;
    expect(listingShareText(l, office)).toContain('Kapalı otopark · Sosyal tesis');
    expect(sahibindenText(l)).toContain('Özellikler: Kapalı otopark, Sosyal tesis');
    expect(sahibindenText(base)).not.toContain('Özellikler');
  });
});
