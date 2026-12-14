import { checkTransaction, nextUntil, revokedUntil } from '../supabase/functions/_shared/premium';

const now = Date.parse('2026-12-20T10:00:00Z');
const rules = { bundleId: 'com.emlakcrm.mobil', products: ['emlakcrm_premium_aylik', 'emlakcrm_premium_yillik'], allowSandbox: true, now };
const uid = '0f8c2a52-1111-4222-8333-944455556666';
const tx = (o: Record<string, unknown> = {}) => ({
  bundleId: 'com.emlakcrm.mobil', productId: 'emlakcrm_premium_aylik', type: 'Auto-Renewable Subscription',
  appAccountToken: uid.toUpperCase(), environment: 'Production', expiresDate: Date.parse('2027-01-20T10:00:00Z'), ...o,
});

describe('Premium aboneliği doğrulama', () => {
  it('geçerli aboneliği kabul eder ve bitiş tarihini verir', () => {
    expect(checkTransaction(tx(), rules, uid)).toEqual({ ok: true, until: '2027-01-20T10:00:00.000Z', userId: uid });
  });
  it('başka uygulama, ürün, tür ve hesabı reddeder', () => {
    expect(checkTransaction(tx({ bundleId: 'x' }), rules, uid)).toMatchObject({ ok: false, status: 400 });
    expect(checkTransaction(tx({ productId: 'arsa_kilit_1' }), rules, uid)).toMatchObject({ ok: false, error: 'Bilinmeyen ürün' });
    expect(checkTransaction(tx({ type: 'Consumable' }), rules, uid)).toMatchObject({ ok: false });
    expect(checkTransaction(tx(), rules, 'baska-hesap')).toMatchObject({ ok: false, status: 403 });
    expect(checkTransaction(tx({ appAccountToken: undefined }), rules)).toMatchObject({ ok: false, status: 403 });
  });
  it('iade edilmiş ya da süresi dolmuş aboneliği reddeder', () => {
    expect(checkTransaction(tx({ revocationDate: now }), rules, uid)).toMatchObject({ ok: false });
    expect(checkTransaction(tx({ expiresDate: now - 1 }), rules, uid)).toMatchObject({ ok: false, error: 'Aboneliğin süresi dolmuş' });
  });
  it('deneme ortamını yalnızca izin varsa kabul eder', () => {
    expect(checkTransaction(tx({ environment: 'Sandbox' }), rules, uid).ok).toBe(true);
    expect(checkTransaction(tx({ environment: 'Sandbox' }), { ...rules, allowSandbox: false }, uid).ok).toBe(false);
  });
  it('bildirimde hesap appAccountToken içinden okunur', () => {
    expect(checkTransaction(tx(), rules)).toMatchObject({ ok: true, userId: uid });
  });
});

describe('Ofis bitiş tarihi', () => {
  const until = '2027-01-20T10:00:00.000Z';
  it('ücretsiz ofisi Premium yapar', () => expect(nextUntil({ plan: 'free' }, until)).toBe(until));
  it('elle verilmiş süresiz Premium korunur', () => expect(nextUntil({ plan: 'premium', plan_until: null }, until)).toBeNull());
  it('daha geç bitiş kısaltılmaz, daha erken olan uzatılır', () => {
    expect(nextUntil({ plan: 'premium', plan_until: '2027-06-01T00:00:00Z' }, until)).toBeNull();
    expect(nextUntil({ plan: 'premium', plan_until: '2027-01-01T00:00:00Z' }, until)).toBe(until);
  });
  it('iade abonelikli Premiumu hemen bitirir, süresizi bırakır', () => {
    expect(revokedUntil({ plan: 'premium', plan_until: until }, now)).toBe(new Date(now).toISOString());
    expect(revokedUntil({ plan: 'premium', plan_until: null }, now)).toBeNull();
    expect(revokedUntil({ plan: 'free' }, now)).toBeNull();
  });
});
