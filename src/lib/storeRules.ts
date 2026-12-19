// Mağaza (App Store) sürümüne özel kurallar. Web sürümü bundan etkilenmez.
// Apple 3.1.1: dijital üyelik yalnızca Apple'ın uygulama içi satın almasıyla satılır. iPhone'da Premium,
// App Store aboneliğiyle açık (IOS_PREMIUM); Android'de satın alma olmadığı için fiyat ve yükseltme gizli.
// Apple 1.2: ofisler arası portföy ağı başka ofislerin içeriğini gösterir; iPhone'da şikayet (e-posta) ve
// engelleme ile açılır. Şikayet adresi (REPORT_EMAIL) yazılmadan iPhone'da gizli kalır.
// Premium ofisler (veritabanında offices.plan) açık özelliklerini telefonda da kullanmaya devam eder.
import { Platform } from 'react-native';
import { IOS_PREMIUM, REPORT_EMAIL } from '../config';
import { inFreePeriod } from './plan';

/** Telefon uygulaması (App Store / Google Play) mı? */
export const NATIVE_APP = Platform.OS !== 'web';
/** Premium App Store aboneliğiyle mi satılıyor (iPhone)? */
export const APPLE_IAP = Platform.OS === 'ios' && IOS_PREMIUM;
/** Fiyat, "Premium'a geç" düğmesi, kilit kartları ve Premium etiketi gösterilsin mi? */
/** Herkese ücretsiz dönem (FREE_UNTIL) sürüyor mu? */
export const FREE_PERIOD = inFreePeriod();
/** Ücretsiz dönemde fiyat ve yükseltme hiçbir yerde görünmez. */
export const SHOW_PAID = !FREE_PERIOD && (!NATIVE_APP || APPLE_IAP);
/** Ofisler arası portföy ağı gösterilsin mi? Telefonda şikayet adresi yazılıysa açık (Apple 1.2). Ağ yine Premium ofiste çalışır
 *  (yeni ofisin ilk 30 günü ya da abonelik). */
export const SHOW_NETWORK = !NATIVE_APP || !!REPORT_EMAIL.trim();
/** Ağda "Şikayet et" düğmesi (adres yazılıysa her yerde). */
export const CAN_REPORT = !!REPORT_EMAIL.trim();
