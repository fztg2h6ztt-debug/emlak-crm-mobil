// Harita hesapları: OpenStreetMap kareleri (ücretsiz, anahtarsız) Web Mercator düzleminde çizilir.
// Ek harita paketi kullanılmaz; aynı kod web'de ve telefonda çalışır.
import { Platform } from 'react-native';
import type { Listing } from '../data/types';
import { getMarket, MAP_CENTER, type Market } from './market';

export const TILE = 256;
/** Kare adresi tek yerde; OSM erişimi kısıtlarsa başka bir sağlayıcıya buradan geçilir. */
export const TILE_URL = (z: number, x: number, y: number) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
export const ATTRIBUTION = '© OpenStreetMap katkıda bulunanlar';
export const ATTRIBUTION_URL = 'https://www.openstreetmap.org/copyright';
export const MIN_ZOOM = 5;
export const MAX_ZOOM = 19;
/** Türkiye'nin kabaca kutusu; bunun dışındaki koordinatlar büyük olasılıkla yanlış girilmiştir. */
export const TR_BOX = { minLat: 35.5, maxLat: 42.5, minLng: 25.5, maxLng: 45 };
/** Konumu olmayan ofisler için başlangıç: İstanbul. */
export const DEFAULT_CENTER = MAP_CENTER.TR;
/** Seçili pazara göre başlangıç: Türkiye'de İstanbul, Yunanistan'da Atina. */
export const defaultCenter = (m: Market = getMarket()) => MAP_CENTER[m];
/** Yunanistan'ın kabaca kutusu (Girit ve Rodos dahil). */
export const GR_BOX = { minLat: 34.7, maxLat: 41.8, minLng: 19.3, maxLng: 29.7 };
export const inGreece = (p: LatLng) => p.lat >= GR_BOX.minLat && p.lat <= GR_BOX.maxLat && p.lng >= GR_BOX.minLng && p.lng <= GR_BOX.maxLng;

export type LatLng = { lat: number; lng: number };

const clampLat = (lat: number) => Math.max(-85.0511, Math.min(85.0511, lat));

/** Enlem ve boylamı verilen yakınlaştırmada dünya pikseline çevirir. */
export function project(p: LatLng, z: number): { x: number; y: number } {
  const n = TILE * 2 ** z;
  const lat = (clampLat(p.lat) * Math.PI) / 180;
  return { x: ((p.lng + 180) / 360) * n, y: ((1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2) * n };
}

export function unproject(x: number, y: number, z: number): LatLng {
  const n = TILE * 2 ** z;
  const lng = (x / n) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
  return { lat, lng };
}

export const validLatLng = (lat?: number, lng?: number): boolean =>
  typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

export const inTurkey = (p: LatLng) => p.lat >= TR_BOX.minLat && p.lat <= TR_BOX.maxLat && p.lng >= TR_BOX.minLng && p.lng <= TR_BOX.maxLng;

/** İlanın konumu varsa döner. */
export const listingPos = (l: Pick<Listing, 'lat' | 'lng'>): LatLng | null => (validLatLng(l.lat, l.lng) ? { lat: l.lat!, lng: l.lng! } : null);

/**
 * Yapıştırılan konumu okur: "41.0082, 28.9784", "41,0082 28,9784",
 * Google Haritalar (…/@41.0082,28.9784,15z veya ?q=41.0082,28.9784) ve OSM (#map=15/41.0/28.9, mlat/mlon) adresleri.
 */
export function parseLatLng(input: string): LatLng | null {
  const s = (input || '').trim();
  if (!s) return null;
  const tryPair = (a: string, b: string) => {
    const lat = Number(a.replace(',', '.'));
    const lng = Number(b.replace(',', '.'));
    return validLatLng(lat, lng) ? { lat, lng } : null;
  };
  const patterns = [
    /@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/,
    /[?&](?:q|query|ll|destination)=(-?\d{1,2}\.\d+)(?:,|%2C)\s*(-?\d{1,3}\.\d+)/i,
    /mlat=(-?\d{1,2}\.\d+).*mlon=(-?\d{1,3}\.\d+)/,
    /#map=\d+\/(-?\d{1,2}\.\d+)\/(-?\d{1,3}\.\d+)/,
    /^(-?\d{1,2}[.,]\d+)\s*[,;]\s*(-?\d{1,3}[.,]\d+)$/,
    /^(-?\d{1,2}\.\d+)\s+(-?\d{1,3}\.\d+)$/,
    /^(-?\d{1,2},\d+)\s+(-?\d{1,3},\d+)$/,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m) {
      const p = tryPair(m[1], m[2]);
      if (p) return p;
    }
  }
  return null;
}

