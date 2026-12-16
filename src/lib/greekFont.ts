// Uygulamanın yazı tipi (Schibsted Grotesk) Yunan harflerinin çoğunu içermiyor. Web'de tarayıcı eksik harfleri
// tırnaklı (serif) bir yazı tipiyle doldurup karışık görünüm çıkarıyor. Aynı aile adlarına yalnız Yunan
// harfleri için Inter'in Yunanca alt kümesini bağlarız (unicode-range); Latin harfler değişmez ve dosya yalnız
// Yunanca yazı ekrana gelince iner (~18 KB). Lisans: assets/fonts/greek/OFL.txt.
// iPhone ve Android eksik harfleri sistemin düz yazı tipiyle gösterir; orada bir şey yapılmaz.
import { Asset } from 'expo-asset';
import { Platform } from 'react-native';

import { fonts } from '../theme';

export const GREEK_RANGE = 'U+0370-03FF';

type Weights = { regular: string; medium: string; bold: string; heavy: string };

/** Yunan harfleri için @font-face kuralları (saf metin; test edilebilir). */
export function greekFontCss(uri: Weights): string {
  // Ağırlık yazılmaz: expo-font'un kuralı da ağırlıksız; ikisi aynı tanımda olunca tarayıcı Yunan harfleri
  // için sonra eklenen kuralı önce dener (CSS Fonts: aynı tanımlı kurallar sondan başa denenir).
  const face = (family: string, url: string) =>
    `@font-face{font-family:"${family}";src:url("${url}") format("opentype");unicode-range:${GREEK_RANGE};font-display:swap;}`;
  return [face(fonts.regular, uri.regular), face(fonts.medium, uri.medium), face(fonts.bold, uri.bold), face(fonts.heavy, uri.heavy)].join('\n');
}

/** Web'de yazı tipleri yüklendikten sonra çağrılır: kural <head>'in sonuna konur (expo-font'unkinden sonra). Telefonda bir şey yapmaz. */
export function installGreekFont(): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || !document.head) return;
  let el = document.querySelector('style[data-greek-font]');
  if (!el) {
    const u = (m: number) => Asset.fromModule(m).uri;
    el = document.createElement('style');
    el.setAttribute('data-greek-font', '');
    el.textContent = greekFontCss({
      regular: u(require('../../assets/fonts/greek/InterGreek-Regular.otf')),
      medium: u(require('../../assets/fonts/greek/InterGreek-Medium.otf')),
      bold: u(require('../../assets/fonts/greek/InterGreek-Bold.otf')),
      heavy: u(require('../../assets/fonts/greek/InterGreek-ExtraBold.otf')),
    });
  }
  document.head.appendChild(el); // varsa sona taşır
}
