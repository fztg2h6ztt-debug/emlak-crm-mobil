// Mağaza (App Store) sürümüne özel kurallar. Web sürümü bundan etkilenmez.
// Apple 3.1.1: dijital üyelik yalnızca Apple'ın uygulama içi satın almasıyla satılır. iPhone'da Premium,
// App Store aboneliğiyle açık (IOS_PREMIUM); Android'de satın alma olmadığı için fiyat ve yükseltme gizli.
// Apple 1.2: şikayet ve engelleme gelene kadar ofisler arası portföy ağı telefon uygulamasında gizlidir.
// Premium ofisler (veritabanında offices.plan) açık özelliklerini telefonda da kullanmaya devam eder.
import { Platform } from 'react-native';
import { IOS_PREMIUM } from '../config';

/** Telefon uygulaması (App Store / Google Play) mı? */
export const NATIVE_APP = Platform.OS !== 'web';
/** Premium App Store aboneliğiyle mi satılıyor (iPhone)? */
export const APPLE_IAP = Platform.OS === 'ios' && IOS_PREMIUM;
/** Fiyat, "Premium'a geç" düğmesi, kilit kartları ve Premium etiketi gösterilsin mi? */
export const SHOW_PAID = !NATIVE_APP || APPLE_IAP;
/** Ofisler arası portföy ağı gösterilsin mi? */
export const SHOW_NETWORK = !NATIVE_APP;
