// Premium aboneliği kuralları. Dışa bağımlılığı yok; hem sunucu fonksiyonları hem testler kullanır.
// Apple'ın imzası doğrulandıktan sonra gelen işlem bilgisi (JWSTransactionDecodedPayload) burada denetlenir.

export interface PremiumRules {
  bundleId: string;
  products: string[];
  allowSandbox: boolean;
  now: number;
}

export type TxCheck = { ok: true; until: string; userId: string } | { ok: false; status: number; error: string };

/**
 * Satın alma bu uygulamanın, bilinen bir Premium aboneliği ve (uid verilirse) bu hesabın mı; süresi bitmemiş mi.
 * Bildirimlerde uid verilmez: hesap, satın alırken Apple'a giden appAccountToken'dan okunur.
 */
export function checkTransaction(tx: Record<string, unknown>, rules: PremiumRules, uid?: string): TxCheck {
  if (tx.bundleId !== rules.bundleId) return { ok: false, status: 400, error: 'Satın alma bu uygulamaya ait değil' };
  if (!rules.products.includes(String(tx.productId))) return { ok: false, status: 400, error: 'Bilinmeyen ürün' };
  if (tx.type !== 'Auto-Renewable Subscription') return { ok: false, status: 400, error: 'Beklenmeyen ürün türü' };
  const token = String(tx.appAccountToken ?? '').toLowerCase();
  if (!token) return { ok: false, status: 403, error: 'Satın alma bir hesaba bağlı değil' };
  if (uid && token !== uid.toLowerCase()) return { ok: false, status: 403, error: 'Satın alma bu hesaba ait değil' };
  if (tx.revocationDate) return { ok: false, status: 400, error: 'Bu satın alma iade edilmiş' };
  const env = String(tx.environment ?? 'Production');
  if (env !== 'Production' && !rules.allowSandbox) return { ok: false, status: 400, error: 'Deneme satın alması kabul edilmiyor' };
  const expires = Number(tx.expiresDate);
  if (!expires || expires <= rules.now) return { ok: false, status: 400, error: 'Aboneliğin süresi dolmuş' };
  return { ok: true, until: new Date(expires).toISOString(), userId: token };
}

/**
 * Ofise yazılacak bitiş tarihi. null: dokunma.
 * Elle verilmiş süresiz Premium (plan_until boş) korunur; var olan daha geç bir bitiş kısaltılmaz.
 */
export function nextUntil(office: { plan?: unknown; plan_until?: unknown }, until: string): string | null {
  if (office.plan === 'premium' && !office.plan_until) return null;
  const cur = office.plan === 'premium' && office.plan_until ? Date.parse(String(office.plan_until)) : 0;
  return cur >= Date.parse(until) ? null : until;
}

/** İade ya da geri alma: yalnızca abonelikle gelmiş (bitişi olan) Premium hemen biter. */
export function revokedUntil(office: { plan?: unknown; plan_until?: unknown }, now: number): string | null {
  if (office.plan !== 'premium' || !office.plan_until) return null;
  return Date.parse(String(office.plan_until)) > now ? new Date(now).toISOString() : null;
}

export const RENEW_TYPES = ['SUBSCRIBED', 'DID_RENEW', 'REFUND_REVERSED', 'OFFER_REDEEMED'];
export const REVOKE_TYPES = ['REFUND', 'REVOKE'];
