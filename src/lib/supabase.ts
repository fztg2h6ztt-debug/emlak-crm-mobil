import 'react-native-url-polyfill/auto';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { CLOUD, SUPABASE_KEY, SUPABASE_URL, WEB_APP_URL } from '../config';
import { readAuthLink } from './account';
import { authStorage } from './authStorage';
import { tx } from './i18n';

/**
 * Şifre yenileme e-postasındaki bağlantı web sürümünü açar. Adres, istemci kurulup
 * onu temizlemeden önce okunur: yenileme bağlantısıysa yeni şifre ekranı gösterilir.
 */
export const authLink =
  Platform.OS === 'web' && typeof window !== 'undefined'
    ? readAuthLink(window.location.hash, window.location.search)
    : { recovery: false, error: '' };

export const supabase: SupabaseClient | null = CLOUD
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        storage: authStorage,
        autoRefreshToken: true,
        persistSession: true,
        // Web'de e-postadaki bağlantıyla gelen oturum adresten okunur (şifre yenileme, e-posta onayı).
        detectSessionInUrl: Platform.OS === 'web',
        // Bağlantı başka cihazda açılsa da çalışsın (telefondan istenen bağlantı bilgisayarda açılabilir).
        flowType: 'implicit',
      },
    })
  : null;

/** Şifre yenileme bağlantısının açacağı adres: web sürümü. Telefondan istenirse de bağlantı web'de açılır. */
export function resetRedirectUrl() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin + window.location.pathname;
  return WEB_APP_URL;
}

/** Hata bilgisi adreste kaldıysa temizler, sayfa yenilenince yeniden gösterilmesin. */
export function clearAuthLinkFromUrl() {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.history?.replaceState) return;
  if (window.location.hash || /error/.test(window.location.search)) window.history.replaceState(null, '', window.location.pathname);
}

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
    [/same.*password|different from the old/i, 'Yeni şifre eskisiyle aynı olamaz.'],
    [/auth session missing|session.*expired|invalid.*jwt/i, 'Bağlantının süresi dolmuş. Yeni bir şifre yenileme bağlantısı isteyin.'],
    [/rate limit|too many|security purposes/i, 'Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin.'],
    [/network|fetch|failed to fetch|timeout/i, 'İnternet bağlantısı kurulamadı.'],
    [/Davet kodu bulunamadı/, 'Davet kodu bulunamadı. Kodu ofis sahibinden kontrol edin.'],
    [/Zaten bir ofise üyesiniz/, 'Bu hesap zaten bir ofise üye.'],
  ];
  for (const [re, tr] of map) if (re.test(m)) return tx(tr);
  return m ? tx(m) : tx('Bilinmeyen bir hata oluştu.');
}

/** Ağ hatası mı (tekrar denenir), yoksa sunucu kaydı reddetti mi. */
export const isNetworkError = (e: unknown) => {
  const m = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : '';
  const code = typeof e === 'object' && e && 'code' in e ? (e as { code?: unknown }).code : undefined;
  return !code && /network|fetch|timeout|abort/i.test(m);
};
