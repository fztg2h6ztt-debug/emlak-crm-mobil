// Ofisin çalıştığı il: yeni ilanda varsayılan il, müşteri formundaki ilçe listesi ve sahibinden aramaları buna göre.
// Cihazda saklanır (veritabanı değişmez). Seçilmemişse portföyde en çok geçen il, o da yoksa İstanbul kullanılır.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

import { GR_UNITS, grUnit } from '../data/gr-bolgeler';
import { ILCELER, ILLER } from '../data/iller';
import { lower } from './format';
import { getMarket, useMarket, type Market } from './market';

export const IL_KEY = 'emlak-crm/il';
export const DEFAULT_IL = 'İstanbul';
/** Yunanca seçiliyken varsayılan bölge birimi (Atina merkezi). */
export const DEFAULT_GR_IL = 'Κεντρικός Τομέας Αθηνών';

/** İl listesi: Türkiye'de 81 il, Yunanistan'da 74 bölge birimi. */
export const ilList = (m: Market = getMarket()): readonly string[] => (m === 'GR' ? GR_UNITS : ILLER);
export const defaultIl = (m: Market = getMarket()) => (m === 'GR' ? DEFAULT_GR_IL : DEFAULT_IL);

/** Yazılan il adını listedeki yazımına çevirir ("istanbul" → "İstanbul"); listede yoksa olduğu gibi döner. */
export function canonIl(s: string, m: Market = getMarket()): string {
  if (m === 'GR') return grUnit(s) || (s || '').trim();
  const k = lower((s || '').trim());
  return ILLER.find((i) => lower(i) === k) ?? (s || '').trim();
}

/** İlin ilçeleri; il listede yoksa boş. */
export const ilceler = (il: string, m: Market = getMarket()): readonly string[] => (m === 'GR' ? [] : ILCELER[canonIl(il, m)] ?? []);

/** İlanlarda en çok geçen il. */
export function commonIl(cities: string[], m: Market = getMarket()): string {
  const n = new Map<string, number>();
  for (const c of cities) {
    const k = canonIl(c, m);
    if (k) n.set(k, (n.get(k) ?? 0) + 1);
  }
  let best = '';
  let max = 0;
  for (const [k, v] of n) if (v > max) { best = k; max = v; }
  return best;
}

// Seçilen il her pazar için ayrı saklanır: Yunanca seçilince Türkiye'deki il, Türkçeye dönünce Yunan bölgesi kullanılmaz.
const keyOf = (m: Market) => (m === 'GR' ? IL_KEY + '/gr' : IL_KEY);
const saved: Record<Market, string> = { TR: '', GR: '' };
let loaded = false;
let version = 0;
const subs = new Set<() => void>();
const get = () => version;
const subscribe = (f: () => void) => { subs.add(f); return () => subs.delete(f); };
const emit = () => { version++; subs.forEach((f) => f()); };

export function setHomeIl(il: string, m: Market = getMarket()): void {
  saved[m] = canonIl(il, m);
  emit();
  if (saved[m]) AsyncStorage.setItem(keyOf(m), saved[m]).catch(() => {});
  else AsyncStorage.removeItem(keyOf(m)).catch(() => {});
}

/** Çalışılan il. cities: ofisin ilanlarındaki iller (seçim yoksa en çok geçen kullanılır). */
export function useHomeIl(cities: string[] = []): { il: string; chosen: boolean; setIl: (il: string) => void } {
  useSyncExternalStore(subscribe, get, get);
  const m = useMarket();
  useEffect(() => {
    if (loaded) return;
    loaded = true;
    for (const k of ['TR', 'GR'] as const) {
      AsyncStorage.getItem(keyOf(k)).then((x) => { if (x && !saved[k]) { saved[k] = x; emit(); } }).catch(() => {});
    }
  }, []);
  const v = saved[m];
  const list = ilList(m);
  const common = commonIl(cities.filter((c) => list.includes(canonIl(c, m))), m);
  return { il: v || common || defaultIl(m), chosen: !!v, setIl: (il: string) => setHomeIl(il, m) };
}

/**
 * İlçe seçenekleri: ilin resmi ilçeleri ve o ilde daha önce yazılmış ilçeler (ör. eski kayıtlarda farklı yazım).
 * used: ilan ve müşteri kayıtları; city boşsa varsayılan ile ait sayılır.
 */
export function districtOptions(il: string, used: { city?: string; district?: string }[], homeIl = defaultIl()): string[] {
  const m = getMarket();
  const k = canonIl(il, m);
  const set = new Set<string>(ilceler(k, m));
  for (const u of used) {
    const d = (u.district || '').trim();
    if (d && canonIl(u.city || homeIl, m) === k) set.add(d);
  }
  return [...set].sort((a, b) => a.localeCompare(b, m === 'GR' ? 'el' : 'tr'));
}
