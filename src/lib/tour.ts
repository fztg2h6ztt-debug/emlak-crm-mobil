// İlanlarda 3D gezinti: 360° fotoğraflar (uygulama içinde sürükleyerek gezilir)
// ve dışarıdaki bir sanal tur bağlantısı (Matterport, Kuula vb.).
import { PANO_MAX } from '../data/types';

/** 360° fotoğraf listesini güvenli biçime getirir: boşlar ve tekrarlar atılır, en çok PANO_MAX. */
export function cleanPanoramas(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) {
    const s = typeof x === 'string' ? x.trim() : '';
    if (s && !out.includes(s)) out.push(s);
  }
  return out.slice(0, PANO_MAX);
}

const PROVIDERS: [RegExp, string][] = [
  [/(^|\.)matterport\.com$/, 'Matterport'],
  [/(^|\.)kuula\.co$/, 'Kuula'],
  [/(^|\.)cupix\.com$/, 'Cupix'],
  [/(^|\.)teliportme\.com$/, 'TeliportMe'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube 360'],
  [/(^|\.)(google\.[a-z.]+|goo\.gl|maps\.app\.goo\.gl)$/, 'Google Haritalar'],
  [/(^|\.)momento360\.com$/, 'Momento360'],
  [/(^|\.)eyespy360\.com$/, 'EyeSpy360'],
];

/**
 * Sanal tur bağlantısını denetler. Yalnızca http(s) adresleri kabul edilir;
 * "www." ile yazılmışsa başına https:// eklenir. Geçersizse url boş döner.
 */
export function tourLink(raw?: string): { url?: string; label?: string } {
  let s = (raw ?? '').trim();
  if (!s) return {};
  if (/^www\./i.test(s)) s = 'https://' + s;
  if (s.length > 1000) return {};
  const m = /^(https?):\/\/([^/?#\s:@]+)(:\d+)?([/?#][^\s]*)?$/i.exec(s);
  if (!m) return {};
  const host = m[2].toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) return {};
  const label = PROVIDERS.find(([re]) => re.test(host))?.[1] ?? 'Sanal tur';
  return { url: s, label };
}

/** İlanda gösterilecek bir 3D gezinti var mı. */
export function hasTour(l: { panoramas?: string[]; tourUrl?: string }): boolean {
  return cleanPanoramas(l.panoramas).length > 0 || !!tourLink(l.tourUrl).url;
}

// --- Görüntüleyicinin hesapları (saf işlevler, testli) ---

/** Yatay kaydırma sonsuz döner: kayma her zaman [0, genişlik) aralığına indirilir. */
export function wrapOffset(x: number, w: number): number {
  if (!(w > 0) || !isFinite(x)) return 0;
  return ((x % w) + w) % w;
}

/** Dikey kayma, resmin üst ve alt kenarı ekrandan çıkmayacak biçimde sınırlanır (0 en üst). */
export function clampY(y: number, viewH: number, imgH: number): number {
  const min = Math.min(0, viewH - imgH);
  return Math.max(min, Math.min(0, y));
}

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 3;

/**
 * Panoramanın ekrandaki boyutu. Yükseklik ekranı doldurur (yakınlaştırmayla büyür);
 * genişlik en-boy oranından gelir ve en az ekran genişliği kadar olur ki boşluk kalmasın.
 */
export function panoSize(viewW: number, viewH: number, aspect: number, zoom = 1): { w: number; h: number } {
  const a = aspect > 0 && isFinite(aspect) ? aspect : 2;
  const z = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoom));
  let h = viewH * z;
  if (h * a < viewW) h = viewW / a;
  return { w: Math.round(h * a), h: Math.round(h) };
}

/** 360° fotoğraflar 2:1 olur; çok farklı orandakiler normal fotoğraf olabilir. */
export function looks360(w: number, h: number): boolean {
  if (!(w > 0 && h > 0)) return false;
  const r = w / h;
  return r >= 1.8 && r <= 2.2;
}
