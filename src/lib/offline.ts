// Çevrimdışı çalışmanın kullanıcıya görünen metinleri.
import { tx } from './i18n';

export function offlineText(pending: number): string {
  const head = tx('Çevrimdışı: telefondaki son kopya gösteriliyor.');
  if (!pending) return head;
  return `${head} ${pending === 1 ? tx('1 değişiklik bağlantı gelince kaydedilecek.') : tx('{0} değişiklik bağlantı gelince kaydedilecek.', { 0: pending })}`;
}

/** Çıkışta bekleyen değişiklik varsa sorulacak uyarı; yoksa boş. */
export function signOutWarning(pending: number): string {
  if (!pending) return '';
  return pending === 1
    ? tx('1 değişiklik henüz ofise kaydedilmedi. Çıkış yaparsan bu cihazdan silinir ve kaybolur.')
    : tx('{0} değişiklik henüz ofise kaydedilmedi. Çıkış yaparsan bu cihazdan silinir ve kaybolur.', { 0: pending });
}
