// Supabase bağlantısı. İkisi de doluysa uygulama ortak veritabanını kullanır;
// boşsa kayıtlar yalnızca bu telefonda tutulur.
// Değerler Supabase panelinde: Project Settings > API (Project URL ve publishable/anon key).
// Bu anahtar uygulamaya gömülmek için tasarlanmıştır; veriyi veritabanındaki erişim kuralları korur.
// .env dosyasındaki EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_KEY bunların yerine geçer.
import { Platform } from 'react-native';

import { BRAND } from './brand';

const FALLBACK_URL = 'https://wbqhewfysavzhswcodmn.supabase.co';
const FALLBACK_KEY = 'sb_publishable_2aUpbZbTvrPpXYBzG2E1SQ_lry_-ovW';

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || FALLBACK_URL;
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY || FALLBACK_KEY;
// Firmaya özel deneme sürümü ortak veritabanına hiç bağlanmaz.
export const CLOUD = !BRAND.demo && !!(SUPABASE_URL && SUPABASE_KEY);

/** Web sürümünün adresi (şifre yenileme bağlantısı buraya döner). */
export const WEB_APP_URL = 'https://fztg2h6ztt-debug.github.io/emlak-crm-mobil/';

/** KVKK aydınlatma metni. Kayıt olurken okunduğu işaretlenir. */
export const KVKK_URL = 'https://fztg2h6ztt-debug.github.io/emlak-crm-mobil/kvkk.html';

/**
 * WhatsApp'tan hoş geldin mesajı. Meta hesabı, numara ve onaylı şablon hazır olunca true yapılır;
 * o zaman kayıt formunda isteğe bağlı cep telefonu alanı çıkar ve ilk girişte mesaj gönderilir.
 * Sunucu tarafı ayrıca supabase/functions/hosgeldin-whatsapp içindeki anahtarlarla açılır.
 */
export const WHATSAPP_WELCOME = false;

/** Kullanım koşulları (telif, şikayet ve yer sağlayıcı bilgisi dahil). Kayıtta kabul edilir. */
export const APP_TERMS_URL = 'https://fztg2h6ztt-debug.github.io/emlak-crm-mobil/kosullar.html';

/**
 * Kayıt sonrası bilgilendirme e-postası (KVKK ve gizlilik bağlantıları; tanıtım içermez). Sunucudaki bilgi-epostasi fonksiyonu
 * Brevo anahtarı (BREVO_API_KEY) girilmeden hiçbir şey göndermez. Yalnızca yeni açılan hesaplara bir kez gider.
 */
export const INFO_EMAIL = true;

/** Mağaza kaydında ve uygulama içinde gösterilen gizlilik politikası. */
export const PRIVACY_URL = 'https://fztg2h6ztt-debug.github.io/emlak-crm-mobil/gizlilik.html';

/**
 * Telefonda Premium mağazanın kendi aboneliğiyle satılır: iPhone'da App Store (Apple 3.1.1), Android'de Google Play Faturalandırma
 * (Play ödeme politikası). Web'de ödeme ayrı ve henüz kapalı. Her yeni ofis 30 gün Premium başlar (sunucuda create_office);
 * süre bitince ofis ağı, logolu sunum ve öteki Premium özellikleri kilitlenir ve abonelik ekranı açılır.
 * true olan mağazada abonelik ürünleri kurulmuş olmalı (supabase/functions/PREMIUM-ABONELIK.md); kurulmamışsa ekran
 * "şu an alınamıyor" der, satış olmaz.
 */
export const STORE_PREMIUM = { ios: false, android: false } as const;
/** App Store Connect ve Play Console'daki abonelik ürünleri (aynı kimlikler). Sunucudaki APPLE_PRODUCT_IDS / GOOGLE_PRODUCT_IDS ile aynı olmalı. */
export const PREMIUM_PRODUCTS = { monthly: 'emlakcrm_premium_aylik', yearly: 'emlakcrm_premium_yillik' } as const;
/** Abonelik koşulları (iPhone): Apple'ın standart kullanım sözleşmesi (EULA). */
export const TERMS_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
/** Uygulamanın web sürümü (GitHub Pages). Telefonda açılınca Ana Ekrana eklenerek uygulama gibi kullanılır. */
export const APP_WEB_URL = 'https://fztg2h6ztt-debug.github.io/emlak-crm-mobil/';
/** App Store bağlantısı (Emlak CRM: Portföy Takip, 14 Aralık 2026'da yayına girdi). */
export const APP_STORE_URL = 'https://apps.apple.com/tr/app/id6846528890';
/** Android paket adı (app.json android.package). */
export const ANDROID_PACKAGE = 'com.emlakcrm.mobil';
/** Google Play bağlantısı. Uygulama Play'de herkese açılınca doldurulur; boşken Android'de paylaşma kodu web sürümünü açar. */
export const PLAY_STORE_URL = '';
/** Google Play'de aboneliği yönetme sayfası. */
export const playManageUrl = (sku?: string) =>
  `https://play.google.com/store/account/subscriptions?package=${ANDROID_PACKAGE}${sku ? `&sku=${encodeURIComponent(sku)}` : ''}`;

/**
 * Paylaşma kare kodunun açacağı adres: markalı sürümlerde (ör. Mostar) kendi web adresi,
 * Emlak CRM'de mağaza bağlantısı (Android'de Google Play, başka yerde App Store), o da yoksa web sürümü.
 */
export const defaultStoreUrl = (os: string) => (os === 'android' ? PLAY_STORE_URL : APP_STORE_URL);
export function installUrl(storeUrl: string = defaultStoreUrl(Platform.OS)): string {
  if (BRAND.id) return `${APP_WEB_URL}${BRAND.id}/`;
  if (storeUrl.trim()) return storeUrl.trim();
  return APP_WEB_URL;
}

/**
 * Ofis ağındaki şikayetlerin gideceği e-posta (Apple 1.2: şikayetlere 24 saat içinde dönülmeli).
 * Boşken telefonda ofis ağı gizli kalır; adres yazılınca iPhone ve Android'de de açılır (Google Play kullanıcı içeriği politikası da şikayet ve engelleme ister).
 */
export const REPORT_EMAIL = 'gunaydinsalih@gmail.com';

/**
 * Herkese ücretsiz dönem (Salih, 2026-12-17: "Herşey açık olsun", "6 ay"). Bu tarihe kadar her ofis Premium sayılır: ofis ağı,
 * logolu sunum, raporlar, ekip, sınırsız kayıt açık; fiyat ve "Premium'a geç" hiçbir yerde görünmez. Süre uzarsa yalnızca bu tarih
 * ve veritabanındaki office_is_premium() içindeki aynı tarih değişir (supabase/migrations/20261217_herkese_ucretsiz_donem.sql).
 * Bitişten önce mağaza aboneliği (STORE_PREMIUM) ürünleri hazır bir sürümle açılmalı.
 */
export const FREE_UNTIL = '2027-06-17T23:59:59+03:00';
