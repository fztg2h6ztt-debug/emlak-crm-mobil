// İlk girişte WhatsApp'tan hoş geldin mesajı. config.WHATSAPP_WELCOME kapalıyken hiçbir şey yapmaz.
// Mesajı sunucudaki hosgeldin-whatsapp fonksiyonu gönderir; aynı kişiye bir kez gider
// (sunucu, gönderdiği zamanı hesabın app_metadata'sına yazar).
import { useEffect } from 'react';

import { WHATSAPP_WELCOME } from '../config';
import { supabase } from './supabase';

let tried = false;

export function useWelcomeMessage(ready: boolean) {
  useEffect(() => {
    if (!WHATSAPP_WELCOME || !ready || tried || !supabase) return;
    tried = true;
    (async () => {
      const { data } = await supabase.auth.getUser();
      const u = data.user;
      if (!u?.user_metadata?.telefon || u.app_metadata?.hosgeldin_whatsapp) return;
      await supabase.functions.invoke('hosgeldin-whatsapp', { body: {} });
    })().catch(() => {
      // Mesaj gitmezse uygulama etkilenmez; bir sonraki açılışta yeniden denenir.
      tried = false;
    });
  }, [ready]);
}
