import type { Client, Listing } from '../src/data/types';
import { payback, yearsText } from '../src/lib/calc';
import { favoriteMatches, matchKey, matchReasons, runEngine } from '../src/lib/match';
import { addPoint, arrowHead, exportSize, fillOf, fit, hasInk, nearFirst, pathD, toUnit, drawShapes, type CanvasLike, type Shape } from '../src/lib/sketch';

const L = (o: Partial<Listing>): Listing => ({
  id: 'l', title: 'İlan', deal: 'Satılık', type: 'Daire', price: 5_000_000, rooms: '3+1', floor: '', heat: '', city: 'İstanbul', district: 'Kadıköy',
  hood: '', owner: '', ownerTel: '', status: 'Aktif', desc: '', photo: '', created: '2026-12-01', ...o,
});
const C = (o: Partial<Client>): Client => ({
  id: 'c', name: 'Ayşe', tel: '', kind: 'Alıcı', heat: 'Sıcak', type: 'Daire', rooms: '3+1', district: 'Kadıköy', budMin: 4_000_000, budMax: 6_000_000,
  note: '', created: '2026-12-01', last: '2026-12-01', ...o,
});

describe('eşleşme motoru', () => {
  const ls = [L({ id: 'a' }), L({ id: 'b', district: 'Üsküdar', price: 6_400_000 }), L({ id: 'x', status: 'Satıldı' }), L({ id: 'k', deal: 'Kiralık', price: 30_000 })];
  const cs = [C({ id: '1' }), C({ id: '2', name: 'Burak', kind: 'Kiracı', budMin: 0, budMax: 35_000 }), C({ id: '3', kind: 'Satıcı' }), C({ id: '4', name: 'Can', district: 'Beşiktaş', budMax: 1_000_000, budMin: 0, type: 'Villa', rooms: '5+1' })];

  it('talepleri sayar, satılan ilanı ve satıcıyı dışarıda bırakır', () => {
    const r = runEngine(cs, ls);
    expect(r.seekers).toBe(3);
    expect(r.open).toBe(3);
    expect(r.matches.map(matchKey)).toEqual(expect.arrayContaining(['1:a', '2:k']));
    expect(r.matches.some((m) => m.listing.id === 'x')).toBe(false);
    expect(r.unmatched.map((c) => c.id)).toEqual(['4']);
    expect(r.matches[0].score).toBeGreaterThanOrEqual(r.matches[r.matches.length - 1].score);
    expect(r.fresh.size).toBe(0);
  });

  it('önceki çalışmadan sonra çıkan eşleşmeyi yeni sayar', () => {
    const r = runEngine(cs, ls, { at: '2026-12-14T10:00:00Z', keys: ['1:a'] });
    expect(r.fresh.has('1:a')).toBe(false);
    expect(r.fresh.has('2:k')).toBe(true);
  });

  it('nedenleri yazar', () => {
    expect(matchReasons(cs[0], ls[0])).toEqual(['Bütçeye uygun', 'Daire', '3+1', 'Kadıköy']);
    const r = matchReasons(cs[0], ls[1]);
    expect(r[0]).toBe('Bütçeyi %7 aşıyor');
    expect(r).toContain('Üsküdar (istenen Kadıköy)');
  });

  it('favoriden silinen kaydı düşürür', () => {
    const f = favoriteMatches(['1:a', '9:a', '1:zz'], cs, ls);
    expect(f.map(matchKey)).toEqual(['1:a']);
  });
});

describe('geri dönüş', () => {
  it('fiyat / yıllık kira', () => {
    const r = payback(6_000_000, 25_000);
    expect(r.grossYear).toBe(300_000);
    expect(r.years).toBe(20);
    expect(r.grossPct).toBe(5);
    expect(yearsText(r.years)).toBe('20 yıl');
  });
  it('giderleri düşer, kira yoksa sonsuz', () => {
    const r = payback(6_000_000, 25_000, 60_000);
    expect(r.netYear).toBe(240_000);
    expect(yearsText(r.years)).toBe('25 yıl');
    expect(payback(6_000_000, 0).years).toBe(Infinity);
    expect(yearsText(Infinity)).toBe('—');
    expect(yearsText(17.33)).toBe('17 yıl 4 ay');
  });
});

