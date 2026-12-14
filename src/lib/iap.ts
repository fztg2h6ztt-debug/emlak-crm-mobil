// iPhone'da Premium aboneliği (App Store, otomatik yenilenen). ArsaTeklif'teki akışın abonelik hali:
// App Store satın alır -> Apple'ın imzalı işlemi (JWS) premium-dogrula fonksiyonuna gider -> sunucu imzayı, uygulamayı,
// ürünü, hesabı ve bitiş tarihini doğrular, ofisi Premium yapar -> ancak bundan sonra işlem bitirilir.
// Sunucu doğrulayamazsa işlem bitirilmez; Apple uygulama her açıldığında yeniden verir.
import {
  type Product, type Purchase, ErrorCode, endConnection, fetchProducts, finishTransaction, getAvailablePurchases,
  initConnection, purchaseErrorListener, purchaseUpdatedListener, requestPurchase,
} from 'expo-iap';
import { PREMIUM_PRODUCTS } from '../config';
import { supabase } from './supabase';
import { APPLE_IAP } from './storeRules';

export type Period = keyof typeof PREMIUM_PRODUCTS;
export type IapResult = { ok: true; until: string | null } | { ok: false; error: string };

const IDS: string[] = Object.values(PREMIUM_PRODUCTS);
let started = false;
let waiter: ((r: IapResult) => void) | null = null;
const seen = new Set<string>();
let subs: { remove: () => void }[] = [];

async function verifyOnServer(p: Purchase): Promise<IapResult & { retry?: boolean }> {
  const jws = p.purchaseToken;
  if (!jws) return { ok: false, error: 'Satın alma bilgisi okunamadı.', retry: true };
  if (!supabase) return { ok: false, error: 'Premium için ortak ofis hesabıyla giriş yapın.', retry: true };
  const { data, error } = await supabase.functions.invoke('premium-dogrula', { body: { signedTransaction: jws } });
  if (error) {
    let msg = 'Satın alma doğrulanamadı. Biraz sonra "Satın alımları geri yükle" ile tekrar deneyin.';
    let status = 0;
    try { const res = (error as any).context as Response; status = res.status; msg = (await res.json()).error || msg; } catch { /* ağ hatası */ }
    return { ok: false, error: msg, retry: !(status >= 400 && status < 500) };
  }
  return { ok: true, until: data?.until ? String(data.until) : null };
}

async function handle(p: Purchase): Promise<IapResult> {
  const key = p.id || p.purchaseToken || '';
  if (seen.has(key)) return { ok: true, until: null };
  seen.add(key);
  const r = await verifyOnServer(p);
  // Doğrulandıysa ya da bu işlem bu hesaba hiç yazılamayacaksa (4xx) bitirilir; ağ/sunucu hatasında bekletilir.
  if (r.ok || r.retry === false) await finishTransaction({ purchase: p, isConsumable: false }).catch(() => {});
  if (!r.ok && r.retry !== false) seen.delete(key);
  return r.ok ? r : { ok: false, error: r.error };
}

/** Ofis sahibi girince bir kez çağrılır: yarım kalan satın almalar ve yenilenen abonelik sunucuya iletilir. */
export async function startIap() {
  if (!APPLE_IAP || started) return;
  started = true;
  try {
    await initConnection();
    subs = [
      purchaseUpdatedListener((p) => {
        if (!IDS.includes(p.productId)) return;
        void handle(p).then((r) => { const w = waiter; waiter = null; w?.(r); });
      }),
      purchaseErrorListener((e) => {
        const w = waiter; waiter = null;
        w?.({ ok: false, error: e.code === ErrorCode.UserCancelled ? '' : e.message || 'Satın alma tamamlanmadı.' });
      }),
    ];
    void syncActive();
  } catch {
    started = false;
  }
}

export async function stopIap() {
  subs.forEach((s) => s.remove()); subs = [];
  if (started) await endConnection().catch(() => {});
  started = false; seen.clear(); waiter = null;
}

/** App Store'daki fiyatlar (yerel para birimiyle). Ürünler henüz yoksa boş döner. */
export async function getPremiumProducts(): Promise<Partial<Record<Period, Product>>> {
  if (!APPLE_IAP) return {};
  await startIap();
  try {
    const list = ((await fetchProducts({ skus: IDS, type: 'subs' })) ?? []) as Product[];
    const out: Partial<Record<Period, Product>> = {};
    (Object.keys(PREMIUM_PRODUCTS) as Period[]).forEach((k) => {
      const p = list.find((x) => x.id === PREMIUM_PRODUCTS[k]);
      if (p) out[k] = p;
    });
    return out;
  } catch { return {}; }
}

/** userId Apple'a appAccountToken olarak gider; sunucu satın almanın bu hesaba ait olduğunu böyle anlar. */
export async function buyPremium(period: Period, userId: string): Promise<IapResult> {
  if (!APPLE_IAP) return { ok: false, error: 'Satın alma bu cihazda açık değil.' };
  await startIap();
  if (waiter) return { ok: false, error: 'Önceki satın alma sürüyor.' };
  return new Promise<IapResult>((resolve) => {
    waiter = resolve;
    requestPurchase({ type: 'subs', request: { apple: { sku: PREMIUM_PRODUCTS[period], appAccountToken: userId } } })
      .catch((e: any) => {
        if (waiter === resolve) waiter = null;
        resolve({ ok: false, error: e?.code === ErrorCode.UserCancelled ? '' : e?.message || 'Satın alma başlatılamadı.' });
      });
  });
}

/** Geçerli abonelikleri App Store'dan alıp sunucuya iletir ("Satın alımları geri yükle"). */
export async function syncActive(): Promise<IapResult | null> {
  if (!APPLE_IAP) return null;
  try {
    const all = ((await getAvailablePurchases()) ?? []) as Purchase[];
    const mine = all.filter((p) => IDS.includes(p.productId));
    if (!mine.length) return null;
    seen.clear();
    let last: IapResult | null = null;
    for (const p of mine) {
      last = await handle(p);
      if (last.ok) return last;
    }
    return last;
  } catch {
    return { ok: false, error: 'App Store\'a ulaşılamadı.' };
  }
}
