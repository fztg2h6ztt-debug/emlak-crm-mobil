// Firmaya özel sürümler. Hangi sürümün derleneceğini EXPO_PUBLIC_BRAND belirler
// (boşsa standart ValenCRM, 1.0.3'e kadar adı Emlak CRM'di). Örnek: EXPO_PUBLIC_BRAND=mostar npm run build:pages
import type { ImageSourcePropType } from 'react-native';

export interface Brand {
  id: string;
  /** Uygulama adı: başlık, ana ekran simgesi ve paylaşım metinlerinde. */
  appName: string;
  /** İlk açılışta ofis adı. */
  officeName: string;
  /** Panelin üstündeki logo. */
  logo?: ImageSourcePropType;
  /**
   * Deneme sürümü: ortak veritabanına bağlanmaz, örnek kayıtlarla açılır,
   * değişiklikler yalnızca o telefonda kalır.
   */
  demo: boolean;
  /** Varsayılan renklerin üzerine yazılanlar (theme.ts'teki anahtarlar). */
  colors?: Record<string, string>;
  typeHue?: Record<string, string>;
}

const standard: Brand = { id: '', appName: 'ValenCRM', officeName: 'Emlak Ofisi', demo: false };

const mostar: Brand = {
  id: 'mostar',
  appName: 'Mostar CRM',
  officeName: 'Mostar Projeleri Satış Ofisi',
  logo: require('../assets/brands/mostar/logo.png'),
  demo: true,
  // Logodaki altın (#84754D) ve antrasit (#3C3C3B); altın, beyaz yazıyla okunsun diye bir ton koyu.
  colors: {
    background: '#F3F1EC',
    ink: '#2E2D2B',
    line: '#DDD8CC',
    lineSoft: '#EEEBE3',
    brick: '#7A6B44',
    brickBg: '#F5F1E7',
    dark: '#3C3C3B',
    wall: '#F7F4EE',
  },
  typeHue: { Daire: '#7A6B44', İşyeri: '#3C3C3B', Dükkan: '#3C3C3B' },
};

const brands: Record<string, Brand> = { mostar };

export const BRAND: Brand = brands[(process.env.EXPO_PUBLIC_BRAND || '').toLowerCase()] ?? standard;
