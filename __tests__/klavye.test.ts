import { KEYBOARD_MIN, keyboardOverlap, revealDistance } from '../src/lib/keyboard';

describe('klavye: yazılan alan klavyenin altında kalmasın', () => {
  test('web: klavye kapalıyken boşluk yok', () => {
    expect(keyboardOverlap(844, 844, 0)).toBe(0);
  });
  test('web: iPhone klavyesi açılınca altta klavye kadar boşluk', () => {
    expect(keyboardOverlap(844, 508, 0)).toBe(336);
  });
  test('web: Safari sayfayı yukarı kaydırdıysa o kısım düşülür', () => {
    expect(keyboardOverlap(844, 508, 120)).toBe(216);
  });
  test('web: adres çubuğu gibi küçük değişimler klavye sayılmaz', () => {
    expect(keyboardOverlap(844, 844 - (KEYBOARD_MIN - 1), 0)).toBe(0);
  });
  test('web: bozuk değerlerde boşluk yok', () => {
    expect(keyboardOverlap(0, 0, 0)).toBe(0);
    expect(keyboardOverlap(NaN, 500, 0)).toBe(0);
  });
  test('iPhone: klavyenin altında kalan alan yukarı kaydırılır', () => {
    // Alanın altı 700'de, klavye 520'den başlıyor: 700 + 24 - 520
    expect(revealDistance(700, 520)).toBe(204);
  });
  test('iPhone: görünen alan kaydırılmaz', () => {
    expect(revealDistance(400, 520)).toBe(0);
    expect(revealDistance(496, 520)).toBe(0);
  });
});
