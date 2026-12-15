// Ofisin çalıştığı il: yeni ilanda varsayılan il, müşteri formundaki ilçe listesi ve sahibinden aramaları buna göre.
// Cihazda saklanır (veritabanı değişmez). Seçilmemişse portföyde en çok geçen il, o da yoksa İstanbul kullanılır.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

import { ILCELER, ILLER } from '../data/iller';
import { lower } from './format';

export const IL_KEY = 'emlak-crm/il';
export const DEFAULT_IL = 'İstanbul';

/** Yazılan il adını listedeki yazımına çevirir ("istanbul" → "İstanbul"); listede yoksa olduğu gibi döner. */
export function canonIl(s: string): string {
  const k = lower((s || '').trim());
  return ILLER.find((i) => lower(i) === k) ?? (s || '').trim();
}

/** İlin ilçeleri; il listede yoksa boş. */
export const ilceler = (il: string): readonly string[] => ILCELER[canonIl(il)] ?? [];

/** İlanlarda en çok geçen il. */
export function commonIl(cities: string[]): string {
  const n = new Map<string, number>();
  for (const c of cities) {
    const k = canonIl(c);
    if (k) n.set(k, (n.get(k) ?? 0) + 1);
  }
  let best = '';
  let max = 0;
  for (const [k, v] of n) if (v > max) { best = k; max = v; }
  return best;
}

let saved = '';
let loaded = false;
const subs = new Set<() => void>();
const get = () => saved;
const subscribe = (f: () => void) => { subs.add(f); return () => subs.delete(f); };

export function setHomeIl(il: string): void {
  saved = canonIl(il);
  subs.forEach((f) => f());
  if (saved) AsyncStorage.setItem(IL_KEY, saved).catch(() => {});
  else AsyncStorage.removeItem(IL_KEY).catch(() => {});
}

/** Çalışılan il. cities: ofisin ilanlarındaki iller (seçim yoksa en çok geçen kullanılır). */
export function useHomeIl(cities: string[] = []): { il: string; chosen: boolean; setIl: (il: string) => void } {
  const v = useSyncExternalStore(subscribe, get, get);
  useEffect(() => {
    if (loaded) return;
    loaded = true;
    AsyncStorage.getItem(IL_KEY).then((x) => { if (x && !saved) { saved = x; subs.forEach((f) => f()); } }).catch(() => {});
  }, []);
  return { il: v || commonIl(cities) || DEFAULT_IL, chosen: !!v, setIl: setHomeIl };
}

/**
 * İlçe seçenekleri: ilin resmi ilçeleri ve o ilde daha önce yazılmış ilçeler (ör. eski kayıtlarda farklı yazım).
 * used: ilan ve müşteri kayıtları; city boşsa varsayılan ile ait sayılır.
 */
export function districtOptions(il: string, used: { city?: string; district?: string }[], homeIl = DEFAULT_IL): string[] {
  const k = canonIl(il);
  const set = new Set<string>(ilceler(k));
  for (const u of used) {
    const d = (u.district || '').trim();
    if (d && canonIl(u.city || homeIl) === k) set.add(d);
  }
  return [...set].sort((a, b) => a.localeCompare(b, 'tr'));
}
