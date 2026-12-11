import { Linking, Platform, Share } from 'react-native';

import { intlPhone } from '../lib/format';

export const call = (tel: string) => Linking.openURL(`tel:${tel.replace(/[^\d+]/g, '')}`).catch(() => {});

export const whatsapp = (tel: string, text = '') =>
  Linking.openURL(`https://wa.me/${tel ? intlPhone(tel) : ''}${text ? `?text=${encodeURIComponent(text)}` : ''}`).catch(() => {});

export const shareText = (message: string) => Share.share({ message }).catch(() => {});

/**
 * Sunumu yeni sekmede açar; oradaki düğmeyle ya da Paylaş > Yazdır ile PDF olarak kaydedilir.
 * Telefona kurulan sürümde yazdırma modülü henüz yok; o zamana kadar düz metin paylaşılır.
 */
export function openPresentation(html: string, fallbackText: string): boolean {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const w = window.open('', '_blank');
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
      return true;
    }
    // Açılır pencere engellendiyse aynı sekmede dosya olarak aç.
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    window.location.assign(url);
    return true;
  }
  shareText(fallbackText);
  return false;
}
