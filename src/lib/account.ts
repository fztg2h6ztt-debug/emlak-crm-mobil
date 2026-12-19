// Giriş, kayıt ve hoş geldin mesajı için saf yardımcılar (test edilebilir, platforma bağlı değil).

/**
 * Yasal metinlerin (public/kvkk.html, gizlilik.html, kosullar.html) sürümü. Metin değişirse bu tarih de değişir;
 * kayıtta hangi sürümün okunduğu saklanır ve eski sürümü onaylamış hesaplara uygulama yeni sürümü bir kez gösterir (ConsentGate).
 */
export const LEGAL_VERSION = '2026-12-19';

/** Yeni hesapta en kısa şifre. Giriş, eski 6 karakterlik şifreleri kabul etmeye devam eder. */
export const MIN_PASSWORD = 8;

/**
 * Kayıt olurken (ya da ConsentGate'te) işaretlenen onayların hesap bilgisine yazılacak hali (şema değişikliği gerektirmez).
 * kvkk_okundu: aydınlatma metni okundu; gizlilik_kabul: gizlilik politikası okundu (eski adıyla); kosullar_kabul: kullanım koşulları kabul edildi.
 */
export function consentMeta(now: Date, opts: { phone?: string } = {}) {
  const at = now.toISOString();
  const meta: Record<string, string> = { kvkk_okundu: at, gizlilik_kabul: at, kosullar_kabul: at, yasal_surum: LEGAL_VERSION };
  const phone = opts.phone ? normalizeTrPhone(opts.phone) : '';
  if (phone) meta.telefon = phone;
  return meta;
}

/**
 * Türkiye cep telefonunu WhatsApp'ın istediği biçime çevirir: 905XXXXXXXXX.
 * "0555 123 45 67", "+90 555 123 45 67", "5551234567" kabul edilir; geçersizse boş döner.
 */
export function normalizeTrPhone(raw: string): string {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('0090')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = '9' + d;
  if (d.length === 10 && d.startsWith('5')) d = '90' + d;
  return /^905\d{9}$/.test(d) ? d : '';
}

/** Kayıt formunun gönderilmeden önceki kontrolü. Hata metni döner, sorun yoksa boş. */
export function signUpProblem(f: { name: string; kvkk: boolean; privacy: boolean; terms?: boolean; phone?: string; password?: string }): string {
  if (!f.name.trim()) return 'Adınızı yazın; ofisteki diğer danışmanlar sizi bu adla görür.';
  if (f.password != null && f.password.length < MIN_PASSWORD) return `Şifre en az ${MIN_PASSWORD} karakter olmalı.`;
  if (f.phone && f.phone.trim() && !normalizeTrPhone(f.phone)) return 'Cep telefonunu 05XX XXX XX XX biçiminde yazın ya da boş bırakın.';
  if (!f.kvkk) return 'Devam etmek için KVKK Aydınlatma Metni\'ni okuduğunuzu işaretleyin.';
  if (!f.privacy) return 'Devam etmek için Gizlilik Politikası\'nı okuduğunuzu işaretleyin.';
  if (f.terms === false) return 'Devam etmek için Kullanım Koşulları\'nı kabul ettiğinizi işaretleyin.';
  return '';
}

/** Hesap, yasal metinlerin güncel sürümünü onaylamamışsa (hiç onay yoksa ya da eski sürümse) true. */
export function needsConsent(meta: Record<string, unknown> | null | undefined): boolean {
  return !meta || meta.yasal_surum !== LEGAL_VERSION || !meta.kvkk_okundu;
}

/** Şifre yenileme formunun kontrolü. */
export function newPasswordProblem(a: string, b: string): string {
  if (a.length < MIN_PASSWORD) return `Şifre en az ${MIN_PASSWORD} karakter olmalı.`;
  if (a !== b) return 'İki şifre birbirinin aynı değil.';
  return '';
}

/**
 * E-postadaki şifre yenileme bağlantısıyla açılan adresi okur.
 * Supabase bağlantısı adresin # kısmına type=recovery ya da hata bilgisi koyar.
 */
export function readAuthLink(hash: string, search = ''): { recovery: boolean; error: string } {
  const p = new URLSearchParams((hash || '').replace(/^#/, ''));
  const q = new URLSearchParams((search || '').replace(/^\?/, ''));
  const code = p.get('error_code') || q.get('error_code') || '';
  const err = p.get('error') || q.get('error') || '';
  const recovery = p.get('type') === 'recovery' && !!p.get('access_token');
  if (!err && !code) return { recovery, error: '' };
  const error = /expired/i.test(code)
    ? 'Şifre yenileme bağlantısının süresi dolmuş ya da daha önce kullanılmış. Yeni bir bağlantı isteyin.'
    : 'Bağlantı açılamadı. Yeni bir şifre yenileme bağlantısı isteyin.';
  return { recovery: false, error };
}

/** Hoş geldin mesajındaki metin (WhatsApp şablonu Meta'ya bu metinle gönderilir, {{1}} = ad). */
export const WELCOME_TEMPLATE_TEXT =
  'Merhaba {{1}}, Emlak CRM hesabınız açıldı, aramıza hoş geldiniz.\n\n' +
  'Kaydınız için teşekkür ederiz. Uygulamayı kullanırken aklınıza takılan bir soru ya da "şu da olsa iyi olur" dediğiniz bir fikir olursa bu numaradan bize her zaman yazabilirsiniz.\n\n' +
  'Bol kazançlı ve keyifli kullanımlar dileriz.';
