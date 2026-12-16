// İlk açılış tanıtımı: uygulamayı ilk kez açana kendiliğinden ilerleyen kısa bir tanıtım gösterilir.
// Bir kez izlenince (ya da "Geç" denince) cihazda işaretlenir; Ayarlar'dan yeniden izlenebilir.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { IconName } from '../components/Icon';
import type { Market } from './market';

export const INTRO_KEY = 'emlak-crm/intro-seen';
/** Bir sahnenin ekranda kalma süresi (ms). */
export const INTRO_SLIDE_MS = 4500;

export interface IntroSlide { key: string; icon: IconName; title: string; text: string }

/** Sahneler (metinler Türkçe anahtar; ekranda tx ile çevrilir). Ağ kapalıysa ağ sahnesi atlanır. */
export function introSlides(market: Market, opts: { network: boolean }): IntroSlide[] {
  const s: IntroSlide[] = [
    { key: 'hos', icon: 'home', title: 'Emlak CRM\'e hoş geldiniz', text: 'Portföyünüz, müşterileriniz ve randevularınız tek yerde, ofisinizdeki herkesle birlikte.' },
    { key: 'eslesme', icon: 'link', title: 'Eşleşme kendiliğinden', text: 'Yeni ilan girince ona uygun müşterileriniz hemen çıkar; tek dokunuşla WhatsApp\'tan haber verirsiniz.' },
  ];
  if (opts.network)
    s.push({ key: 'ag', icon: 'users', title: 'Ofisler arası ağ', text: 'Onay veren ofislerin ilanlarını görün, ortak satış talebi gönderin. Türkiye ve Yunanistan\'daki ofisler aynı ağda.' });
  s.push({ key: 'belge', icon: 'doc', title: 'Belgeler hazır', text: 'Yer gösterme belgesi ve sözleşmeler birkaç dokunuşla dolar, PDF olarak müşteriye gider.' });
  s.push(
    market === 'GR'
      ? { key: 'pazar', icon: 'calc', title: 'Yunanistan\'a göre', text: 'Fiyatlar euro ile; alım masrafları ve Golden Visa uygunluğu ilan girerken hesaplanır.' }
      : { key: 'pazar', icon: 'calc', title: 'Hesaplar elinizin altında', text: 'Tapu harcı, kredi taksiti ve alım masrafları birkaç saniyede hesaplanır.' },
  );
  s.push({ key: 'harita', icon: 'map', title: 'Harita ve sunum', text: 'İlanlarınızı haritada görün, ofis logonuzla sunum hazırlayıp müşteriye gönderin.' });
  return s;
}

// Görünürlük: yüklenene kadar null (hiçbir şey çizilmez), sonra true/false.
let visible: boolean | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export async function loadIntro(): Promise<void> {
  if (visible !== null) return;
  const seen = await AsyncStorage.getItem(INTRO_KEY).catch(() => '1');
  visible = seen !== '1';
  emit();
}

/** Tanıtımı kapatır ve bu cihazda izlendi olarak işaretler. */
export function finishIntro(): void {
  visible = false;
  emit();
  AsyncStorage.setItem(INTRO_KEY, '1').catch(() => {});
}

/** Ayarlar'dan yeniden izlemek için. */
export function showIntro(): void {
  visible = true;
  emit();
}

export function useIntroVisible(): boolean | null {
  return useSyncExternalStore(
    (f) => { subs.add(f); return () => subs.delete(f); },
    () => visible,
    () => visible,
  );
}

/** Anlık değer (test ve hook dışı kullanım). */
export const introVisible = (): boolean | null => visible;

/** Test için. */
export function _resetIntro(): void { visible = null; }
