// Bilgisayar ekranı: web'de pencere en az 1024 piksel genişse uygulama yan menülü geniş düzende açılır.
// Telefonda ve iPhone uygulamasında hiçbir şey değişmez.
import { Platform, useWindowDimensions } from 'react-native';

export const DESKTOP_MIN_WIDTH = 1024;

export function isDesktopWidth(os: string, width: number) {
  return os === 'web' && width >= DESKTOP_MIN_WIDTH;
}

export function useDesktop() {
  const { width } = useWindowDimensions();
  return isDesktopWidth(Platform.OS, width);
}
