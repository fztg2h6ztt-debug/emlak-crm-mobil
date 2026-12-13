// Mağaza (App Store) sürümüne özel kurallar. Web sürümü bundan etkilenmez.
// Apple 3.1.1: uygulama içi satın alma olmadan ücretli üyelik, fiyat ya da yükseltme düğmesi gösterilmez.
// Apple 1.2: şikayet ve engelleme gelene kadar ofisler arası portföy ağı telefon uygulamasında gizlidir.
// Premium ofisler (veritabanında offices.plan) açık özelliklerini telefonda da kullanmaya devam eder.
import { Platform } from 'react-native';

/** Telefon uygulaması (App Store / Google Play) mı? */
export const NATIVE_APP = Platform.OS !== 'web';
/** Fiyat, "Premium'a geç" düğmesi, kilit kartları ve Premium etiketi gösterilsin mi? */
export const SHOW_PAID = !NATIVE_APP;
/** Ofisler arası portföy ağı gösterilsin mi? */
export const SHOW_NETWORK = !NATIVE_APP;
