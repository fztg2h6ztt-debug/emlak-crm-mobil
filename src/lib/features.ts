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
  // Devren, mutfak ve balkon işaretleri: her emlak tipinde tutulur; mutfak ve balkonda iki seçenekten yalnızca biri.
  if (set.has(DEVREN)) out.push(DEVREN);
  const kitchen = KITCHEN.find((k) => set.has(k));
  if (kitchen) out.push(kitchen);
  const balcony = BALCONY.find((b) => set.has(b));
  if (balcony) out.push(balcony);
  // Yunanistan: Golden Visa'ya uygun ilan işareti (her emlak tipinde tutulur).
  if (set.has(GOLDEN_VISA)) out.push(GOLDEN_VISA);
  return out;
}

/** Yunanistan'da oturum iznine (Golden Visa) uygun ilan işareti; features listesinde saklanır. */
export const GOLDEN_VISA = 'Golden Visa';

/**
 * Devren satılık / kiralık işareti. İşlem (deal) Satılık ya da Kiralık kalır, "Devren" features listesinde tutulur;
 * böylece veritabanı kuralı değişmez ve eski uygulama sürümleri ilanı düz Satılık / Kiralık olarak görür.
 */
export const DEVREN = 'Devren';
/** Mutfak ve balkon: her biri iki seçenekten biri, features listesinde. */
export const KITCHEN = ['Açık mutfak', 'Kapalı mutfak'] as const;
export const BALCONY = ['Balkonlu', 'Balkonsuz'] as const;
/** Özellik çiplerinde gösterilmeyen, ayrı seçilen işaretler. */
export const FLAGS: readonly string[] = [DEVREN, ...KITCHEN, ...BALCONY, GOLDEN_VISA];
/** İlan sayfasında ve paylaşım metninde kendi satırında yazılan işaretler; özellik listesinde tekrarlanmaz. Golden Visa listede kalır. */
export const OWN_LINE: readonly string[] = [DEVREN, ...KITCHEN, ...BALCONY];
export const plainFeatures = (l: { features?: readonly string[] }) => (l.features ?? []).filter((x) => !OWN_LINE.includes(x));

/** İlan formundaki işlem seçenekleri. */
export const DEAL_CHOICES = ['Satılık', 'Kiralık', 'Devren Satılık', 'Devren Kiralık'] as const;
export type DealChoice = (typeof DEAL_CHOICES)[number];

export const isDevren = (l: { features?: readonly string[] }) => !!l.features?.includes(DEVREN);

/** Ekranda ve belgelerde görünen işlem: "Satılık", "Devren Kiralık" gibi. */
export function dealLabel(l: { deal: string; features?: readonly string[] }): string {
  return isDevren(l) ? `${DEVREN} ${l.deal}` : l.deal;
}

/** Seçilen işlemi kayda çevirir: deal ve features'taki Devren işareti. */
export function applyDeal(choice: DealChoice, features: readonly string[] | undefined): { deal: 'Satılık' | 'Kiralık'; features: string[] } {
  const devren = choice.startsWith(DEVREN);
  const rest = (features ?? []).filter((x) => x !== DEVREN);
  return { deal: choice.endsWith('Kiralık') ? 'Kiralık' : 'Satılık', features: devren ? [...rest, DEVREN] : rest };
}

/** Bir gruptan (mutfak ya da balkon) tek seçenek: öteki seçenek kaldırılır; boş verilirse ikisi de kalkar. */
export function setOneOf(features: readonly string[] | undefined, group: readonly string[], value: string): string[] {
  const rest = (features ?? []).filter((x) => !group.includes(x));
  return value ? [...rest, value] : rest;
}

export const oneOf = (features: readonly string[] | undefined, group: readonly string[]): string => (features ?? []).find((x) => group.includes(x)) ?? '';
