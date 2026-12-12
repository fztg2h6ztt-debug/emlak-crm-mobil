// iPhone'da ana ekrana eklenen web uygulamasında iOS, ekranın en üstüne buzlu bir şerit çiziyor:
// durum çubuğunun altında kalan yaklaşık 60 pt bulanık görünüyor (WebKit hata kaydı 301994,
// iOS 26.5 ve 27.2'de görülüyor; Safari sekmesinde yok). Şerit sayfanın kodundan kaldırılamıyor,
// o yüzden yalnız bu modda başlıklar şeridin altına inecek kadar üste boşluk bırakılır.
export const HOME_SCREEN_TOP_GAP = 50;

type Nav = { standalone?: boolean } | undefined;

/** Ana ekrandan açılmış iPhone web uygulamasıysa eklenecek üst boşluk, değilse 0. */
export function homeScreenTopGap(os: string, nav: Nav): number {
  return os === 'web' && nav?.standalone === true ? HOME_SCREEN_TOP_GAP : 0;
}
