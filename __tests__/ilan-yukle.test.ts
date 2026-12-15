import { readFileSync } from 'fs';
import path from 'path';

import { missing } from '../src/lib/i18n';
import { importTemplateCsv, parseListings, parseNumber, parseTable } from '../src/lib/ilanImport';

describe('Excel tablosu okuma', () => {
  it('sekme, noktalı virgül ve virgülü tanır', () => {
    expect(parseTable('a\tb\n1\t2')).toEqual([['a', 'b'], ['1', '2']]);
    expect(parseTable('a;b\r\n1;2\r\n')).toEqual([['a', 'b'], ['1', '2']]);
    expect(parseTable('a,b\n"x, y",2')).toEqual([['a', 'b'], ['x, y', '2']]);
  });
  it('tırnak içindeki satır sonunu ve çift tırnağı korur', () => {
    expect(parseTable('a;b\n"iki\nsatır";"""tırnak"""')).toEqual([['a', 'b'], ['iki\nsatır', '"tırnak"']]);
  });
  it('Türkçe sayı yazımını okur', () => {
    expect(parseNumber('4.250.000 TL')).toBe(4250000);
    expect(parseNumber('85,5')).toBe(85.5);
    expect(parseNumber('1.250')).toBe(1250);
    expect(parseNumber('')).toBeUndefined();
  });
});

describe('ilan yükleme', () => {
  const head = 'Başlık\tİşlem\tFiyat\tİlçe\tŞehir\tOda\tDurum';
  it('geçerli satırları ilana çevirir, şehir boşsa ofisin ili', () => {
    const r = parseListings(`${head}\nDeniz manzaralı\tSatılık\t4.250.000\tKonak\t\t3+1\t\nBahçeli\tKiralık\t25000\tÇankaya\tankara\t2+1\tPasif`, [], 'İzmir');
    expect(r.errors).toEqual([]);
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0].listing).toMatchObject({ title: 'Deniz manzaralı', deal: 'Satılık', price: 4250000, city: 'İzmir', district: 'Konak', status: 'Aktif', currency: 'TRY' });
    expect(r.rows[1].listing).toMatchObject({ deal: 'Kiralık', city: 'Ankara', status: 'Pasif' });
  });
  it('eksik alanları satır numarasıyla bildirir', () => {
    const r = parseListings(`${head}\nA\tSatılık\t\tKonak\nB\tTakas\t100\tKonak\nC\tSatılık\t100\t`, [], 'İzmir');
    expect(r.rows).toHaveLength(0);
    expect(r.errors).toEqual([
      { line: 2, reason: 'Fiyat gerekli.' },
      { line: 3, reason: 'İşlem Satılık ya da Kiralık olmalı.' },
      { line: 4, reason: 'İlçe seçin ya da yazın.' },
    ]);
  });
  it('portföyde olanı ve tablodaki tekrarı atlar', () => {
    const first = parseListings(`${head}\nA\tSatılık\t100\tKonak`, [], 'İzmir').rows.map((x) => x.listing);
    const r = parseListings(`${head}\nA\tSatılık\t100\tKonak\nB\tSatılık\t200\tKonak\nB\tSatılık\t200\tKonak`, first, 'İzmir');
    expect(r.rows).toHaveLength(1);
    expect(r.duplicates).toBe(2);
  });
  it('İngilizce başlıkları tanır, bilinmeyen sütunu söyler', () => {
    const r = parseListings('Title;Deal;Price;District;Notlarım\nFlat;For sale;150000;Konak;x', [], 'İzmir');
    expect(r.unknownColumns).toEqual(['Notlarım']);
    expect(r.rows[0]?.listing).toMatchObject({ title: 'Flat', deal: 'Satılık', price: 150000 });
  });
  it('şablon kendi kendine okunur', () => {
    const r = parseListings(importTemplateCsv('Ankara'), [], 'Ankara');
    expect(r.errors).toEqual([]);
    expect(r.rows[0].listing).toMatchObject({ city: 'Ankara', price: 8500000 });
  });
  it('hata metinlerinin çevirisi var', () => {
    const src = readFileSync(path.join(__dirname, '../src/lib/ilanImport.ts'), 'utf8');
    const reasons = [...src.matchAll(/reason: '([^']+)'/g)].map((m) => m[1]);
    expect(reasons.length).toBeGreaterThan(3);
    expect(missing(reasons, 'en')).toEqual([]);
    expect(missing(reasons, 'el')).toEqual([]);
  });
});
