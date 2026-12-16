// Yunanistan kuralları: alıcı masrafları ve Golden Visa (oturum izni) yatırım eşiği.
// Rakamlar aşağıdaki kaynaklardan 16 Aralık 2026'da kontrol edildi. Noter, avukat ve emlakçı oranları
// serbestçe pazarlık edilir; burada yaygın değerler varsayılan olarak verilir ve kullanıcı değiştirebilir.
import { GR_ISLAND_UNITS, GR_REGION_OF, grUnit } from '../data/gr-bolgeler';

export const GR_CHECKED = '2026-12-16';

export const GR_SOURCES = {
  costs: 'https://www.pwc.com/gr/en/realestate.pdf',
  goldenVisa: 'https://www.ibanet.org/the-greek-golden-visa-after-2024-2026-overhaul',
  nonEuTax: 'https://immgroup.com/en/europe/greece/greece-passes-law-raising-residential-property-transfer-tax-to-over-15-from-july-1-2027/',
  mortgage: 'https://www.tovima.com/finance/mortgage-rates-in-greece-hit-nine-year-low-as-lending-rebounds',
  cadastre: 'https://www.gov.gr/en/org/ktimanet/ktematographese/to-ktematologio-mou',
  cadastreSheet: 'https://www.gov.gr/en/org/ktimanet/ktematographese/antigrapho-ktematologikou-phullou',
  orthophotos: 'https://www.gov.gr/en/org/ktimanet/ktematographese/thease-orthophotographion',
} as const;

/** Varsayılan oranlar (yüzde). */
export const GR_DEFAULTS = {
  transferTax: 3, // Φόρος μεταβίβασης ακινήτων
  municipalSurcharge: 3, // vergi üzerinden belediye payı (%3'ün %3'ü)
  nonEuTax: 15, // 5355/2026 sayılı kanun: AB/AEA dışında vergi mukimi bireyler, konut, 1 Temmuz 2027'den
  nonEuFrom: '2027-07-01',
  notary: 0.8,
  registry: 0.475,
  lawyer: 1,
  agent: 2,
  vat: 24,
  mortgageRate: 2.95, // yıllık, sabit faiz ortalaması (ECB verisi, Şubat 2026)
  newBuildVatSuspendedUntil: '2026-12-31', // 5246/2025 sayılı kanun; uzatma tasarısı kesinleşmedi
} as const;

export interface GreekCostInput {
  price: number;
  /** Αντικειμενική αξία (vergi değeri). Verilirse vergi, fiyatla bundan büyüğü üzerinden hesaplanır. */
  objectiveValue?: number;
  /** Yeni yapı: %24 KDV yerine devir vergisi (KDV askıdayken). */
  newBuildVat?: boolean;
  /** Alıcı AB/AEA dışında vergi mukimi birey ve sözleşme tarihi 1 Temmuz 2027 veya sonrası. */
  nonEuResident?: boolean;
  contractDate?: string; // YYYY-MM-DD
  notaryPct?: number;
  registryPct?: number;
  lawyerPct?: number;
  agentPct?: number;
}

export interface GreekCostLine { key: 'tax' | 'vat' | 'notary' | 'registry' | 'lawyer' | 'agent'; label: string; amount: number }

export interface GreekCostResult {
  base: number;
  taxRate: number; // belediye payı dahil efektif oran
  lines: GreekCostLine[];
  total: number;
  totalPct: number;
  nonEuApplied: boolean;
}

const pct = (v: number | undefined, d: number) => (v == null || !Number.isFinite(v) || v < 0 ? d : v);
const round = (n: number) => Math.round(n * 100) / 100;

/** 1 Temmuz 2027'den sonraki AB dışı alıcı kuralı bu tarihte geçerli mi? */
export function nonEuRuleApplies(date: string | undefined): boolean {
  const d = (date || new Date().toISOString().slice(0, 10)).slice(0, 10);
  return d >= GR_DEFAULTS.nonEuFrom;
}

