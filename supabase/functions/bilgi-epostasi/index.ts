// Kayıt sonrası bilgilendirme e-postası (Brevo işlem e-postası API'si). Tanıtım ya da kampanya içermez:
// hesabın açıldığını, KVKK aydınlatma metni, gizlilik politikası ve kullanım koşullarının bağlantılarını,
// verilerin nerede ve nasıl korunduğunu ve başvuru yolunu anlatır. Uygulama ilk girişte çağırır: POST {} + oturum anahtarı.
//
// KAPALI: BREVO_API_KEY girilmeden hiçbir şey göndermez ({ skipped: 'kapalı' }).
// Ortam değişkenleri (Supabase > Edge Functions > Secrets):
//   BREVO_API_KEY        Brevo > SMTP & API > API Keys'te oluşturulan anahtar (sohbete yazılmaz)
//   EPOSTA_GONDEREN      Brevo'da doğrulanmış gönderen adresi, varsayılan sggunaydinn@gmail.com
//   EPOSTA_GONDEREN_AD   Gönderen adı, varsayılan "Emlak CRM"
//   EPOSTA_BASLANGIC     Bu tarihten önce açılmış hesaplara gönderilmez (ISO), varsayılan 2026-12-19T00:00:00Z
// Kişi başı bir kez: gönderim zamanı app_metadata.bilgi_epostasi'na yazılır. Hesap 7 günden eskiyse gönderilmez.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

// Kökteki legal.json'un kopyası (fonksiyon paketine girsin diye); __tests__/legal.test.ts ikisinin aynı olduğunu denetler.
import legal from '../_shared/legal.json' with { type: 'json' };

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const out = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const env = (k: string) => Deno.env.get(k) ?? '';

const SITE = 'https://fztg2h6ztt-debug.github.io/emlak-crm-mobil';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export type Legal = { ad: string; adres: string; eposta: string; telefon?: string; unvan?: string };

/** E-postanın konusu, düz metni ve HTML'i. Test edilebilsin diye ayrı. */
export function infoEmail(name: string, l: Legal = legal as Legal) {
  const hi = name ? `Merhaba ${name},` : 'Merhaba,';
  // E-postada veri sorumlusunun yalnızca adı soyadı ve e-postası yazar (Salih, 19.12.2026: "sadece ad soyad ve e posta kalsın");
  // posta adresi KVKK aydınlatma metninde ve gizlilik politikasında yer alır.
  const who = [l.ad, l.eposta].filter(Boolean).join(' · ');
  const subject = 'Emlak CRM hesabınız açıldı: kişisel verileriniz hakkında bilgilendirme';
  const lines = [
    hi,
    '',
    'Emlak CRM hesabınız açıldı. Bu e-posta, kayıt olurken okuduğunuzu işaretlediğiniz yasal metinlerin bir kopyasını size iletmek için gönderildi; tanıtım ya da kampanya içermez.',
    '',
    `KVKK Aydınlatma Metni: ${SITE}/kvkk.html`,
    `Gizlilik Politikası: ${SITE}/gizlilik.html`,
    `Kullanım Koşulları: ${SITE}/kosullar.html`,
    '',
    'Verileriniz nasıl korunuyor:',
    '- Kayıtlarınızı yalnızca kendi ofisinizin üyeleri görebilir; bu kural sunucuda, veritabanının erişim kurallarıyla uygulanır.',
    '- Veriler Avrupa Birliği\'ndeki (Frankfurt, Almanya) sunucularda saklanır ve aktarım sırasında şifrelenir; şifreniz yalnızca şifrelenmiş olarak tutulur.',
    '- Verilerinizi satmıyor, kiralamıyor ve reklam amacıyla kimseyle paylaşmıyoruz.',
    '- Hesabınızı istediğiniz an uygulamadan silebilirsiniz: Ayarlar → Ofis ve ekip → Hesabımı sil.',
    '',
    'KVKK m. 11\'deki haklarınızla ilgili başvurularınızı aşağıdaki e-posta adresine yazabilirsiniz; veri sorumlusunun posta adresi KVKK Aydınlatma Metni\'nde yer alır.',
    '',
    `Veri sorumlusu: ${who}`,
    '',
    'Bu e-postayı hesabınız açıldığı için bir kez aldınız; size düzenli e-posta gönderilmez.',
  ];
  const text = lines.join('\n');
  const html = `<div style="font:16px/1.6 -apple-system,'Segoe UI',Roboto,sans-serif;color:#1A1714;max-width:600px">${lines
    .map((x) => (x === '' ? '<br>' : `<p style="margin:0 0 6px">${esc(x).replace(/(https:\/\/\S+)/g, '<a href="$1">$1</a>')}</p>`))
    .join('')}</div>`;
  return { subject, text, html };
}

export async function handle(req: Request, deps = { createClient, fetch, now: () => Date.now() }) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out(405, { error: 'Yalnızca POST' });

  const key = env('BREVO_API_KEY');
  if (!key) return out(200, { skipped: 'kapalı' });

  const admin = deps.createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: u, error: ue } = await admin.auth.getUser(jwt);
  if (ue || !u?.user) return out(401, { error: 'Oturum açın' });
  const user = u.user;

  if (user.app_metadata?.bilgi_epostasi) return out(200, { skipped: 'daha önce gönderildi' });
  if (!user.email) return out(200, { skipped: 'e-posta yok' });
  const created = Date.parse(user.created_at ?? '');
  const since = Date.parse(env('EPOSTA_BASLANGIC') || '2026-12-19T00:00:00Z');
  if (!Number.isFinite(created) || created < since || deps.now() - created > 7 * 24 * 3600 * 1000) return out(200, { skipped: 'eski hesap' });

  // Önce işaretle: iki cihaz aynı anda açılsa da bir kez gitsin.
  await admin.auth.admin.updateUserById(user.id, { app_metadata: { ...user.app_metadata, bilgi_epostasi: new Date(deps.now()).toISOString() } });

  const name = String(user.user_metadata?.name ?? '').trim();
  const mail = infoEmail(name);
  const res = await deps.fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { email: env('EPOSTA_GONDEREN') || (legal as Legal).eposta, name: env('EPOSTA_GONDEREN_AD') || 'Emlak CRM' },
      to: [{ email: user.email, ...(name ? { name } : {}) }],
      subject: mail.subject,
      textContent: mail.text,
      htmlContent: mail.html,
      tags: ['bilgilendirme'],
    }),
  });
  if (!res.ok) {
    await admin.auth.admin.updateUserById(user.id, { app_metadata: { ...user.app_metadata, bilgi_epostasi: null } });
    return out(502, { error: 'E-posta gönderilemedi', detail: (await res.text()).slice(0, 300) });
  }
  return out(200, { sent: true });
}

if (import.meta.main) Deno.serve((req) => handle(req));
