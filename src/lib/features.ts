// İlan özellikleri: çoklu ısıtma ve emlak tipine göre site / işyeri özellikleri.
import { HEATING, HOME_TYPES, SITE_FEATURES, WORK_FEATURES, WORK_TYPES } from '../data/types';

/**
 * Isıtma metnini listeye çevirir. Eski kayıtlar tek değer tutar ("Kombi"),
 * yenileri virgülle ayrılmış birden çok değer ("Merkezi, Yerden ısıtma").
 */
export function heatList(heat: string | undefined): string[] {
  const out: string[] = [];
  for (const part of (heat ?? '').split(/[,;/]/)) {
    const t = part.trim();
    if (!t) continue;
    // Bilinen seçeneği yazımıyla eşle (büyük/küçük harf farkı olabilir); bilinmeyen eski değer korunur.
    const known = HEATING.find((h) => h.toLocaleLowerCase('tr') === t.toLocaleLowerCase('tr'));
    const v = known ?? t;
    if (!out.includes(v)) out.push(v);
  }
  return out;
}

/** Isıtma listesini metne çevirir; seçenek sırası korunur, bilinmeyenler sona eklenir. */
export function heatText(list: readonly string[]): string {
  const uniq = [...new Set(list.map((x) => x.trim()).filter(Boolean))];
  const known = HEATING.filter((h) => uniq.includes(h));
  const other = uniq.filter((x) => !(HEATING as readonly string[]).includes(x));
  return [...known, ...other].join(', ');
}

/** Bir değeri listede açar ya da kapatır. */
export function toggle(list: readonly string[], v: string): string[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

/** Emlak tipine göre gösterilecek özellik grubu; arsada yok. */
export function featureGroup(type: string): { title: string; options: readonly string[] } | null {
  if ((HOME_TYPES as readonly string[]).includes(type)) return { title: 'Site ve bina özellikleri', options: SITE_FEATURES };
  if ((WORK_TYPES as readonly string[]).includes(type)) return { title: 'İşyeri özellikleri', options: WORK_FEATURES };
  return null;
}

/** Özellikleri temizler: yalnızca bilinen seçenekler, tekrarsız, seçenek listesindeki sırayla. */
export function cleanFeatures(v: unknown, type?: string): string[] {
  if (!Array.isArray(v)) return [];
  const set = new Set(v.map((x) => String(x ?? '').trim()));
  const pool: readonly string[] = type != null ? featureGroup(type)?.options ?? [] : [...SITE_FEATURES, ...WORK_FEATURES.filter((w) => !(SITE_FEATURES as readonly string[]).includes(w))];
  const out = pool.filter((o) => set.has(o));
  // Yunanistan: Golden Visa'ya uygun ilan işareti (her emlak tipinde tutulur).
  if (set.has(GOLDEN_VISA)) out.push(GOLDEN_VISA);
  return out;
}

/** Yunanistan'da oturum iznine (Golden Visa) uygun ilan işareti; features listesinde saklanır. */
export const GOLDEN_VISA = 'Golden Visa';
