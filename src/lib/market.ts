// Pazar (ülke) seçimi: uygulama dili Yunanca olunca Yunanistan kuralları, değilse Türkiye kuralları kullanılır.
// Para birimi, tapu masrafları, belge dili, harita merkezi, il listesi ve telefon kodu buna göre değişir.
// Türkçe ve İngilizce seçiliyken davranış eskisi gibi Türkiye'dir.
import type { Currency } from '../data/types';
import { getLang, useLang, type Lang } from './i18n';

export type Market = 'TR' | 'GR';

export const marketOf = (l: Lang): Market => (l === 'el' ? 'GR' : 'TR');
export const getMarket = (): Market => marketOf(getLang());
export const useMarket = (): Market => marketOf(useLang());
export const isGreece = (m: Market = getMarket()) => m === 'GR';

/** Yeni ilan ve müşteride varsayılan para birimi. */
export const homeCurrency = (m: Market = getMarket()): Currency => (m === 'GR' ? 'EUR' : 'TRY');

/** Uluslararası telefon kodu. */
export const PHONE_CODE: Record<Market, string> = { TR: '90', GR: '30' };

/** Haritanın ilk açıldığı yer: İstanbul ya da Atina. */
export const MAP_CENTER: Record<Market, { lat: number; lng: number }> = {
  TR: { lat: 41.015, lng: 28.98 },
  GR: { lat: 37.9838, lng: 23.7275 },
};
