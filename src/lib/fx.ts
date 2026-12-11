/**
 * Döviz karşılıkları. Kurlar Frankfurter'den (Avrupa Merkez Bankası günlük referans kurları) gelir:
 * anahtar istemez, tarayıcıdan okunabilir. TCMB'nin kur dosyası tarayıcıdan okunmaya izin vermediği için kullanılmıyor.
 * Kurlar 1 TL'nin karşılığı olarak tutulur: perTry.USD = 1 TL kaç dolar.
 */
export const FX_URL = 'https://api.frankfurter.dev/v1/latest?base=TRY';
export const FX_SOURCE = 'Avrupa Merkez Bankası';

/** Karşılığı gösterilen para birimleri. */
export const FX_TARGETS = ['TRY', 'USD', 'EUR'] as const;

export interface Rates {
  /** Kurun ait olduğu gün, YYYY-MM-DD. */
  date: string;
  perTry: Record<string, number>;
  /** Kurun alındığı an, ms. */
  fetchedAt: number;
}

/** Frankfurter yanıtını okur; beklenen biçimde değilse null. */
export function parseRates(json: unknown, now = Date.now()): Rates | null {
  const j = json as { base?: string; date?: string; rates?: Record<string, unknown> } | null;
  if (!j || j.base !== 'TRY' || typeof j.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(j.date) || !j.rates) return null;
  const perTry: Record<string, number> = { TRY: 1 };
  for (const [k, v] of Object.entries(j.rates)) if (typeof v === 'number' && v > 0 && isFinite(v)) perTry[k] = v;
  if (!perTry.USD || !perTry.EUR) return null;
  return { date: j.date, perTry, fetchedAt: now };
}

/** Tutarı bir para biriminden diğerine çevirir; kur yoksa undefined. */
export function convert(amount: number | undefined, from: string | undefined, to: string, r: Rates | null | undefined): number | undefined {
  if (amount == null || !isFinite(amount) || !r) return undefined;
  const f = from || 'TRY';
  if (f === to) return amount;
  const a = r.perTry[f];
  const b = r.perTry[to];
  if (!a || !b) return undefined;
  return (amount / a) * b;
}

/** Ekranda gösterilecek karşılıklar: tutarın kendi para birimi dışındaki TL, $ ve €. Yuvarlanmış. */
export function equivalents(amount: number | undefined, from: string | undefined, r: Rates | null | undefined): { cur: string; value: number }[] {
  if (!amount || !r) return [];
  const f = from || 'TRY';
  if (!r.perTry[f]) return [];
  const out: { cur: string; value: number }[] = [];
  for (const t of FX_TARGETS) {
    if (t === f) continue;
    const v = convert(amount, f, t, r);
    if (v != null) out.push({ cur: t, value: roundNice(v) });
  }
  return out;
}

/** Büyük tutarları okunur yuvarlar: 412.345 → 412.000, 8.765 → 8.770. */
export function roundNice(n: number): number {
  const a = Math.abs(n);
  const step = a >= 100_000 ? 1000 : a >= 10_000 ? 100 : a >= 1000 ? 10 : 1;
  return Math.round(n / step) * step;
}

/** Kur yenilenmeli mi: hiç yoksa ya da son alımdan bu yana bir saat geçtiyse. */
export function isStale(r: Rates | null | undefined, now = Date.now()): boolean {
  if (!r) return true;
  return now - r.fetchedAt > 60 * 60 * 1000;
}
