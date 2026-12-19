// Klavye yazılan alanı kapatmasın diye ortak yardımcılar.
// iPhone uygulaması: kaydırılan ekran klavye kadar boşluk bırakır ve odaklanan alanı yukarı taşır (Screen içinde).
// Web (Safari ve Chrome telefonda): klavye sayfanın üstüne biner, sayfa küçülmez; görünen alanın yüksekliğinden
// klavyenin kapladığı yer hesaplanır, ekranın altına o kadar boşluk konur ve odaklanan alan görünür yere kaydırılır.
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/** Araç çubuğu açılıp kapanınca oluşan küçük farkları klavye saymamak için alt sınır (px). */
export const KEYBOARD_MIN = 80;

/**
 * Sayfanın altında klavyenin kapladığı yükseklik. layoutHeight sayfanın tam yüksekliği (window.innerHeight),
 * visibleHeight ve visibleTop görünen alanın yüksekliği ve sayfanın ne kadar yukarı kaydırıldığı (visualViewport).
 */
export function keyboardOverlap(layoutHeight: number, visibleHeight: number, visibleTop = 0): number {
  if (!(layoutHeight > 0) || !(visibleHeight > 0)) return 0;
  const over = Math.round(layoutHeight - visibleHeight - Math.max(0, visibleTop));
  return over >= KEYBOARD_MIN ? over : 0;
}

/**
 * Odaklanan alanı kaydırılacak mesafe: alanın altı, klavyenin üstünden gap kadar yukarıda kalmalı.
 * Alan zaten görünüyorsa 0.
 */
export function revealDistance(fieldBottom: number, keyboardTop: number, gap = 24): number {
  const d = Math.round(fieldBottom + gap - keyboardTop);
  return d > 0 ? d : 0;
}

/**
 * Odaklanan alanı görünen bölgenin (ekranın üstü ile klavyenin üstü arası) ortasına getirmek için kaydırma.
 * Pozitif aşağı (içerik yukarı çıkar), negatif yukarı. Alan bölgeye sığmıyorsa üstü bölgenin üstüne hizalanır.
 */
export function centerDistance(fieldTop: number, fieldHeight: number, areaTop: number, areaBottom: number, pad = 12): number {
  const area = areaBottom - areaTop;
  if (!(area > 0)) return 0;
  if (fieldHeight >= area - pad * 2) return Math.round(fieldTop - (areaTop + pad));
  return Math.round(fieldTop + fieldHeight / 2 - (areaTop + areaBottom) / 2);
}

/** Yalnız web: klavye açıkken sayfanın altında kalan yükseklik, kapalıyken 0. */
export function useWebKeyboardOverlap(): number {
  const [over, setOver] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const update = () => setOver(keyboardOverlap(window.innerHeight, vv.height, vv.offsetTop));
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);
  return over;
}

/** Yalnız web: odaklanan alanı kaydırılan kutunun görünen kısmına getirir. */
export function revealWebElement(el: unknown) {
  const node = el as { scrollIntoView?: (o: ScrollIntoViewOptions) => void } | null;
  // Alan görünen bölgenin ortasına gelir (yazılan satır klavyenin hemen üstünde kalmasın).
  node?.scrollIntoView?.({ block: 'center', inline: 'nearest' });
}