describe('çizim', () => {
  it('koordinatları 0–1 arasına çevirir ve sınırlar', () => {
    expect(toUnit(50, 25, 100, 50)).toEqual({ x: 0.5, y: 0.5 });
    expect(toUnit(-5, 80, 100, 50)).toEqual({ x: 0, y: 1 });
  });
  it('yakın noktaları atar', () => {
    const a = addPoint([], { x: 0.1, y: 0.1 });
    expect(addPoint(a, { x: 0.1005, y: 0.1 })).toBe(a);
    expect(addPoint(a, { x: 0.2, y: 0.1 })).toHaveLength(2);
  });
  it('SVG yolu ve kapalı alan', () => {
    expect(pathD([{ x: 0, y: 0 }, { x: 1, y: 1 }], 200, 100)).toBe('M0 0 L200 100');
    expect(pathD([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }], 10, 10, true)).toBe('M0 0 L10 0 L10 10 Z');
    expect(nearFirst([{ x: 0.1, y: 0.1 }, { x: 0.5, y: 0.1 }, { x: 0.5, y: 0.5 }], { x: 0.11, y: 0.11 })).toBe(true);
    expect(nearFirst([{ x: 0.1, y: 0.1 }, { x: 0.5, y: 0.1 }], { x: 0.11, y: 0.11 })).toBe(false);
  });
  it('ok ucu kanatları uca yakın ve simetrik', () => {
    const [l, r] = arrowHead({ x: 0, y: 0.5 }, { x: 1, y: 0.5 }, 100, 100, 10);
    expect(l.x).toBeCloseTo(r.x);
    expect(l.y + r.y).toBeCloseTo(100);
    expect(l.x).toBeLessThan(100);
  });
  it('boyutlar ve renk', () => {
    expect(fit(4000, 3000, 400, 600)).toEqual({ w: 400, h: 300 });
    expect(fit(3000, 4000, 400, 300)).toEqual({ w: 225, h: 300 });
    expect(exportSize(4000, 3000)).toEqual({ w: 2048, h: 1536 });
    expect(exportSize(800, 600)).toEqual({ w: 800, h: 600 });
    expect(fillOf('#E8392B')).toBe('rgba(232,57,43,0.22)');
    expect(hasInk([{ kind: 'area', color: '#fff', w: 0.01, pts: [{ x: 0, y: 0 }], closed: false }])).toBe(false);
    expect(hasInk([{ kind: 'text', color: '#fff', size: 0.05, at: { x: 0, y: 0 }, text: 'Arsa' }])).toBe(true);
  });
  it('tuvale bütün şekilleri çizer', () => {
    const calls: string[] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (t, k: string) => (k in t ? t[k] : (...a: unknown[]) => calls.push(`${k}(${a.join(',')})`)),
      set: (t, k: string, v) => ((t[k] = v), true),
    }) as unknown as CanvasLike;
    const shapes: Shape[] = [
      { kind: 'area', color: '#E8392B', w: 0.01, pts: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }], closed: true },
      { kind: 'line', color: '#FFFFFF', w: 0.01, a: { x: 0, y: 0 }, b: { x: 1, y: 1 }, arrow: true },
      { kind: 'text', color: '#FFC93C', size: 0.05, at: { x: 0.5, y: 0.5 }, text: 'Arsa 520 m²' },
    ];
    drawShapes(ctx, shapes, 1000, 500);
    expect(calls.filter((c) => c.startsWith('fill(')).length).toBe(1);
    expect(calls).toContain('fillText(Arsa 520 m²,500,250)');
    expect(calls.filter((c) => c.startsWith('stroke(')).length).toBe(3);
  });
});
