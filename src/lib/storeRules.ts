// Mağaza (App Store, Google Play) sürümüne özel kurallar. Web sürümü bundan etkilenmez.
// Apple 3.1.1 ve Google Play ödeme politikası: dijital üyelik yalnızca mağazanın kendi aboneliğiyle satılır. Telefonda Premium,
// STORE_PREMIUM açık olan mağazada o mağazanın aboneliğiyle satılır; kapalıysa fiyat ve yükseltme gizli kalır.
// Apple 1.2 ve Play kullanıcı içeriği politikası: ofisler arası portföy ağı başka ofislerin içeriğini gösterir; telefonda şikayet
// (e-posta) ve engelleme ile açılır. Şikayet adresi (REPORT_EMAIL) yazılmadan telefonda gizli kalır.
// Premium ofisler (veritabanında offices.plan; yeni ofisin ilk 30 günü dahil) açık özelliklerini her yerde kullanır.
import { Platform } from 'react-native';
import { REPORT_EMAIL, STORE_PREMIUM } from '../config';
import { inFreePeriod } from './plan';

/** Telefon uygulaması (App Store / Google Play) mı? */
export const NATIVE_APP = Platform.OS !== 'web';
/** Premium App Store aboneliğiyle mi satılıyor (iPhone)? */
export const APPLE_IAP = Platform.OS === 'ios' && STORE_PREMIUM.ios;
/** Premium Google Play aboneliğiyle mi satılıyor (Android)? */
export const GOOGLE_IAP = Platform.OS === 'android' && STORE_PREMIUM.android;
/** Bu cihazda mağaza aboneliği açık mı? */
export const STORE_IAP = APPLE_IAP || GOOGLE_IAP;
/** Mağazanın adı (iletilerde). */
export const STORE_NAME = Platform.OS === 'android' ? 'Google Play' : 'App Store';
/** Herkese ücretsiz dönem (FREE_UNTIL) sürüyor mu? Uygulama her açılışta bakar. */
export const FREE_PERIOD = inFreePeriod();
/** Fiyat, "Premium'a geç" düğmesi, kilit kartları ve Premium etiketi gösterilsin mi? Ücretsiz dönemde hiçbir yerde görünmez. */
export const SHOW_PAID = !FREE_PERIOD && (!NATIVE_APP || STORE_IAP);
/** Ofisler arası portföy ağı gösterilsin mi? Telefonda şikayet adresi yazılıysa açık (Apple 1.2). Ağ yine Premium ofiste çalışır
 *  (yeni ofisin ilk 30 günü ya da abonelik). */
export const SHOW_NETWORK = !NATIVE_APP || !!REPORT_EMAIL.trim();
/** Ağda "Şikayet et" düğmesi (adres yazılıysa her yerde). */
export const CAN_REPORT = !!REPORT_EMAIL.trim();
