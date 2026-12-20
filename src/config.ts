// Supabase bağlantısı. İkisi de doluysa uygulama ortak veritabanını kullanır;
// boşsa kayıtlar yalnızca bu telefonda tutulur.
// Değerler Supabase panelinde: Project Settings > API (Project URL ve publishable/anon key).
// Bu anahtar uygulamaya gömülmek için tasarlanmıştır; veriyi veritabanındaki erişim kuralları korur.
// .env dosyasındaki EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_KEY bunların yerine geçer.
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

/** iPhone'da Premium, Apple uygulama içi aboneliğiyle satılır (Apple 3.1.1). Web'de ödeme ayrı ve henüz kapalı.
 *  1.0.1'de kapalı: Paid Apps sözleşmesi ve abonelik ürünleri kurulunca (1.0.2) true yapılır. Bu arada her yeni ofis 30 gün Premium başlar. */
export const IOS_PREMIUM = false;
/** App Store Connect'teki abonelik ürünleri (grup: Emlak CRM Premium; App Store Connect'teki grup adı). Sunucudaki APPLE_PRODUCT_IDS ile aynı olmalı. */
export const PREMIUM_PRODUCTS = { monthly: 'emlakcrm_premium_aylik', yearly: 'emlakcrm_premium_yillik' } as const;
/** Abonelik koşulları: Apple'ın standart kullanım sözleşmesi (EULA). */
export const TERMS_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
/** Uygulamanın web sürümü (GitHub Pages). Telefonda açılınca Ana Ekrana eklenerek uygulama gibi kullanılır. */
export const APP_WEB_URL = 'https://fztg2h6ztt-debug.github.io/emlak-crm-mobil/';
/** App Store bağlantısı (14 Aralık 2026'da Emlak CRM adıyla yayına girdi; 1.0.3'ten itibaren ValenCRM: Portföy Takip). */
export const APP_STORE_URL = 'https://apps.apple.com/tr/app/id6846528890';

/**
 * Paylaşma kare kodunun açacağı adres: markalı sürümlerde (ör. Mostar) kendi web adresi,
 * ValenCRM'de mağaza bağlantısı, o da yoksa web sürümü.
 */
export function installUrl(storeUrl: string = APP_STORE_URL): string {
  if (BRAND.id) return `${APP_WEB_URL}${BRAND.id}/`;
  if (storeUrl.trim()) return storeUrl.trim();
  return APP_WEB_URL;
}

/**
 * Ofis ağındaki şikayetlerin gideceği e-posta (Apple 1.2: şikayetlere 24 saat içinde dönülmeli).
 * Boşken iPhone'da ofis ağı gizli kalır; adres yazılınca iPhone'da da açılır.
 */
export const REPORT_EMAIL = 'gunaydinsalih@gmail.com';

/**
 * Herkese ücretsiz dönem (Salih, 2026-12-17: "Herşey açık olsun", "6 ay"; 2026-12-19: 31 Aralık 2027'ye uzatıldı). Veritabanındaki office_is_premium() ile aynı tarih.
 * Bu tarihe kadar her ofis Premium sayılır; fiyat ve "Premium'a geç" görünmez (1.0.2 ile aynı kural).
 */
export const FREE_UNTIL = '2027-12-31T23:59:59+03:00';