/** Noktaların hepsi görünecek biçimde merkez ve yakınlaştırma. */
export function fitBounds(points: LatLng[], width: number, height: number, pad = 40): { center: LatLng; zoom: number } {
  if (!points.length) return { center: defaultCenter(), zoom: 10 };
  if (points.length === 1) return { center: points[0], zoom: 15 };
  let zoom = 16;
  for (; zoom > MIN_ZOOM; zoom--) {
    const px = points.map((p) => project(p, zoom));
    const w = Math.max(...px.map((p) => p.x)) - Math.min(...px.map((p) => p.x));
    const h = Math.max(...px.map((p) => p.y)) - Math.min(...px.map((p) => p.y));
    if (w <= Math.max(width - pad * 2, 40) && h <= Math.max(height - pad * 2, 40)) break;
  }
  const px = points.map((p) => project(p, zoom));
  const cx = (Math.max(...px.map((p) => p.x)) + Math.min(...px.map((p) => p.x))) / 2;
  const cy = (Math.max(...px.map((p) => p.y)) + Math.min(...px.map((p) => p.y))) / 2;
  return { center: unproject(cx, cy, zoom), zoom };
}

export type TileRef = { key: string; url: string; left: number; top: number };

/** Ekrana sığan kareler ve sol üst köşelerine göre konumları. Yalnızca görünen kareler istenir. */
export function visibleTiles(center: LatLng, zoom: number, width: number, height: number): TileRef[] {
  const c = project(center, zoom);
  const x0 = c.x - width / 2;
  const y0 = c.y - height / 2;
  const count = 2 ** zoom;
  const out: TileRef[] = [];
  for (let ty = Math.floor(y0 / TILE); ty <= Math.floor((y0 + height) / TILE); ty++) {
    if (ty < 0 || ty >= count) continue;
    for (let tx = Math.floor(x0 / TILE); tx <= Math.floor((x0 + width) / TILE); tx++) {
      const wx = ((tx % count) + count) % count;
      out.push({ key: `${zoom}/${tx}/${ty}`, url: TILE_URL(zoom, wx, ty), left: tx * TILE - x0, top: ty * TILE - y0 });
    }
  }
  return out;
}

/** Noktanın ekrandaki yeri (harita kutusunun sol üstüne göre). */
export function toScreen(p: LatLng, center: LatLng, zoom: number, width: number, height: number) {
  const a = project(p, zoom);
  const c = project(center, zoom);
  return { x: a.x - c.x + width / 2, y: a.y - c.y + height / 2 };
}

/** Ekrandaki bir noktanın enlem ve boylamı. */
export function fromScreen(x: number, y: number, center: LatLng, zoom: number, width: number, height: number): LatLng {
  const c = project(center, zoom);
  return unproject(c.x + x - width / 2, c.y + y - height / 2, zoom);
}

/** Haritayı ekranda dx, dy piksel kaydırınca yeni merkez. */
export function panBy(center: LatLng, zoom: number, dx: number, dy: number): LatLng {
  const c = project(center, zoom);
  const p = unproject(c.x - dx, c.y - dy, zoom);
  return { lat: clampLat(p.lat), lng: ((((p.lng + 180) % 360) + 360) % 360) - 180 };
}

/** Telefonda haritalarda açma ve yol tarifi bağlantıları (ücretsiz, anahtarsız). */
export const osmLink = (p: LatLng) => `https://www.openstreetmap.org/?mlat=${p.lat.toFixed(6)}&mlon=${p.lng.toFixed(6)}#map=17/${p.lat.toFixed(6)}/${p.lng.toFixed(6)}`;
export const directionsLink = (p: LatLng) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;

