import { convert, equivalents, isStale, parseRates, roundNice } from '../src/lib/fx';
import { listingsCsv } from '../src/lib/office';
import type { Listing } from '../src/data/types';

// Frankfurter v1 yanıtının biçimi (değerler örnek).
const sample = { amount: 1.0, base: 'TRY', date: '2026-12-10', rates: { EUR: 0.0205, USD: 0.0236, GBP: 0.0181 } };

describe('döviz', () => {
  const r = parseRates(sample, 1000)!;
  it('Frankfurter yanıtını okur', () => {
    expect(r.date).toBe('2026-12-10');
    expect(r.perTry).toEqual({ TRY: 1, EUR: 0.0205, USD: 0.0236, GBP: 0.0181 });
  });
  it('bozuk yanıtı kabul etmez', () => {
    expect(parseRates(null)).toBeNull();
    expect(parseRates({ ...sample, base: 'EUR' })).toBeNull();
    expect(parseRates({ ...sample, rates: { EUR: 0.02 } })).toBeNull();
    expect(parseRates({ ...sample, date: 'dün' })).toBeNull();
  });
  it('para birimleri arasında çevirir', () => {
    expect(convert(10_000_000, 'TRY', 'USD', r)).toBeCloseTo(236_000);
    expect(convert(236_000, 'USD', 'TRY', r)).toBeCloseTo(10_000_000);
    expect(convert(100, 'USD', 'EUR', r)).toBeCloseTo(86.86, 1);
    expect(convert(100, undefined, 'TRY', r)).toBe(100);
    expect(convert(100, 'AED', 'TRY', r)).toBeUndefined();
    expect(convert(100, 'TRY', 'USD', null)).toBeUndefined();
  });
  it('kendi para birimi dışındaki karşılıkları yuvarlayarak verir', () => {
    expect(equivalents(14_750_000, 'TRY', r)).toEqual([{ cur: 'USD', value: 348_000 }, { cur: 'EUR', value: 302_000 }]);
    expect(equivalents(250_000, 'EUR', r).map((e) => e.cur)).toEqual(['TRY', 'USD']);
    expect(equivalents(1000, 'SAR', r)).toEqual([]);
    expect(equivalents(1000, 'TRY', null)).toEqual([]);
  });
  it('okunur yuvarlar', () => {
    expect(roundNice(412_345)).toBe(412_000);
    expect(roundNice(8_765)).toBe(8_770);
    expect(roundNice(45_678)).toBe(45_700);
  });
  it('bir saat sonra kuru yeniler', () => {
    expect(isStale(null)).toBe(true);
    expect(isStale(r, 1000 + 30 * 60 * 1000)).toBe(false);
    expect(isStale(r, 1000 + 61 * 60 * 1000)).toBe(true);
  });
  it('Excel aktarımına TL, USD, EUR karşılığı ve kur tarihi sütunlarını ekler', () => {
    const l = { title: 'Deneme', deal: 'Satılık', type: 'Daire', price: 10_000_000, currency: 'TRY', status: 'Aktif' } as Listing;
    const [head, row] = listingsCsv([l], r).split('\r\n').map((x) => x.split(';'));
    const at = (k: string) => row[head.indexOf(k)];
    expect(at('TL karşılığı')).toBe('10000000');
    expect(at('USD karşılığı')).toBe('236000');
    expect(at('EUR karşılığı')).toBe('205000');
    expect(at('Kur tarihi')).toBe('2026-12-10');
    const [, row2] = listingsCsv([l]).split('\r\n').map((x) => x.split(';'));
    expect(row2[head.indexOf('USD karşılığı')]).toBe('');
  });
});
