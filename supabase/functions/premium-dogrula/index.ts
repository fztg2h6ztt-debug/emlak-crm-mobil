// iPhone'da alınan Premium aboneliğini doğrular ve ofisi Premium yapar (offices.plan, plan_until).
// İstek: POST { signedTransaction } + kullanıcının oturum anahtarı. Yalnızca ofis sahibi alabilir.
// Uygulama her açılışta geçerli aboneliği tekrar gönderir; yenilenen abonelik bitiş tarihini böyle de uzatır.
// Ortam değişkenleri: APPLE_BUNDLE_ID (com.emlakcrm.mobil), APPLE_PRODUCT_IDS (virgüllü),
// ALLOW_SANDBOX ('true' varsayılan: App Store incelemesi ve TestFlight deneme ortamında satın alır; deneme abonelikleri dakikalar içinde biter).
// Veritabanında yeni tablo ya da sütun gerekmez.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { AppleVerifyError, verifyAppleJWS } from '../_shared/apple.ts';
import { checkTransaction, nextUntil } from '../_shared/premium.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const out = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const env = (k: string) => Deno.env.get(k) ?? '';

export async function handle(req: Request, deps = { verify: verifyAppleJWS, createClient, now: () => Date.now() }) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out(405, { error: 'Yalnızca POST' });
  const BUNDLE = env('APPLE_BUNDLE_ID');
  const PRODUCTS = env('APPLE_PRODUCT_IDS').split(',').map((s) => s.trim()).filter(Boolean);
  const SERVICE = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!BUNDLE || !PRODUCTS.length || !SERVICE) return out(500, { error: 'Sunucu ayarları eksik' });

  const admin = deps.createClient(env('SUPABASE_URL'), SERVICE, { auth: { persistSession: false } });
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: u, error: ue } = await admin.auth.getUser(jwt);
  if (ue || !u?.user) return out(401, { error: 'Oturum açın' });
  const uid = u.user.id;

  let body: { signedTransaction?: string };
  try { body = await req.json(); } catch { return out(400, { error: 'Geçersiz istek' }); }

  let tx: Record<string, unknown>;
  try { tx = await deps.verify(String(body.signedTransaction ?? '')); }
  catch (e) { return out(400, { error: e instanceof AppleVerifyError ? e.message : 'İmza doğrulanamadı' }); }

  const c = checkTransaction(tx, { bundleId: BUNDLE, products: PRODUCTS, allowSandbox: env('ALLOW_SANDBOX') !== 'false', now: deps.now() }, uid);
  if (!c.ok) return out(c.status, { error: c.error });

  const { data: m } = await admin.from('members').select('office_id, role').eq('user_id', uid).maybeSingle();
  if (!m) return out(404, { error: 'Ofis bulunamadı' });
  if (m.role !== 'owner') return out(403, { error: "Premium'a ofis sahibi geçebilir" });

  const { data: o, error: oe } = await admin.from('offices').select('plan, plan_until').eq('id', m.office_id).maybeSingle();
  if (oe || !o) return out(500, { error: 'Ofis okunamadı' });
  const until = nextUntil(o, c.until);
  if (until) {
    const up = await admin.from('offices').update({ plan: 'premium', plan_until: until }).eq('id', m.office_id);
    if (up.error) return out(500, { error: 'Ofis güncellenemedi' });
  }
  return out(200, { ok: true, plan: 'premium', until: until ?? o.plan_until ?? null });
}

if (import.meta.main) Deno.serve((req) => handle(req));
