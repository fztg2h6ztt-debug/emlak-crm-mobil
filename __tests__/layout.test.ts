import { TABLET_COLUMN, WEB_COLUMN, frameMaxWidth, isTablet } from '../src/lib/layout';

describe('geniş ekran düzeni', () => {
  it('iPhone ve telefonlarda ekranın tamamı kullanılır', () => {
    for (const w of [320, 375, 393, 440]) {
      expect(isTablet(w)).toBe(false);
      expect(frameMaxWidth('ios', w)).toBeUndefined();
      expect(frameMaxWidth('android', w)).toBeUndefined();
    }
  });
  it('iPad ve tablette içerik ortada okunur genişlikte bir sütun', () => {
    for (const w of [744, 820, 1032, 1376]) {
      expect(isTablet(w)).toBe(true);
      expect(frameMaxWidth('ios', w)).toBe(TABLET_COLUMN);
    }
  });
  it('web eskisi gibi telefon genişliğinde', () => {
    expect(frameMaxWidth('web', 1400)).toBe(WEB_COLUMN);
  });
});
