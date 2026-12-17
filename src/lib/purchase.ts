// Premium satın alma. Telefonda mağaza aboneliği (lib/iap: iPhone'da App Store, Android'de Google Play); web'de ödeme henüz açık değil.
import { useEffect } from 'react';
import { STORE_IAP, STORE_NAME } from './storeRules';
import type { Period } from './iap';

export const PAYMENTS_LIVE = STORE_IAP;

export async function startPurchase(period: Period, userId?: string): Promise<{ ok: boolean; message: string }> {
  if (STORE_IAP && userId) {
    const { buyPremium } = await import('./iap');
    const r = await buyPremium(period, userId);
    return r.ok ? { ok: true, message: 'Ofisiniz Premium oldu.' } : { ok: false, message: r.error };
  }
  return { ok: false, message: 'Web\'de ödeme henüz açık değil. Premium iPhone ve Android uygulamasından, mağaza hesabınızla alınabilir.' };
}

export async function restorePurchases(): Promise<{ ok: boolean; message: string }> {
  if (!STORE_IAP) return { ok: false, message: '' };
  const { syncActive } = await import('./iap');
  const r = await syncActive();
  if (!r) return { ok: false, message: STORE_NAME === 'Google Play' ? 'Bu Google hesabında geçerli bir Premium aboneliği bulunamadı.' : 'Bu Apple hesabında geçerli bir Premium aboneliği bulunamadı.' };
  return r.ok ? { ok: true, message: 'Premium aboneliğiniz geri yüklendi.' } : { ok: false, message: r.error };
}

/** Telefon: ofis sahibi girince abonelik dinlenir ve geçerli abonelik sunucuya iletilir (yenilemeler dahil); çıkınca kapanır. */
export function usePremiumSync(owner: boolean) {
  useEffect(() => {
    if (!STORE_IAP) return;
    let off = false;
    import('./iap').then((m) => (owner && !off ? m.startIap() : m.stopIap())).catch(() => {});
    return () => { off = true; };
  }, [owner]);
}
