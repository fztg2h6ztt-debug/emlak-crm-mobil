// Uygulama dili: Türkçe (asıl), İngilizce ve Yunanca.
// Metinler Türkçe yazılır ve tx('Türkçe metin') ile çevrilir; çevirisi olmayan metin Türkçe kalır.
// Dil değişince kök ekran yeniden çizilir (bkz. app/_layout.tsx), bu yüzden tx her bileşende kanca gerektirmez.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { EL } from '../i18n/el';
import { EN } from '../i18n/en';

export const LANGS = ['tr', 'en', 'el'] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_NAMES: Record<Lang, string> = { tr: 'Türkçe', en: 'English', el: 'Ελληνικά' };
/** Sayı, tarih ve sıralama için kullanılan yerel ayar. */
export const LOCALES: Record<Lang, string> = { tr: 'tr-TR', en: 'en-GB', el: 'el-GR' };
export const LANG_KEY = 'emlak-crm/lang';

const DICTS: Record<Lang, Record<string, string> | null> = { tr: null, en: EN, el: EL };

let current: Lang = 'tr';
const subs = new Set<() => void>();

export const isLang = (v: unknown): v is Lang => typeof v === 'string' && (LANGS as readonly string[]).includes(v);

/** Cihazın dili İngilizce ya da Yunanca ise onu, değilse Türkçeyi seçer. */
export function deviceLang(locale?: string): Lang {
  const l = (locale ?? (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().locale : '') ?? '').toLowerCase();
  if (l.startsWith('el')) return 'el';
  if (l.startsWith('en')) return 'en';
  return 'tr';
}

export const getLang = (): Lang => current;
export const locale = (): string => LOCALES[current];

export function setLang(l: Lang, save = true): void {
  if (l === current) return;
  current = l;
  if (save) AsyncStorage.setItem(LANG_KEY, l).catch(() => {});
  subs.forEach((f) => f());
}

/** Kayıtlı dili okur; yoksa cihaz dilini kullanır. Uygulama açılırken bir kez çağrılır. */
export async function loadLang(): Promise<Lang> {
  let saved: string | null = null;
  try {
    saved = await AsyncStorage.getItem(LANG_KEY);
  } catch {
    saved = null;
  }
  setLang(isLang(saved) ? saved : deviceLang(), false);
  return current;
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, getLang);
}

/**
 * Türkçe metni seçili dile çevirir. {0}, {ad} gibi yer tutucular vars ile doldurulur.
 * Çeviri yoksa Türkçe metin kullanılır.
 */
export function tx(s: string, vars?: Record<string, string | number | null | undefined>): string {
  const d = DICTS[current];
  let out = (d && d[s]) || s;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k] ?? '') : m));
  return out;
}

/** Çeviri sözlüğünde olmayan metinler (testlerde eksik çeviriyi bulmak için). */
export function missing(keys: string[], l: Exclude<Lang, 'tr'>): string[] {
  const d = DICTS[l] ?? {};
  return keys.filter((k) => !d[k]);
}
