// Telefonda saklanan küçük ayarlar (hesaplayıcı oranları, belge bilgileri, elle girilen emsaller).
// Veritabanına yazılmaz; şema değişikliği gerektirmez.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

const PREFIX = 'emlak-crm/pref/v1/';
const cache = new Map<string, unknown>();

/** Kaydedilmiş değer, yüklenene kadar varsayılan. merge varsa kayıtlı nesne varsayılanla birleştirilir. */
export function usePref<T>(key: string, initial: T): [T, (v: T | ((old: T) => T)) => void, boolean] {
  const [value, setValue] = useState<T>(() => (cache.has(key) ? (cache.get(key) as T) : initial));
  const [ready, setReady] = useState(cache.has(key));
  useEffect(() => {
    if (cache.has(key)) return;
    let live = true;
    AsyncStorage.getItem(PREFIX + key)
      .then((raw) => {
        if (!live) return;
        if (raw) {
          try {
            const saved = JSON.parse(raw) as T;
            const v = isObj(initial) && isObj(saved) ? ({ ...initial, ...saved } as T) : saved;
            cache.set(key, v);
            setValue(v);
          } catch {
            // Bozuk kayıt: varsayılanla devam edilir.
          }
        }
      })
      .catch(() => {})
      .finally(() => live && setReady(true));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback(
    (v: T | ((old: T) => T)) =>
      setValue((old) => {
        const next = typeof v === 'function' ? (v as (o: T) => T)(old) : v;
        cache.set(key, next);
        AsyncStorage.setItem(PREFIX + key, JSON.stringify(next)).catch(() => {});
        return next;
      }),
    [key],
  );
  return [value, set, ready];
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Bir ayarı bileşen dışından yazar (ör. ofis ağı onayı verilince "soru soruldu" işareti). */
export function setPrefNow<T>(key: string, value: T): void {
  cache.set(key, value);
  AsyncStorage.setItem(PREFIX + key, JSON.stringify(value)).catch(() => {});
}
