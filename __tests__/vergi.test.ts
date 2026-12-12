/// <reference types="jest" />
import { dmyToIso, fiveYearsAfter, hesaplaVergi, maskDmy, prevMonth, ruleFor, tariffTax, vergiText, YEAR_RULES, YIUFE, YIUFE_LAST, type VergiInput } from '../src/lib/vergi';

const base = (o: Partial<VergiInput> = {}): VergiInput => ({
  acquire: 'bedelli', buyDate: '2024-03-15', saleDate: '2026-06-10', buyPrice: 4_000_000, salePrice: 7_000_000, expenses: 0, ...o,
});

describe('değer artış kazancı yardımcıları', () => {
  it('tarih yazımını çevirir ve maskeler', () => {
    expect(dmyToIso('5.3.2024')).toBe('2024-03-05');
    expect(dmyToIso('31.02.2024')).toBe('');
    expect(dmyToIso('2024-03-05')).toBe('');
    expect(maskDmy('05032024')).toBe('05.03.2024');
    expect(maskDmy('0503')).toBe('05.03');
  });
  it('5 yıl ve önceki ay', () => {
    expect(fiveYearsAfter('2021-07-20')).toBe('2026-07-20');
    expect(fiveYearsAfter('2024-02-29')).toBe('2029-03-01');
    expect(prevMonth('2026-01-15')).toBe('2025-12');
    expect(prevMonth('2026-06-01')).toBe('2026-05');
  });
  it('2025 ve 2026 tarifeleri GİB tebliğlerindeki sabit tutarları verir', () => {
    const t25 = YEAR_RULES[2025].tariff;
    expect(tariffTax(158_000, t25)).toBeCloseTo(23_700, 6);
    expect(tariffTax(330_000, t25)).toBeCloseTo(58_100, 6);
    expect(tariffTax(800_000, t25)).toBeCloseTo(185_000, 6);
    expect(tariffTax(4_300_000, t25)).toBeCloseTo(1_410_000, 6);
    const t26 = YEAR_RULES[2026].tariff;
    expect(tariffTax(190_000, t26)).toBeCloseTo(28_500, 6);
    expect(tariffTax(400_000, t26)).toBeCloseTo(70_500, 6);
    expect(tariffTax(1_000_000, t26)).toBeCloseTo(232_500, 6);
    expect(tariffTax(5_300_000, t26)).toBeCloseTo(1_737_500, 6);
    expect(tariffTax(6_300_000, t26)).toBeCloseTo(2_137_500, 6);
  });
  it('istisna tutarları ve sonraki yıllar', () => {
    expect(YEAR_RULES[2025].exemption).toBe(120_000);
    expect(YEAR_RULES[2026].exemption).toBe(150_000);
    expect(ruleFor(2027).rule.year).toBe(2026);
    expect(ruleFor(2027).note).toMatch(/2027/);
  });
  it('Yİ-ÜFE tablosu GİB örnekleriyle aynı', () => {
    expect(YIUFE['2022-10']).toBe(2011.13);
    expect(YIUFE['2024-01']).toBe(3035.59);
    expect(YIUFE[YIUFE_LAST]).toBeGreaterThan(0);
    // GİB rehberi: Eylül 2022 alış 3.000.000 TL, Nisan 2025 satış → endeksli maliyet 6.770.540,15 TL
    const r = hesaplaVergi(base({ buyDate: '2022-09-10', saleDate: '2025-04-10', buyPrice: 3_000_000, salePrice: 8_000_000 }));
    expect(r.indexed).toBe(true);
    expect(r.cost).toBeCloseTo(6_770_540.15, 1);
  });
  it('yıllık değişimler hep pozitif sayı, ay boşluğu yok', () => {
    const keys = Object.keys(YIUFE).sort();
    for (let i = 1; i < keys.length; i++) expect(prevMonth(`${keys[i]}-15`)).toBe(keys[i - 1]);
  });
});

