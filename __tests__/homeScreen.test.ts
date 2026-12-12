import { HOME_SCREEN_TOP_GAP, homeScreenTopGap } from '../src/lib/homeScreen';

describe('homeScreenTopGap', () => {
  it('ana ekrandan açılan iPhone web uygulamasında boşluk ekler', () => {
    expect(homeScreenTopGap('web', { standalone: true })).toBe(HOME_SCREEN_TOP_GAP);
  });
  it('Safari sekmesinde, masaüstünde ve telefon uygulamasında eklemez', () => {
    expect(homeScreenTopGap('web', { standalone: false })).toBe(0);
    expect(homeScreenTopGap('web', {})).toBe(0);
    expect(homeScreenTopGap('web', undefined)).toBe(0);
    expect(homeScreenTopGap('ios', { standalone: true })).toBe(0);
  });
});
