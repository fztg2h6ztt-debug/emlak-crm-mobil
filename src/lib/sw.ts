// Web'de uygulama dosyalarını saklayan hizmet çalışanını (public/sw.js) kaydeder; internetsiz açılış için.
// Telefon uygulamasında ve yerel geliştirmede (http) hiçbir şey yapmaz.
type Nav = { serviceWorker?: { register: (url: string) => Promise<unknown> } };
type Doc = { querySelector: (s: string) => { href?: string } | null };

/** sw.js'in adresi: manifest.json ile aynı klasörde (taban adres yayına göre değişir). */
export function swUrl(doc: Doc | undefined, protocol: string | undefined): string | null {
  if (protocol !== 'https:') return null;
  const href = doc?.querySelector('link[rel="manifest"]')?.href;
  if (!href || !/manifest\.json$/.test(href)) return null;
  return href.replace(/manifest\.json$/, 'sw.js');
}

export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const nav = navigator as unknown as Nav;
  const url = swUrl(document as unknown as Doc, window.location?.protocol);
  if (!url || !nav.serviceWorker) return;
  nav.serviceWorker.register(url).catch(() => {});
}
