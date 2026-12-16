// İlk açılış tanıtımı: sahneler, çeviriler ve bir kez gösterilme.
jest.mock('@react-native-async-storage/async-storage', () => {
  const m = new Map<string, string>();
  return { __esModule: true, default: { getItem: async (k: string) => m.get(k) ?? null, setItem: async (k: string, v: string) => { m.set(k, v); } } };
});
import { EL } from '../src/i18n/el';
import { EN } from '../src/i18n/en';
import { _resetIntro, finishIntro, introSlides, introVisible, loadIntro, showIntro } from '../src/lib/intro';

describe('tanıtım sahneleri', () => {
  test('Türkiye ve Yunanistan için farklı son sahne, ağ kapalıysa ağ sahnesi yok', () => {
    const tr = introSlides('TR', { network: true });
    const gr = introSlides('GR', { network: true });
    expect(tr.map((s) => s.key)).toEqual(['hos', 'eslesme', 'ag', 'belge', 'pazar', 'harita']);
    expect(gr.find((s) => s.key === 'pazar')!.text).toMatch(/Golden Visa/);
    expect(tr.find((s) => s.key === 'pazar')!.text).toMatch(/Tapu/);
    expect(introSlides('TR', { network: false }).map((s) => s.key)).not.toContain('ag');
  });
  test('her sahne İngilizce ve Yunancaya çevrili', () => {
    for (const m of ['TR', 'GR'] as const)
      for (const s of introSlides(m, { network: true }))
        for (const k of [s.title, s.text]) {
          expect(EN[k]).toBeTruthy();
          expect(EL[k]).toBeTruthy();
        }
  });
});

describe('bir kez gösterilir', () => {
  test('ilk açılışta görünür, bitince bir daha görünmez, Ayarlar\'dan yeniden açılır', async () => {
    _resetIntro();
    await loadIntro();
    expect(introVisible()).toBe(true);
    finishIntro();
    expect(introVisible()).toBe(false);
    await new Promise((r) => setTimeout(r, 0));
    _resetIntro();
    await loadIntro();
    expect(introVisible()).toBe(false);
    showIntro();
    expect(introVisible()).toBe(true);
  });
});

describe('web: Yunan harfleri için yazı tipi', () => {
  test('dört ağırlık, yalnız Yunan harfleri, ağırlıksız kural', () => {
    const { greekFontCss } = require('../src/lib/greekFont');
    const css: string = greekFontCss({ regular: 'r.otf', medium: 'm.otf', bold: 'b.otf', heavy: 'h.otf' });
    expect(css.match(/@font-face/g)).toHaveLength(4);
    expect(css).toContain('font-family:"SchibstedGrotesk_400Regular";src:url("r.otf")');
    expect(css).toContain('font-family:"SchibstedGrotesk_800ExtraBold";src:url("h.otf")');
    expect(css).toContain('unicode-range:U+0370-03FF');
    expect(css).not.toContain('font-weight');
  });
});
