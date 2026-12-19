// Yeni sürüm bilgilendirme e-postası (Brevo işlem e-postası API'si): "1.0.2 yayında, App Store'dan güncelleyin".
// Salih 19.12.2026: "yapılan güncellemenin maili otomatik olarak gitsin". Apple onaylayıp Salih Yayınla'ya bastıktan
// sonra bir kez çalıştırılır; her hesaba bir kez gider (app_metadata.guncelleme_<surum> işareti).
//
// KAPALI: GUNCELLEME_KODU tanımlı değilse ya da istekteki kod tutmuyorsa hiçbir şey göndermez.
// Açmak: Supabase > Edge Functions > Secrets'a GUNCELLEME_KODU (uzun, rastgele) yazılır; sonra
//   POST { "kod": "<GUNCELLEME_KODU>", "deneme": true }   -> yalnız EPOSTA_GONDEREN adresine (Salih) deneme
//   POST { "kod": "<GUNCELLEME_KODU>" }                   -> tüm kayıtlı, e-postası doğrulanmış hesaplara
// Gönderdikten sonra GUNCELLEME_KODU silinir; fonksiyon yeniden kapanır.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const SURUM = '1.0.2';
const APP_STORE_URL = 'https://apps.apple.com/tr/app/id6846528890';
const SITE = 'https://fztg2h6ztt-debug.github.io/emlak-crm-mobil';
const env = (k: string) => Deno.env.get(k) ?? '';
const out = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

type Legal = { ad: string; eposta: string };
// E-postada veri sorumlusunun yalnız adı ve e-postası yazar (Salih 19.12.2026); _shared/legal.json ile aynı.
const legal: Legal = { ad: 'Salih Günaydın', eposta: 'sggunaydinn@gmail.com' };

/** E-postanın konusu, düz metni ve HTML'i. */
export function updateEmail(name: string, l: Legal = legal as Legal) {
  const hi = name ? `Merhaba ${name},` : 'Merhaba,';
  const subject = `Emlak CRM ${SURUM} yayında: App Store'dan güncelleyin`;
  const lines = [
    hi,
    '',
    `Emlak CRM'in yeni sürümü ${SURUM} App Store'da. Telefonunuzda otomatik güncelleme kapalıysa App Store'da Emlak CRM'i açıp Güncelle'ye dokunun:`,
    APP_STORE_URL,
    '',
    'Bu sürümde öne çıkanlar:',
    '- Ofis ağı: onay verince aktif ilanlarınız ağda paylaşılır; Portföy\'deki "Bana paylaşılan" sekmesinde diğer ofislerin ilanları tek dokunuşla.',
    '- İlan formu: Devren Satılık ve Devren Kiralık, kat sayısı, açık/kapalı mutfak, balkonlu/balkonsuz, oda sayısını elle yazma.',
    '- Takvim: istediğiniz tarihe randevu ve görev ekleme, randevu silme.',
    '- Harita sürüklerken sayfa kaymıyor; yazarken klavye yazdığınız alanı kapatmıyor.',
    '- Ofisinizin kendi sözleşme şablonları; logolu sunum ve mal sahibi raporu telefonda PDF.',
    '',
    'Tüm Premium özellikler 17 Haziran 2027\'ye kadar herkese ücretsiz.',
    '',
    `Emlak CRM'i web'den kullanıyorsanız yenilikler zaten açık: ${SITE}`,
    '',
    'Bu e-posta, kullandığınız uygulamanın yeni sürümü hakkında bir kez gönderilen bilgilendirmedir.',
    '',
    `Veri sorumlusu: ${[l.ad, l.eposta].filter(Boolean).join(' · ')}`,
  ];
  const text = lines.join('\n');
  const html = `<div style="font:16px/1.6 -apple-system,'Segoe UI',Roboto,sans-serif;color:#1A1714;max-width:600px">${lines
    .map((x) => (x === '' ? '<br>' : `<p style="margin:0 0 6px">${esc(x).replace(/(https:\/\/\S+)/g, '<a href="$1">$1</a>')}</p>`))
    .join('')}</div>`;
  return { subject, text, html };
}

export async function handle(req: Request, deps = { createClient, fetch }) {
  if (req.method !== 'POST') return out(405, { error: 'Yalnızca POST' });
  const kod = env('GUNCELLEME_KODU');
  const key = env('BREVO_API_KEY');
  let body: { kod?: string; deneme?: boolean } = {};
  try { body = await req.json(); } catch { /* boş */ }
  if (!kod || kod.length < 20 || body.kod !== kod) return out(200, { skipped: 'kapalı' });
  if (!key) return out(200, { skipped: 'Brevo anahtarı yok' });

  const sender = env('EPOSTA_GONDEREN') || legal.eposta;
  const admin = deps.createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  const mark = `guncelleme_${SURUM.replace(/\./g, '_')}`;

  const users: { id: string; email: string; name: string; meta: Record<string, unknown> }[] = [];
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) return out(502, { error: 'Kullanıcılar okunamadı' });
    for (const u of data.users) {
      if (!u.email || !u.email_confirmed_at) continue;
      if (body.deneme && u.email.toLowerCase() !== sender.toLowerCase()) continue;
      if (!body.deneme && u.app_metadata?.[mark]) continue;
      users.push({ id: u.id, email: u.email, name: String(u.user_metadata?.name ?? '').trim(), meta: u.app_metadata ?? {} });
    }
    if (data.users.length < 200) break;
  }

  let sent = 0;
  const failed: string[] = [];
  for (const u of users) {
    const mail = updateEmail(u.name);
    const res = await deps.fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: sender, name: env('EPOSTA_GONDEREN_AD') || 'Emlak CRM' },
        to: [{ email: u.email, ...(u.name ? { name: u.name } : {}) }],
        subject: mail.subject,
        textContent: mail.text,
        htmlContent: mail.html,
        tags: ['surum-guncelleme'],
      }),
    });
    if (res.ok) {
      sent++;
      if (!body.deneme) await admin.auth.admin.updateUserById(u.id, { app_metadata: { ...u.meta, [mark]: new Date().toISOString() } });
    } else failed.push(u.id);
  }
  return out(200, { deneme: !!body.deneme, alici: users.length, gonderilen: sent, hatali: failed.length });
}

if (import.meta.main) Deno.serve((req) => handle(req));
