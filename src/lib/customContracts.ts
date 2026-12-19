// Ofisin kendi sözleşme şablonları: ofis sahibi metni yazar, doldurulacak boşlukları {Alan adı} biçiminde kendisi koyar.
// Belge hazırlanırken her {Alan adı} için bir yazı kutusu çıkar; bilinen adlar ilan ve müşteri kaydından doldurulur,
// boş bırakılan alan belgede noktalı satır olur.
import type { DocCtx, DocData, DocField, DocTemplate } from './contracts';
import { BLANK } from './contracts';
import { fdate, money, today } from './format';
import { dealLabel } from './features';

export interface CustomTemplate {
  id: string;
  title: string;
  /** Sözleşme metni; boş satırla paragraflara ayrılır, {Alan adı} doldurulacak boşluktur. */
  body: string;
  /** İmza kutuları, virgülle: "Kiraya veren, Kiracı, Emlak işletmesi". */
  signs: string;
}

export const CUSTOM_PREFIX = 'ozel:';
export const TITLE_MAX = 120;
export const BODY_MAX = 20000;
export const SIGNS_MAX = 300;
export const FIELD_MAX = 40;

const PH = /\{([^{}\n]{1,40})\}/g;

/** Metindeki boşlukların adları, ilk geçtiği sırayla ve tekrarsız. */
export function placeholders(body: string): string[] {
  const out: string[] = [];
  for (const m of body.matchAll(PH)) {
    const k = m[1].trim();
    if (k && !out.some((x) => x.toLocaleLowerCase('tr') === k.toLocaleLowerCase('tr'))) out.push(k);
  }
  return out.slice(0, FIELD_MAX);
}

const norm = (s: string) => s.toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();

/** Kayıtlardan doldurulabilen boşluk adları ve değerleri. */
const AUTO: [string[], (c: DocCtx) => string][] = [
  [['mal sahibi', 'mal sahibi adı', 'satıcı', 'kiraya veren', 'ev sahibi'], (c) => c.listing?.owner ?? ''],
  [['mal sahibi telefonu', 'satıcı telefonu', 'ev sahibi telefonu'], (c) => c.listing?.ownerTel ?? ''],
  [['müşteri', 'müşteri adı', 'alıcı', 'kiracı'], (c) => c.client?.name ?? ''],
  [['müşteri telefonu', 'alıcı telefonu', 'kiracı telefonu'], (c) => c.client?.tel ?? ''],
  [['adres', 'taşınmaz adresi', 'taşınmazın adresi'], (c) => (c.listing ? [c.listing.hood && `${c.listing.hood} Mah.`, c.listing.district, c.listing.city].filter(Boolean).join(', ') : '')],
  [['taşınmaz', 'ilan', 'ilan başlığı'], (c) => c.listing?.title ?? ''],
  [['fiyat', 'bedel', 'satış bedeli', 'kira bedeli', 'aylık kira'], (c) => (c.listing?.price ? money(c.listing.price, c.listing.currency) : '')],
  [['işlem'], (c) => (c.listing ? dealLabel(c.listing) : '')],
  [['ada'], (c) => c.listing?.ada ?? ''],
  [['parsel'], (c) => c.listing?.parsel ?? ''],
  [['oda sayısı'], (c) => c.listing?.rooms ?? ''],
  [['tarih', 'bugün'], () => `${fdate(today())} ${today().slice(0, 4)}`],
  [['ofis', 'ofis adı', 'emlak işletmesi', 'işletme'], (c) => c.office.name ?? ''],
  [['ofis telefonu'], (c) => c.office.tel ?? ''],
  [['danışman', 'emlak danışmanı', 'sorumlu emlak danışmanı'], (c) => c.settings.consultant || c.office.agent || ''],
  [['yetki belgesi no', 'yetki no'], (c) => c.settings.yetkiNo ?? ''],
  [['ofis adresi'], (c) => c.settings.address ?? ''],
];

export function autoValue(name: string, c: DocCtx): string {
  const n = norm(name);
  const hit = AUTO.find(([names]) => names.includes(n));
  return hit ? hit[1](c) : '';
}

const fieldKey = (name: string) => 'f:' + norm(name);

/** Yazılan şablonu uygulamanın belge şablonuna çevirir (aynı ön izleme, PDF ve paylaşım). */
export function toDocTemplate(t: CustomTemplate): DocTemplate {
  const names = placeholders(t.body);
  const fields: DocField[] = names.map((name) => ({ key: fieldKey(name), label: name, init: (c) => autoValue(name, c), multiline: false }));
  const signs = t.signs
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 4);
  return {
    kind: (CUSTOM_PREFIX + t.id) as DocTemplate['kind'],
    title: t.title,
    desc: 'Ofisin kendi şablonu',
    listing: true,
    clientLabel: 'Müşteri (isteğe bağlı)',
    fields,
    build: (_c, v) => ({
      title: t.title,
      subtitle: '',
      sections: fillBody(t.body, v).map((p) => ({ paras: [p] })),
      signs: (signs.length ? signs : ['Taraf', 'Taraf']).map((role) => ({ role, name: '' })),
      fileTitle: t.title,
    }),
  };
}

/** Metni doldurur: paragraflar boş satırla ayrılır, doldurulmamış boşluk noktalı satır olur. */
export function fillBody(body: string, v: Record<string, string>): string[] {
  const filled = body.replace(PH, (_m, name: string) => {
    const val = (v[fieldKey(name)] ?? '').trim();
    return val || BLANK;
  });
  return filled
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * Hazır bir şablonu düzenlenebilir metne çevirir: alanlar {Alan adı} boşluğu olur.
 * Ofis sahibi "Kopyala ve düzenle" ile hazır şablondan kendi şablonunu başlatır.
 */
export function fromBuiltIn(t: DocTemplate, c: DocCtx): Pick<CustomTemplate, 'title' | 'body' | 'signs'> {
  const v: Record<string, string> = {};
  for (const f of t.fields) v[f.key] = `{${f.label}}`;
  const d = t.build({ ...c, listing: undefined, client: undefined }, v) as Pick<DocData, 'title' | 'subtitle' | 'sections' | 'signs'>;
  const parts: string[] = [];
  if (d.subtitle) parts.push(d.subtitle);
  for (const s of d.sections) {
    const lines: string[] = [];
    if (s.heading) lines.push(s.heading.toLocaleUpperCase('tr'));
    for (const [k, val] of s.rows ?? []) lines.push(`${k}: ${val}`);
    if (lines.length) parts.push(lines.join('\n'));
    for (const p of s.paras ?? []) parts.push(p);
  }
  return {
    title: `${d.title} (ofis)`.slice(0, TITLE_MAX),
    body: parts.join('\n\n').slice(0, BODY_MAX),
    signs: d.signs.map((x) => x.role).join(', ').slice(0, SIGNS_MAX),
  };
}

/** Kaydetmeden önce sınırlar ve boşluklar. */
export function cleanTemplate(t: CustomTemplate): CustomTemplate | null {
  const title = t.title.trim().slice(0, TITLE_MAX);
  const body = t.body.replace(/\r\n/g, '\n').slice(0, BODY_MAX);
  if (!title || !body.trim()) return null;
  return { id: t.id, title, body, signs: t.signs.trim().slice(0, SIGNS_MAX) };
}

export const isCustomKind = (k?: string) => !!k && k.startsWith(CUSTOM_PREFIX);
export const customIdOf = (k: string) => k.slice(CUSTOM_PREFIX.length);
