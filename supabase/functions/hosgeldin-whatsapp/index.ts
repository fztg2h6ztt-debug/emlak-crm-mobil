// Yeni üyeye WhatsApp'tan hoş geldin mesajı (Meta WhatsApp Cloud API, onaylı şablon).
// Uygulama ilk girişte çağırır: POST {} + kullanıcının oturum anahtarı (Authorization).
// Kişi başı bir kez gider: gönderim zamanı hesabın app_metadata.hosgeldin_whatsapp alanına yazılır.
//
// KAPALI: aşağıdaki anahtarlar girilmeden hiçbir şey göndermez ({ skipped: 'kapalı' } döner).
// Ortam değişkenleri (Supabase > Edge Functions > Secrets):
//   WHATSAPP_TOKEN          Meta'daki sistem kullanıcısının kalıcı erişim anahtarı
//   WHATSAPP_PHONE_ID       WhatsApp işletme numarasının kimliği (Phone number ID)
//   WHATSAPP_TEMPLATE       Onaylı şablonun adı (ör. hosgeldin)
//   WHATSAPP_TEMPLATE_LANG  Şablon dili, varsayılan tr
//   WHATSAPP_API_VERSION    Graph API sürümü, varsayılan v23.0
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const out = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const env = (k: string) => Deno.env.get(k) ?? '';

/** src/lib/account.ts normalizeTrPhone ile aynı: 905XXXXXXXXX ya da boş. */
export function normalizeTrPhone(raw: string): string {
  let d = String(raw ?? '').replace(/\D/g, '');
  if (d.startsWith('0090')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = '9' + d;
  if (d.length === 10 && d.startsWith('5')) d = '90' + d;
  return /^905\d{9}$/.test(d) ? d : '';
}

export async function handle(req: Request, deps = { createClient, fetch }) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out(405, { error: 'Yalnızca POST' });

  const token = env('WHATSAPP_TOKEN');
  const phoneId = env('WHATSAPP_PHONE_ID');
  const template = env('WHATSAPP_TEMPLATE');
  if (!token || !phoneId || !template) return out(200, { skipped: 'kapalı' });

  const url = env('SUPABASE_URL');
  const service = env('SUPABASE_SERVICE_ROLE_KEY');
  const admin = deps.createClient(url, service, { auth: { persistSession: false } });
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: u, error: ue } = await admin.auth.getUser(jwt);
  if (ue || !u?.user) return out(401, { error: 'Oturum açın' });
  const user = u.user;

  if (user.app_metadata?.hosgeldin_whatsapp) return out(200, { skipped: 'daha önce gönderildi' });
  const to = normalizeTrPhone(user.user_metadata?.telefon ?? '');
  if (!to) return out(200, { skipped: 'telefon yok' });
  const name = String(user.user_metadata?.name ?? '').trim().split(/\s+/)[0] || 'merhaba';

  // Önce işaretle: iki sekme aynı anda açılsa da mesaj bir kez gitsin.
  const stamp = new Date().toISOString();
  await admin.auth.admin.updateUserById(user.id, { app_metadata: { ...user.app_metadata, hosgeldin_whatsapp: stamp } });

  const res = await deps.fetch(`https://graph.facebook.com/${env('WHATSAPP_API_VERSION') || 'v23.0'}/${phoneId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'template',
      template: {
        name: template,
        language: { code: env('WHATSAPP_TEMPLATE_LANG') || 'tr' },
        components: [{ type: 'body', parameters: [{ type: 'text', text: name }] }],
      },
    }),
  });
  if (!res.ok) {
    // Gönderilemediyse işaret geri alınır; bir sonraki girişte yeniden denenir.
    await admin.auth.admin.updateUserById(user.id, { app_metadata: { ...user.app_metadata, hosgeldin_whatsapp: null } });
    return out(502, { error: 'WhatsApp mesajı gönderilemedi', detail: (await res.text()).slice(0, 300) });
  }
  return out(200, { sent: true });
}

if (import.meta.main) Deno.serve((req) => handle(req));