/** Alıcının yaklaşık masrafları. */
export function greekCosts(i: GreekCostInput): GreekCostResult {
  const price = Math.max(0, i.price || 0);
  const base = Math.max(price, i.objectiveValue || 0);
  const nonEuApplied = !!i.nonEuResident && nonEuRuleApplies(i.contractDate);
  const baseTax = nonEuApplied ? GR_DEFAULTS.nonEuTax : GR_DEFAULTS.transferTax;
  const taxRate = baseTax * (1 + GR_DEFAULTS.municipalSurcharge / 100);
  const vat = GR_DEFAULTS.vat / 100;
  const lines: GreekCostLine[] = [];
  if (i.newBuildVat) lines.push({ key: 'vat', label: 'KDV (%24)', amount: round(price * vat) });
  else lines.push({ key: 'tax', label: 'Devir vergisi', amount: round((base * taxRate) / 100) });
  lines.push({ key: 'notary', label: 'Noter (KDV dahil)', amount: round(((price * pct(i.notaryPct, GR_DEFAULTS.notary)) / 100) * (1 + vat)) });
  lines.push({ key: 'registry', label: 'Tapu sicili (Κτηματολόγιο)', amount: round((price * pct(i.registryPct, GR_DEFAULTS.registry)) / 100) });
  lines.push({ key: 'lawyer', label: 'Avukat (KDV dahil)', amount: round(((price * pct(i.lawyerPct, GR_DEFAULTS.lawyer)) / 100) * (1 + vat)) });
  lines.push({ key: 'agent', label: 'Emlakçı (KDV dahil)', amount: round(((price * pct(i.agentPct, GR_DEFAULTS.agent)) / 100) * (1 + vat)) });
  const total = round(lines.reduce((s, l) => s + l.amount, 0));
  return { base, taxRate: round(taxRate), lines, total, totalPct: price ? round((total / price) * 100) : 0, nonEuApplied };
}

// ---- Golden Visa ----

export const GV_HIGH = 800_000;
export const GV_LOW = 400_000;
export const GV_CONVERSION = 250_000;
export const GV_MIN_AREA = 120;
export { GOLDEN_VISA as GV_TAG } from './features';

/** 800 bin € bölgeleri: Attika'nın tamamı, Selanik, Mikonos, Santorini (Θήρα). */
const HIGH_UNITS = new Set<string>(['Θεσσαλονίκη', 'Μύκονος', 'Θήρα']);

export type GvZone = 'high' | 'low' | 'island' | 'unknown';

/**
 * Bölge biriminin eşiği. 'island': nüfusu 3.100'ü aşan adalarda 800 bin €, küçük adalarda 400 bin €;
 * adanın nüfusunu uygulama bilemediği için kullanıcıya sorulur (smallIsland).
 */
export function gvZone(city: string): GvZone {
  const u = grUnit(city);
  if (!u) return 'unknown';
  if (GR_REGION_OF[u] === 'Αττική' || HIGH_UNITS.has(u)) return 'high';
  if (GR_ISLAND_UNITS.includes(u)) return 'island';
  return 'low';
}

export function gvThreshold(city: string, smallIsland = false): number | null {
  const z = gvZone(city);
  if (z === 'unknown') return null;
  if (z === 'high') return GV_HIGH;
  if (z === 'island') return smallIsland ? GV_LOW : GV_HIGH;
  return GV_LOW;
}

export interface GvInput {
  status: string; // 'Satılık' | 'Kiralık'
  priceEur: number | null; // euroya çevrilmiş fiyat; çevrilemediyse null
  city: string;
  area: number; // m² (brüt ya da net, büyüğü)
  smallIsland?: boolean;
  conversion?: boolean; // ticari → konut dönüşümü ya da tescilli bina restorasyonu
}

export interface GvCheck { key: 'sale' | 'price' | 'area' | 'region'; ok: boolean | null; text: string }

export interface GvResult { eligible: boolean | null; threshold: number | null; checks: GvCheck[] }

/** Ön değerlendirme: yasal danışmanlığın yerini tutmaz, ilan için bir rehberdir. */
export function goldenVisa(i: GvInput): GvResult {
  const threshold = i.conversion ? GV_CONVERSION : gvThreshold(i.city, i.smallIsland);
  const checks: GvCheck[] = [];
  checks.push({ key: 'sale', ok: i.status === 'Satılık', text: 'Satılık olmalı' });
  checks.push({ key: 'region', ok: threshold != null ? true : null, text: 'Bölge birimi bilinmeli' });
  checks.push({
    key: 'price',
    ok: threshold == null || i.priceEur == null ? null : i.priceEur >= threshold,
    text: 'Fiyat eşiğin üstünde olmalı',
  });
  checks.push({ key: 'area', ok: i.conversion ? true : i.area > 0 ? i.area >= GV_MIN_AREA : null, text: 'En az 120 m² olmalı' });
  const vals = checks.map((c) => c.ok);
  const eligible = vals.some((v) => v === false) ? false : vals.every((v) => v === true) ? true : null;
  return { eligible, threshold, checks };
}
