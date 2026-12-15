// Premium satın alma. iPhone'da Apple aboneliği (lib/iap); web'de ödeme henüz açık değil.
import { useEffect } from 'react';
import { APPLE_IAP } from './storeRules';
import type { Period } from './iap';

export const PAYMENTS_LIVE = APPLE_IAP;

export async function startPurchase(period: Period, userId?: string): Promise<{ ok: boolean; message: string }> {
  if (APPLE_IAP && userId) {
    const { buyPremium } = await import('./iap');
    const r = await buyPremium(period, userId);
    return r.ok ? { ok: true, message: 'Ofisiniz Premium oldu.' } : { ok: false, message: r.error };
  }
  return { ok: false, message: 'Web\'de ödeme henüz açık değil. Premium yakında iPhone uygulamasından, Apple hesabınızla alınabilecek.' };
}

export async function restorePurchases(): Promise<{ ok: boolean; message: string }> {
  if (!APPLE_IAP) return { ok: false, message: '' };
  const { syncActive } = await import('./iap');
  const r = await syncActive();
  if (!r) return { ok: false, message: 'Bu Apple hesabında geçerli bir Premium aboneliği bulunamadı.' };
  return r.ok ? { ok: true, message: 'Premium aboneliğiniz geri yüklendi.' } : { ok: false, message: r.error };
}

/** iPhone: ofis sahibi girince abonelik dinlenir ve geçerli abonelik sunucuya iletilir (yenilemeler dahil); çıkınca kapanır. */
export function usePremiumSync(owner: boolean) {
  useEffect(() => {
    if (!APPLE_IAP) return;
    let off = false;
    import('./iap').then((m) => (owner && !off ? m.startIap() : m.stopIap())).catch(() => {});
    return () => { off = true; };
  }, [owner]);
}