describe('hesaplaVergi', () => {
  it('miras ve bağışta vergi yok', () => {
    expect(hesaplaVergi(base({ acquire: 'bedelsiz' })).status).toBe('bedelsiz');
  });
  it('5 yıl geçtiyse vergi yok, yıl dönümü günü temkinli olarak içeride', () => {
    expect(hesaplaVergi(base({ buyDate: '2021-01-10', saleDate: '2026-01-11' })).status).toBe('bes-yil');
    const onDay = hesaplaVergi(base({ buyDate: '2021-06-10', saleDate: '2026-06-10' }));
    expect(onDay.status).not.toBe('bes-yil');
    expect(onDay.nearLimit).toBe(true);
  });
  it('eksik veya ters tarih', () => {
    expect(hesaplaVergi(base({ buyDate: '' })).status).toBe('eksik');
    expect(hesaplaVergi(base({ saleDate: '2023-01-01' })).status).toBe('eksik');
    expect(hesaplaVergi(base({ buyPrice: 0 })).status).toBe('eksik');
  });
  it('endeksleme sonrası kazanç yoksa vergi yok', () => {
    const r = hesaplaVergi(base({ buyDate: '2024-01-10', saleDate: '2026-01-10', buyPrice: 5_000_000, salePrice: 6_000_000 }));
    // Aralık 2023 → Aralık 2025: 4783,04 / 2915,02 ≈ %64 artış
    expect(r.indexed).toBe(true);
    expect(r.status).toBe('zarar');
  });
  it('kazanç istisnanın altındaysa beyan yok', () => {
    const r = hesaplaVergi(base({ buyDate: '2026-01-05', saleDate: '2026-04-20', buyPrice: 5_000_000, salePrice: 5_100_000 }));
    // Aralık 2025 → Mart 2026: %7,6 artış, endeksleme yok
    expect(r.indexed).toBe(false);
    expect(r.gain).toBe(100_000);
    expect(r.status).toBe('istisna');
  });
  it('vergi doğar, giderler ve istisna düşülür, diğer gelir dilimi yükseltir', () => {
    const r = hesaplaVergi(base({ buyDate: '2026-01-05', saleDate: '2026-04-20', buyPrice: 5_000_000, salePrice: 6_000_000, expenses: 150_000 }));
    expect(r.status).toBe('vergi');
    expect(r.gain).toBe(850_000);
    expect(r.base).toBe(700_000);
    expect(r.tax).toBeCloseTo(70_500 + 300_000 * 0.27, 6);
    const r2 = hesaplaVergi(base({ buyDate: '2026-01-05', saleDate: '2026-04-20', buyPrice: 5_000_000, salePrice: 6_000_000, expenses: 150_000, otherIncome: 1_000_000 }));
    expect(r2.tax).toBeCloseTo(700_000 * 0.35, 6);
  });
  it('tabloda olmayan ay için elle endeks', () => {
    const r = hesaplaVergi(base({ buyDate: '2025-06-01', saleDate: '2027-02-10' }));
    expect(r.missingIndex).toEqual(['2027-01']);
    expect(r.indexRise).toBeUndefined();
    const r2 = hesaplaVergi(base({ buyDate: '2025-06-01', saleDate: '2027-02-10', saleIndex: 6200 }));
    expect(r2.missingIndex).toEqual([]);
    expect(r2.indexed).toBe(true);
    expect(r2.ruleNote).toMatch(/2027/);
  });
  it('paylaşım metninde sonuç ve uyarı var', () => {
    const i = base({ buyDate: '2026-01-05', saleDate: '2026-04-20', buyPrice: 5_000_000, salePrice: 6_000_000 });
    const t = vergiText(i, hesaplaVergi(i), 'Moda 3+1');
    expect(t).toMatch(/Moda 3\+1/);
    expect(t).toMatch(/Vergi doğar/);
    expect(t).toMatch(/mali müşavir/);
  });
});
