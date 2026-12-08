import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { CLOUD, SUPABASE_KEY, SUPABASE_URL } from '../config';

export const supabase: SupabaseClient | null = CLOUD
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

// Uygulama ön plandayken oturum yenilenir; arka planda durur.
if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (s) => {
    if (s === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/** Supabase'in İngilizce hata mesajlarını kullanıcıya gösterilecek Türkçe metne çevirir. */
export function trError(e: unknown): string {
  const m = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  const map: [RegExp, string][] = [
    [/schema cache|does not exist|PGRST204|PGRST205|PGRST202|42P01/i, 'Veritabanı kurulumu eksik ya da eski. Supabase SQL Editor\'de supabase/schema.sql dosyasını yeniden çalıştırın.'],
    [/invalid login credentials/i, 'E-posta veya şifre hatalı.'],
    [/already registered|already been registered/i, 'Bu e-posta zaten kayıtlı. Giriş yapın.'],
    [/password should be at least|weak password/i, 'Şifre en az 6 karakter olmalı.'],
    [/email not confirmed/i, 'E-posta adresiniz henüz onaylanmamış. Gelen kutunuzdaki onay bağlantısına tıklayın.'],
    [/unable to validate email|invalid email|email address .* is invalid/i, 'Geçerli bir e-posta adresi yazın.'],
    [/rate limit|too many/i, 'Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin.'],
    [/network|fetch|failed to fetch|timeout/i, 'İnternet bağlantısı kurulamadı.'],
    [/Davet kodu bulunamadı/, 'Davet kodu bulunamadı. Kodu ofis sahibinden kontrol edin.'],
    [/Zaten bir ofise üyesiniz/, 'Bu hesap zaten bir ofise üye.'],
  ];
  for (const [re, tr] of map) if (re.test(m)) return tr;
  return m || 'Bilinmeyen bir hata oluştu.';
}

/** Ağ hatası mı (tekrar denenir), yoksa sunucu kaydı reddetti mi. */
export const isNetworkError = (e: unknown) => {
  const m = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : '';
  const code = typeof e === 'object' && e && 'code' in e ? (e as { code?: unknown }).code : undefined;
  return !code && /network|fetch|timeout|abort/i.test(m);
};
