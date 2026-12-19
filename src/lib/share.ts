import type { Client, Listing, Office } from '../data/types';
import { budget, money } from './format';
import { tourLink } from './tour';
import { BALCONY, dealLabel, KITCHEN, isDevren, oneOf, plainFeatures } from './features';

export function listingShareText(l: Listing, o: Office): string {
  const lines = [
    `🏠 ${dealLabel(l).toLocaleUpperCase('tr')} ${l.type.toLocaleUpperCase('tr')}`,
    l.title,
    `📍 ${[l.city && l.city !== 'İstanbul' ? l.city : '', l.district, l.hood].filter(Boolean).join(' / ')}`,
    `💰 ${money(l.price, l.currency)}${l.deal === 'Kiralık' ? ' /ay' : ''}`,
  ];
  // Boş m² "-" olarak yazılmaz; m² de oda da yoksa satır hiç çıkmaz.
  const size = [l.gross != null && `${l.gross} m² brüt`, l.net != null && `${l.net} m² net`, l.rooms].filter(Boolean).join(' · ');
  if (size) lines.push(`📐 ${size}`);
  const extra = [l.floor ? `Kat: ${l.floor}${l.floors != null ? '/' + l.floors : ''}` : l.floors != null && `${l.floors} katlı bina`, l.age != null && `Bina yaşı: ${l.age}`, oneOf(l.features, KITCHEN), oneOf(l.features, BALCONY)].filter(Boolean).join(' · ');
  if (extra) lines.push(`🏢 ${extra}`);
  if (l.heat) lines.push(`🔥 ${l.heat}`);
  if (plainFeatures(l).length) lines.push(`✅ ${plainFeatures(l).join(' · ')}`);
  if (l.desc) lines.push('', l.desc);
  const tour = tourLink(l.tourUrl);
  if (tour.url) lines.push('', `🧭 3D tur: ${tour.url}`);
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
    // Devren ilanları sahibinden'de İşyeri altında "Devren Satılık / Devren Kiralık" kategorisindedir.
    row('Kategori', `Emlak > ${l.type === 'Arsa' ? 'Arsa' : l.type === 'İşyeri' || l.type === 'Dükkan' || isDevren(l) ? 'İşyeri' : 'Konut'} > ${dealLabel(l)} > ${l.type}`),
    row('İlan başlığı', l.title),
    row('Fiyat', `${l.price} ${l.currency === 'TRY' || !l.currency ? 'TL' : l.currency}`),
    row('m² (brüt)', l.gross),
    row('m² (net)', l.net),
    row('Oda sayısı', l.rooms),
    row('Bina yaşı', l.age),
    row('Bulunduğu kat', l.floor),
    row('Kat sayısı', l.floors != null ? String(l.floors) : ''),
    row('Isıtma', l.heat),
    row('Mutfak', oneOf(l.features, KITCHEN)),
    row('Balkon', oneOf(l.features, BALCONY)),
    row('Özellikler', plainFeatures(l).join(', ')),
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

/** sahibinden kategori yolları; satılık ve kiralık için ayrı. */
const SB_CATEGORY: Record<'Satılık' | 'Kiralık', Record<string, string>> = {
  Satılık: {
    Daire: 'satilik-daire',
    Villa: 'satilik-villa',
    'Müstakil ev': 'satilik-mustakil-ev',
    Rezidans: 'satilik-rezidans',
    Arsa: 'satilik-arsa',
    İşyeri: 'satilik-is-yeri',
    Dükkan: 'satilik-is-yeri-dukkan-magaza',
  },
  Kiralık: {
    Daire: 'kiralik-daire',
    'Müstakil ev': 'kiralik-mustakil-ev',
    // Kiralık villa ve rezidans için ayrı yol doğrulanamadı; tüm kiralık konutta aranır.
    Villa: 'kiralik',
    Rezidans: 'kiralik',
    Arsa: 'kiralik-arsa',
    İşyeri: 'kiralik-is-yeri',
    Dükkan: 'kiralik-is-yeri-dukkan-magaza',
  },
};

/** sahibinden'in oda sayısı süzgeci (a20) değerleri. */
const SB_ROOMS: Record<string, string> = {
  '1+0': '38472',
  '1+1': '38473',
  '2+1': '38470',
  '3+1': '38474',
  '4+1': '38471',
  '5+1': '38475',
  '6+': '38477',
};

/** sahibinden fiyat para birimi (price_currency); diğerlerinde fiyat süzgeci konmaz. */
const SB_CURRENCY: Record<string, string> = { TRY: '1', USD: '2', EUR: '3' };

const KONUT = ['Daire', 'Villa', 'Müstakil ev', 'Rezidans'];

/** "Küçükçekmece" -> "kucukcekmece" */
export function sbSlug(s: string): string {
  const map: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', i: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
  return s
    .toLocaleLowerCase('tr')
    .replace(/[çğıiöşüâîû]/g, (ch) => map[ch] ?? ch)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export interface SbSearch {
  url: string;
  /** Aramaya giren istekler, kullanıcıya gösterilir. */
  used: string[];
  /** Aramaya konamayan istekler. */
  skipped: string[];
}

/**
 * Müşterinin isteklerinden sahibinden.com arama adresi. Yalnızca alıcı ve kiracı için.
 * Sayfa kullanıcının kendi tarayıcısında açılır; sahibinden'den veri çekilmez.
 * İlçeler ofisin çalıştığı ildedir (müşteri formundaki liste); il verilmezse İstanbul.
 */
export function sahibindenSearch(c: Pick<Client, 'kind' | 'type' | 'rooms' | 'district' | 'budMin' | 'budMax' | 'currency'>, il = 'İstanbul'): SbSearch | null {
  const deal = c.kind === 'Alıcı' ? 'Satılık' : c.kind === 'Kiracı' ? 'Kiralık' : null;
  if (!deal) return null;
  const used: string[] = [];
  const skipped: string[] = [];
  const cat = (c.type && SB_CATEGORY[deal][c.type]) || (deal === 'Satılık' ? 'satilik' : 'kiralik');
  used.push(`${deal} ${c.type ? c.type.toLocaleLowerCase('tr') : 'konut'}`);
  const ilSlug = sbSlug(il || 'İstanbul');
  const place = c.district ? `${ilSlug}-${sbSlug(c.district)}` : ilSlug;
  used.push(c.district ? `${il || 'İstanbul'}, ${c.district}` : il || 'İstanbul');
  const q: string[] = [];
  if (c.rooms) {
    if (SB_ROOMS[c.rooms] && (!c.type || KONUT.includes(c.type))) {
      q.push(`a20=${SB_ROOMS[c.rooms]}`);
      used.push(c.rooms === '6+' ? '6+1' : c.rooms);
    } else skipped.push(`oda ${c.rooms}`);
  }
  if (c.budMin || c.budMax) {
    const cur = SB_CURRENCY[c.currency || 'TRY'];
    if (cur) {
      if (c.budMin) q.push(`price_min=${Math.round(c.budMin)}`);
      if (c.budMax) q.push(`price_max=${Math.round(c.budMax)}`);
      if (cur !== '1') q.push(`price_currency=${cur}`);
      used.push(c.budMax ? budget(c.budMin, c.budMax, c.currency) : `${money(c.budMin!, c.currency)} üstü`);
    } else skipped.push('bütçe (sahibinden bu para biriminde süzmüyor)');
  }
  return { url: `https://www.sahibinden.com/${cat}/${place}${q.length ? '?' + q.join('&') : ''}`, used, skipped };
}

/**
 * sahibinden.com'un kendi hesap sayfaları. Giriş sahibinden'in sayfasında, kullanıcının kendi
 * tarayıcısında ya da sahibinden uygulamasında olur; uygulama şifre sormaz, saklamaz.
 * Adresler sahibinden'in giriş sayfası ve yardım merkezindeki bağlantılardan alındı.
 */
export const SB_ACCOUNT = {
  login: 'https://secure.sahibinden.com/giris',
  newListing: 'https://banaozel.sahibinden.com/ilan-ver/adim-1/?state=new',
  office: 'https://banaozel.sahibinden.com/emlak-ofisim',
} as const;

/** sahibinden Pro (emlak ofisleri için) uygulamasının App Store sayfası; sahibinden.com'un kendi uygulaması (id1536917817). */
export const SB_PRO_APP = {
  ios: 'itms-apps://apps.apple.com/tr/app/id1536917817',
  web: 'https://apps.apple.com/tr/app/sahibinden-pro/id1536917817',
} as const;
