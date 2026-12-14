// App Store Server Notifications V2 (Emlak CRM Premium aboneliği).
// Yenileme bitiş tarihini uzatır; iade ya da geri alma Premium'u hemen bitirir. Süre dolması için bir şey yapılmaz:
// plan_until geçince uygulama ve veritabanı ofisi ücretsiz sayar.
// App Store Connect > Uygulama > App Information > App Store Server Notifications (Production ve Sandbox) adresine
// bu fonksiyonun adresi yazılır. Apple oturum anahtarı göndermez: verify_jwt=false ile yayınlanır, güven Apple imzasından gelir.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { verifyAppleJWS } from '../_shared/apple.ts';
import { checkTransaction, nextUntil, RENEW_TYPES, REVOKE_TYPES, revokedUntil } from '../_shared/premium.ts';

const env = (k: string) => Deno.env.get(k) ?? '';
const reply = (status: number, text: string) => new Response(text, { status });

export async function handle(req: Request, deps = { verify: verifyAppleJWS, createClient, now: () => Date.now() }) {
  if (req.method !== 'POST') return reply(405, 'POST');
  const BUNDLE = env('APPLE_BUNDLE_ID');
  const PRODUCTS = env('APPLE_PRODUCT_IDS').split(',').map((s) => s.trim()).filter(Boolean);
  if (!BUNDLE || !PRODUCTS.length) return reply(500, 'ayar');

  let note: Record<string, any>;
  try { note = await deps.verify(String((await req.json()).signedPayload ?? '')); } catch { return reply(400, 'imza'); }
  const data = note.data ?? {};
  if (data.bundleId !== BUNDLE || !data.signedTransactionInfo) return reply(200, 'ok');
  const type = String(note.notificationType ?? '');
  const renew = RENEW_TYPES.includes(type), revoke = REVOKE_TYPES.includes(type);
  if (!renew && !revoke) return reply(200, 'ok');

  let tx: Record<string, unknown>;
  try { tx = await deps.verify(String(data.signedTransactionInfo)); } catch { return reply(400, 'imza'); }
  const userId = String(tx.appAccountToken ?? '').toLowerCase();
  if (!userId || !PRODUCTS.includes(String(tx.productId))) return reply(200, 'ok');

  const admin = deps.createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  const { data: m } = await admin.from('members').select('office_id, role').eq('user_id', userId).maybeSingle();
  if (!m || m.role !== 'owner') return reply(200, 'ok'); // hesap silinmiş ya da artık sahibi değil
  const { data: o, error: oe } = await admin.from('offices').select('plan, plan_until').eq('id', m.office_id).maybeSingle();
  if (oe || !o) return reply(500, 'db'); // Apple tekrar dener

  let until: string | null = null;
  if (revoke) until = revokedUntil(o, deps.now());
  else {
    const c = checkTransaction(tx, { bundleId: BUNDLE, products: PRODUCTS, allowSandbox: env('ALLOW_SANDBOX') !== 'false', now: deps.now() });
    if (!c.ok) return reply(200, 'ok');
    until = nextUntil(o, c.until);
  }
  if (!until) return reply(200, 'ok');
  const up = await admin.from('offices').update(revoke ? { plan_until: until } : { plan: 'premium', plan_until: until }).eq('id', m.office_id);
  return up.error ? reply(500, 'db') : reply(200, 'ok');
}

if (import.meta.main) Deno.serve((req) => handle(req));
