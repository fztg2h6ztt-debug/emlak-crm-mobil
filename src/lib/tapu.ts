// Tapu sekmesi: TKGM Parsel Sorgu ve Web Tapu için yönlendirme bilgileri.
// Uygulama TKGM servislerine kendisi sorgu göndermez: TKGM kullanım koşulları web servislerine
// izinsiz doğrudan ya da dolaylı erişimi yasaklıyor. Bu yüzden yalnızca resmi sayfalar açılır,
// ilandaki bilgiler kopyalanmak üzere hazırlanır. Adresler 11.12.2026'da resmi sayfalardan alındı.
import type { Listing } from '../data/types';
import { listingPos } from './geo';

export const TKGM_LINKS = {
  parselSorgu: 'https://parselsorgu.tkgm.gov.tr/',
  webTapu: 'https://webtapu.tkgm.gov.tr/',
  eDevlet: 'https://www.turkiye.gov.tr/tapu-ve-kadastro-genel-mudurlugu',
  eTahsilat: 'https://www.tkgm.gov.tr/e-hizmetler/sik-kullanilanlar/e-tahsilat',
  sss: 'https://www.tkgm.gov.tr/sss',
  basvuruSorgulama: 'https://basvurusorgulama.tkgm.gov.tr/',
} as const;

export type ParcelQuery = { city: string; district: string; hood: string; ada: string; parsel: string; lat?: number; lng?: number };

export const EMPTY_QUERY: ParcelQuery = { city: '', district: '', hood: '', ada: '', parsel: '' };

export function queryFromListing(l: Listing): ParcelQuery {
  const pos = listingPos(l);
  return {
    city: l.city || '', district: l.district || '', hood: l.hood || '',
    ada: (l.ada ?? '').trim(), parsel: (l.parsel ?? '').trim(),
    ...(pos ? { lat: pos.lat, lng: pos.lng } : {}),
  };
}

/** Kopyalanacak tek satır: "İstanbul / Kadıköy / Moda Mah. · Ada 123 Parsel 4". */
export function parcelLine(q: ParcelQuery): string {
  const place = [q.city, q.district, q.hood].map((s) => s.trim()).filter(Boolean).join(' / ');
  const tapu = [q.ada.trim() ? `Ada ${q.ada.trim()}` : '', q.parsel.trim() ? `Parsel ${q.parsel.trim()}` : ''].filter(Boolean).join(' ');
  return [place, tapu].filter(Boolean).join(' · ');
}

/** Parsel Sorgu'nun koordinat sorgusuna yapıştırmak için "enlem, boylam" (6 basamak). */
export function coordLine(q: ParcelQuery): string {
  if (q.lat == null || q.lng == null) return '';
  return `${q.lat.toFixed(6)}, ${q.lng.toFixed(6)}`;
}

/** Sorgu için en az ne eksik: idari sorgu il, ilçe, mahalle ve parsel ister; ada yoksa da yapılabilir. */
export function missingFor(q: ParcelQuery): string[] {
  const m: string[] = [];
  if (!q.city.trim()) m.push('il');
  if (!q.district.trim()) m.push('ilçe');
  if (!q.hood.trim()) m.push('mahalle');
  if (!q.parsel.trim()) m.push('parsel');
  return m;
}
