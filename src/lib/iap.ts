// Telefonda Premium aboneliği (otomatik yenilenen): iPhone'da App Store, Android'de Google Play.
// Mağaza satın alır -> satın alma bilgisi premium-dogrula fonksiyonuna gider -> sunucu mağazadan doğrular (Apple'da imzalı
// işlem/JWS, Google'da Play Developer API ile satın alma jetonu), uygulamayı, ürünü, hesabı ve bitiş tarihini denetler,
// ofisi Premium yapar -> ancak bundan sonra işlem bitirilir (Google'da onaylanır; 3 gün içinde onaylanmayan satın almayı Google iade eder).
// Sunucu doğrulayamazsa işlem bitirilmez; mağaza uygulama her açıldığında yeniden verir.
import { Platform } from 'react-native';
import {
  type Product, type Purchase, ErrorCode, endConnection, fetchProducts, finishTransaction, getAvailablePurchases,
  initConnection, purchaseErrorListener, purchaseUpdatedListener, requestPurchase,
} from 'expo-iap';
import { PREMIUM_PRODUCTS } from '../config';
import { supabase } from './supabase';
import { GOOGLE_IAP, STORE_IAP, STORE_NAME } from './storeRules';

export type Period = keyof typeof PREMIUM_PRODUCTS;
export type IapResult = { ok: true; until: string | null } | { ok: false; error: string };

const IDS: string[] = Object.values(PREMIUM_PRODUCTS);
let started = false;
let waiter: ((r: IapResult) => void) | null = null;
const seen = new Set<string>();
let subs: { remove: () => void }[] = [];
let products: Product[] = [];

/** Sunucuya gidecek istek gövdesi: Apple'da imzalı işlem, Google'da ürün ve satın alma jetonu. */
export function verifyBody(p: Pick<Purchase, 'productId' | 'purchaseToken'>, os: string = Platform.OS): Record<string, string> | null {
  const token = p.purchaseToken;
  if (!token) return null;
  return os === 'android' ? { platform: 'android', productId: p.productId, purchaseToken: token } : { signedTransaction: token };
}

async function verifyOnServer(p: Purchase): Promise<IapResult & { retry?: boolean }> {
  const body = verifyBody(p);
  if (!body) return { ok: false, error: 'Satın alma bilgisi okunamadı.', retry: true };
  if (!supabase) return { ok: false, error: 'Premium için ortak ofis hesabıyla giriş yapın.', retry: true };
  const { data, error } = await supabase.functions.invoke('premium-dogrula', { body });
  if (error) {
    let msg = 'Satın alma doğrulanamadı. Biraz sonra "Satın alımları geri yükle" ile tekrar deneyin.';
    let status = 0;
    try { const res = (error as any).context as Response; status = res.status; msg = (await res.json()).error || msg; } catch { /* ağ hatası */ }
    return { ok: false, error: msg, retry: !(status >= 400 && status < 500) };
  }
  return { ok: true, until: data?.until ? String(data.until) : null };
}

async function handle(p: Purchase): Promise<IapResult> {
  // Google'da ödemesi bekleyen satın alma (ör. nakit/havale) henüz geçerli değil; tamamlanınca yeniden gelir.
  if (p.purchaseState === 'pending') return { ok: false, error: 'Ödeme onay bekliyor. Tamamlanınca Premium kendiliğinden açılır.' };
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
  if (!STORE_IAP || started) return;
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

/** Mağazadaki fiyatlar (yerel para birimiyle, vergiler dahil). Ürünler henüz yoksa boş döner. */
export async function getPremiumProducts(): Promise<Partial<Record<Period, Product>>> {
  if (!STORE_IAP) return {};
  await startIap();
  try {
    products = ((await fetchProducts({ skus: IDS, type: 'subs' })) ?? []) as Product[];
    const out: Partial<Record<Period, Product>> = {};
    (Object.keys(PREMIUM_PRODUCTS) as Period[]).forEach((k) => {
      const p = products.find((x) => x.id === PREMIUM_PRODUCTS[k]);
      if (p) out[k] = p;
    });
    return out;
  } catch { return {}; }
}

/**
 * Google Play'de bir aboneliği satın almak için temel planın teklif jetonu gerekir. Ürünün (tek) temel planı seçilir;
 * ücretsiz deneme gibi ek teklifler kullanılmaz (deneme süresini sunucu, yeni ofise 30 gün Premium olarak verir).
 */
export function baseOfferToken(product: unknown): string | null {
  const offers = ((product as { subscriptionOffers?: { offerTokenAndroid?: string | null; id?: string | null; basePlanIdAndroid?: string | null }[] })
    ?.subscriptionOffers ?? []).filter((o) => !!o.offerTokenAndroid);
  const base = offers.find((o) => !o.id || o.id === o.basePlanIdAndroid) ?? offers[0];
  return base?.offerTokenAndroid ?? null;
}

/** userId mağazaya hesap kimliği olarak gider (Apple: appAccountToken, Google: obfuscatedAccountId); sunucu satın almanın bu hesaba ait olduğunu böyle anlar. */
export async function buyPremium(period: Period, userId: string): Promise<IapResult> {
  if (!STORE_IAP) return { ok: false, error: 'Satın alma bu cihazda açık değil.' };
  await startIap();
  if (waiter) return { ok: false, error: 'Önceki satın alma sürüyor.' };
  const sku = PREMIUM_PRODUCTS[period];
  let offerToken: string | null = null;
  if (GOOGLE_IAP) {
    if (!products.some((p) => p.id === sku)) await getPremiumProducts();
    offerToken = baseOfferToken(products.find((p) => p.id === sku));
    if (!offerToken) return { ok: false, error: `Abonelik şu an ${STORE_NAME}'dan alınamıyor. Biraz sonra tekrar deneyin.` };
  }
  return new Promise<IapResult>((resolve) => {
    waiter = resolve;
    requestPurchase({
      type: 'subs',
      request: GOOGLE_IAP
        ? { google: { skus: [sku], subscriptionOffers: [{ sku, offerToken: offerToken! }], obfuscatedAccountId: userId } }
        : { apple: { sku, appAccountToken: userId } },
    }).catch((e: any) => {
      if (waiter === resolve) waiter = null;
      resolve({ ok: false, error: e?.code === ErrorCode.UserCancelled ? '' : e?.message || 'Satın alma başlatılamadı.' });
    });
  });
}

/** Geçerli abonelikleri mağazadan alıp sunucuya iletir ("Satın alımları geri yükle"). */
export async function syncActive(): Promise<IapResult | null> {
  if (!STORE_IAP) return null;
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
    return { ok: false, error: `${STORE_NAME}'a ulaşılamadı.` };
  }
}
