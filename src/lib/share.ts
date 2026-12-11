import type { Listing, Office } from '../data/types';
import { money } from './format';

export function listingShareText(l: Listing, o: Office): string {
  const lines = [
    `🏠 ${l.deal.toLocaleUpperCase('tr')} ${l.type.toLocaleUpperCase('tr')}`,
    l.title,
    `📍 ${[l.city && l.city !== 'İstanbul' ? l.city : '', l.district, l.hood].filter(Boolean).join(' / ')}`,
    `💰 ${money(l.price, l.currency)}${l.deal === 'Kiralık' ? ' /ay' : ''}`,
    `📐 ${l.gross ?? '-'} m² brüt · ${l.net ?? '-'} m² net${l.rooms ? ' · ' + l.rooms : ''}`,
  ];
  const extra = [l.floor && `Kat: ${l.floor}`, l.age != null && `Bina yaşı: ${l.age}`].filter(Boolean).join(' · ');
  if (extra) lines.push(`🏢 ${extra}`);
  if (l.heat) lines.push(`🔥 ${l.heat}`);
  if (l.desc) lines.push('', l.desc);
  lines.push('', [o.name, o.agent].filter(Boolean).join(' – '));
  if (o.tel) lines.push(`☎ ${o.tel}`);
  return lines.join('\n');
}

/**
 * sahibinden.com'un ilan verme formuna alan alan kopyalamak için düz metin.
 * Emoji yok; sıra, formdaki sıraya yakın. Sahibinden'e otomatik gönderim yapılmaz.
 */
export function sahibindenText(l: Listing): string {
  const row = (k: string, v?: string | number) => (v === undefined || v === '' ? '' : `${k}: ${v}`);
  return [
    row('Kategori', `Emlak > ${l.type === 'Arsa' ? 'Arsa' : l.type === 'İşyeri' || l.type === 'Dükkan' ? 'İşyeri' : 'Konut'} > ${l.deal} > ${l.type}`),
    row('İlan başlığı', l.title),
    row('Fiyat', `${l.price} ${l.currency === 'TRY' || !l.currency ? 'TL' : l.currency}`),
    row('m² (brüt)', l.gross),
    row('m² (net)', l.net),
    row('Oda sayısı', l.rooms),
    row('Bina yaşı', l.age),
    row('Bulunduğu kat', l.floor),
    row('Isıtma', l.heat),
    row('İl', l.city),
    row('İlçe', l.district),
    row('Mahalle', l.hood),
    '',
    'Açıklama:',
    l.desc || '',
  ]
    .filter((x, i, a) => x !== '' || (i > 0 && a[i - 1] !== ''))
    .join('\n')
    .trim();
}

/**
 * Yazılanı sahibinden.com bağlantısı ve ilan numarası olarak okur.
 * Yalnızca sahibinden.com'a giden https bağlantıları açılır. Yalnızca ilan numarası yazıldıysa
 * sahibinden'in numarayla ilanı açan kısa adresi (www.sahibinden.com/<ilan no>) kullanılır.
 */
export function sahibindenLink(raw?: string): { url?: string; no?: string } {
  const s = (raw ?? '').trim();
  if (!s) return {};
  // Yalnızca ilan numarası: "1234567890", "#1234567890", "İlan No: 1234 567 890" gibi yazımlar.
  const bare = s
    .replace(/^[iİı]\u0307?lan\s*(?:no|numaras[ıi])?\s*[:.]?\s*/i, '')
    .replace(/^(?:no|numara)\s*[:.]?\s*/i, '')
    .replace(/^#/, '')
    .replace(/[\s.]/g, '');
  if (/^\d{6,12}$/.test(bare)) return { no: bare, url: `https://www.sahibinden.com/${bare}` };
  const m = s.match(/^(?:https?:\/\/)?((?:www\.|m\.)?sahibinden\.com)(\/[^\s]*)?$/i);
  if (!m) return {};
  const path = (m[2] ?? '/').split('#')[0];
  const no = path.match(/(\d{6,12})(?:\/detay)?\/?(?:\?.*)?$/)?.[1];
  return { url: `https://${m[1].toLowerCase()}${path}`, no };
}