/** TKGM'nin resmi Parsel Sorgu sayfası; ada ve parsel orada il, ilçe, mahalle seçilerek aranır. */
export const PARSEL_SORGU_URL = 'https://parselsorgu.tkgm.gov.tr/';

/**
 * Adresten konum arama: OpenStreetMap Nominatim (ücretsiz, anahtarsız).
 * Kullanım koşulu gereği yalnızca düğmeye basınca, tek istek olarak çağrılır; yazarken otomatik arama yapılmaz.
 */
export const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';

/** Mahalle adındaki "MAH.", "Mahallesi" gibi ekler Nominatim aramasını boşa düşürür; bunlar atılır. */
export function cleanPlace(s?: string): string {
  return (s || '')
    .replace(/\s+(mahallesi|mahalle|mah\.?|mh\.?)\s*$/iu, '')
    .replace(/\s+(MAHALLESİ|MAH\.?|MH\.?)\s*$/u, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Konum arama metni. Yunanistan'da şehir boşsa Atina, ülke Ελλάδα yazılır. */
export function geocodeQuery(l: Pick<Listing, 'hood' | 'district' | 'city'>, m: Market = getMarket()): string {
  return geocodeQueries(l, m)[0] ?? '';
}

/**
 * Sırayla denenecek aramalar: önce mahalle + ilçe + il, bulunamazsa ilçe + il, en son yalnızca il.
 * Böylece mahalle adı haritada kayıtlı olmasa da harita en azından ilçeye gider.
 */
export function geocodeQueries(l: Pick<Listing, 'hood' | 'district' | 'city'>, m: Market = getMarket()): string[] {
  const city = (l.city || '').trim() || (m === 'GR' ? 'Αθήνα' : 'İstanbul');
  const country = m === 'GR' ? 'Ελλάδα' : 'Türkiye';
  const join = (parts: (string | undefined)[]) => parts.map((x) => (x || '').trim()).filter(Boolean).join(', ');
  const hood = cleanPlace(l.hood);
  const district = cleanPlace(l.district);
  const out = [join([hood, district, city, country]), join([district, city, country]), join([city, country])];
  return out.filter((q, i) => q && out.indexOf(q) === i);
}

export function parseGeocode(json: unknown): LatLng | null {
  if (!Array.isArray(json) || !json.length) return null;
  const first = json[0] as { lat?: unknown; lon?: unknown };
  const lat = Number(first?.lat);
  const lng = Number(first?.lon);
  return validLatLng(lat, lng) ? { lat, lng } : null;
}

/** Nominatim adresi: arama yalnızca seçili pazarın ülkesinde yapılır. */
export const geocodeUrl = (q: string, m: Market = getMarket()) =>
  `${NOMINATIM_URL}?format=jsonv2&limit=1&countrycodes=${m === 'GR' ? 'gr' : 'tr'}&accept-language=${m === 'GR' ? 'el' : 'tr'}&q=${encodeURIComponent(q)}`;

export async function geocode(q: string): Promise<LatLng | null> {
  const url = geocodeUrl(q);
  // Nominatim kuralı: uygulama kendini tanıtmalı. Tarayıcı bu başlığı kendisi koyar; telefonda biz ekleriz,
  // yoksa istek reddedilip "adres bulunamadı" görünüyordu.
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (Platform.OS !== 'web') headers['User-Agent'] = 'EmlakCRM/1.0 (com.emlakcrm.mobil)';
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`geocode ${res.status}`);
  return parseGeocode(await res.json());
}

/** Aramaları sırayla dener (Nominatim kuralı gereği aralarında 1 saniyeden fazla beklenir). level: kaçıncı aramanın bulduğu. */
export async function geocodeFirst(queries: string[]): Promise<{ pos: LatLng; level: number } | null> {
  for (let i = 0; i < queries.length; i++) {
    if (i) await new Promise((r) => setTimeout(r, 1100));
    const pos = await geocode(queries[i]);
    if (pos) return { pos, level: i };
  }
  return null;
}

/** İki nokta arası kuş uçuşu mesafe, metre. */
export function distanceM(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
