// Kayıt sonrası bilgilendirme e-postası (KVKK aydınlatma metni ve gizlilik politikası bağlantıları; tanıtım içermez).
// E-postayı sunucudaki bilgi-epostasi fonksiyonu Brevo ile gönderir; anahtar girilmeden hiçbir şey göndermez.
// Aynı kişiye bir kez gider (sunucu gönderim zamanını app_metadata.bilgi_epostasi'na yazar) ve yalnızca yeni hesaplara
// (son 7 gün içinde açılmış ve sunucudaki başlangıç tarihinden sonra) gider; eski hesaplara toplu gönderim yapılmaz.
import { useEffect } from 'react';

import { INFO_EMAIL } from '../config';
import { supabase } from './supabase';

/** Uygulamanın denemeye değer bulduğu hesap: işaretsiz ve son 7 gün içinde açılmış. Asıl karar sunucuda. */
export function shouldTryInfoEmail(u: { created_at?: string; app_metadata?: Record<string, unknown> } | null | undefined, now = Date.now()): boolean {
  if (!u || u.app_metadata?.bilgi_epostasi) return false;
  const created = Date.parse(u.created_at ?? '');
  return Number.isFinite(created) && now - created < 7 * 24 * 3600 * 1000;
}

let tried = false;

export function useInfoEmail(ready: boolean) {
  useEffect(() => {
    if (!INFO_EMAIL || !ready || tried || !supabase) return;
    tried = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!shouldTryInfoEmail(data.session?.user)) return;
      await supabase.functions.invoke('bilgi-epostasi', { body: {} });
    })().catch(() => {
      // Gönderilemezse uygulama etkilenmez; bir sonraki açılışta yeniden denenir.
      tried = false;
    });
  }, [ready]);
}
