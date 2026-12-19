// Yönetici giriş kodu (iki adımlı doğrulama, doğrulama uygulamasıyla TOTP). Erişimi sunucu korur: giriş kodu kurulmuş
// yönetici hesabına admin_overview ve admin_takedown_listing yalnızca kodla doğrulanmış oturumda (aal2) yanıt verir
// (bkz. supabase/migrations/20261219d_guvenlik_yonetici_kodu.sql). Buradaki kod yalnızca kurulum ve kod girişi içindir.
import { supabase } from './supabase';

/** kurulmadi: hesapta giriş kodu yok. kod-gerekli: kod kurulu, bu oturumda henüz girilmedi. tamam: kod girildi. */
export type MfaState = 'kurulmadi' | 'kod-gerekli' | 'tamam';
export type FactorLite = { id: string; status: string; factor_type: string };
export type Enrollment = { factorId: string; uri: string; secret: string };

/** Oturumun doğrulama düzeyi ve hesabın faktörlerinden ekranın durumunu çıkarır. */
export function mfaState(currentLevel: string | null | undefined, factors: FactorLite[]): MfaState {
  const verified = factors.some((f) => f.factor_type === 'totp' && f.status === 'verified');
  if (!verified) return 'kurulmadi';
  return currentLevel === 'aal2' ? 'tamam' : 'kod-gerekli';
}

/** Yazılan kodu temizler: boşluk ve tireyi atar, en çok 6 rakam bırakır. */
export const cleanCode = (s: string) => s.replace(/\D/g, '').slice(0, 6);

/** Anahtarı elle yazmayı kolaylaştırmak için dörderli gruplar. */
export const groupSecret = (s: string) => s.replace(/\s/g, '').replace(/(.{4})(?=.)/g, '$1 ');

/** Sunucunun İngilizce hata iletisini Türkçeye çevirir. */
export function mfaError(message: string): string {
  if (/invalid|expired|incorrect/i.test(message)) return 'Kod yanlış ya da süresi geçti. Uygulamadaki güncel kodu yazın.';
  if (/aal2|assurance/i.test(message)) return 'Bu işlem için önce giriş kodunu girin.';
  if (/disabled|not enabled/i.test(message)) return 'Giriş kodu sunucuda kapalı (Supabase > Authentication > Multi-Factor).';
  if (/rate|too many/i.test(message)) return 'Çok sayıda deneme yapıldı. Biraz bekleyip yeniden deneyin.';
  return message;
}

function client() {
  if (!supabase) throw new Error('Sunucu bağlantısı yok.');
  return supabase;
}

/** Hesabın ve bu oturumun giriş kodu durumu. */
export async function readMfa(): Promise<{ state: MfaState; factorId: string | null }> {
  const sb = client();
  const [aal, list] = await Promise.all([sb.auth.mfa.getAuthenticatorAssuranceLevel(), sb.auth.mfa.listFactors()]);
  if (aal.error) throw new Error(mfaError(aal.error.message));
  if (list.error) throw new Error(mfaError(list.error.message));
  const all = (list.data?.all ?? []) as FactorLite[];
  const v = all.find((f) => f.factor_type === 'totp' && f.status === 'verified');
  return { state: mfaState(aal.data?.currentLevel, all), factorId: v?.id ?? null };
}

/** Kurulumu başlatır: yarım kalmış eski kurulumları siler, yeni anahtar ve kare kod adresi verir. */
export async function startEnroll(): Promise<Enrollment> {
  const sb = client();
  const list = await sb.auth.mfa.listFactors();
  for (const f of (list.data?.all ?? []) as FactorLite[]) if (f.status !== 'verified') await sb.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', issuer: 'Emlak CRM', friendlyName: `Yönetici ${new Date().toISOString().slice(0, 16)}` });
  if (error || !data) throw new Error(mfaError(error?.message ?? 'Kurulum başlatılamadı.'));
  return { factorId: data.id, uri: data.totp.uri, secret: data.totp.secret };
}

/** Uygulamadaki 6 haneli kodu doğrular; doğruysa oturum kodla doğrulanmış olur. */
export async function verifyCode(factorId: string, code: string): Promise<void> {
  const c = cleanCode(code);
  if (c.length !== 6) throw new Error('Kod 6 rakamdır.');
  const { error } = await client().auth.mfa.challengeAndVerify({ factorId, code: c });
  if (error) throw new Error(mfaError(error.message));
}

/** Giriş kodunu kaldırır (yalnızca kodla doğrulanmış oturumda olur). */
export async function removeFactor(factorId: string): Promise<void> {
  const sb = client();
  const { error } = await sb.auth.mfa.unenroll({ factorId });
  if (error) throw new Error(mfaError(error.message));
  await sb.auth.refreshSession();
}
