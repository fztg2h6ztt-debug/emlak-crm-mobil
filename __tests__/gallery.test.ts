import { clampIndex, counterText, indexFromOffset } from '../src/lib/gallery';

describe('büyük fotoğraf görünümü', () => {
  it('sırayı ilk ve son fotoğrafta durdurur', () => {
    expect(clampIndex(-1, 5)).toBe(0);
    expect(clampIndex(7, 5)).toBe(4);
    expect(clampIndex(2, 5)).toBe(2);
    expect(clampIndex(0, 0)).toBe(0);
    expect(clampIndex(NaN, 3)).toBe(0);
  });
  it('kaydırma konumundan ortadaki fotoğrafı bulur', () => {
    expect(indexFromOffset(0, 390, 3)).toBe(0);
    expect(indexFromOffset(400, 390, 3)).toBe(1);
    expect(indexFromOffset(5000, 390, 3)).toBe(2);
    expect(indexFromOffset(100, 0, 3)).toBe(0);
  });
  it('sayaç tek fotoğrafta görünmez', () => {
    expect(counterText(0, 1)).toBe('');
    expect(counterText(1, 4)).toBe('2 / 4');
  });
});
