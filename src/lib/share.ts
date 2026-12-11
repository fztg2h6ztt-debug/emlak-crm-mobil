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
