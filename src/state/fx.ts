import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { FX_URL, isStale, parseRates, type Rates } from '../lib/fx';

const KEY = 'emlak-crm/fx/v1';
let current: Rates | null = null;
let loading: Promise<void> | null = null;
let started = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

function set(r: Rates) {
  current = r;
  emit();
  AsyncStorage.setItem(KEY, JSON.stringify(r)).catch(() => {});
}

/** Önce kayıtlı kuru okur, eskiyse internetten yeniler. Hata olursa eldeki kur kalır. */
export function refreshRates(force = false): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    if (!current) {
      const raw = await AsyncStorage.getItem(KEY).catch(() => null);
      const saved = raw ? (JSON.parse(raw) as Rates) : null;
      if (saved?.date && saved.perTry) {
        current = saved;
        emit();
      }
    }
    if (!force && !isStale(current)) return;
    try {
      const res = await fetch(FX_URL);
      if (!res.ok) return;
      const r = parseRates(await res.json());
      if (r) set(r);
    } catch {
      // Çevrimdışı ya da kaynak yanıt vermedi: son kur kullanılmaya devam eder.
    }
  })().finally(() => {
    loading = null;
  });
  return loading;
}

/** Güncel kur; yoksa null. Uygulama öne geldiğinde eskiyse yenilenir. */
export function useRates(): Rates | null {
  useEffect(() => {
    if (started) return;
    started = true;
    refreshRates();
    AppState.addEventListener('change', (s) => {
      if (s === 'active') refreshRates();
    });
  }, []);
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => current,
    () => current,
  );
}
