// Gayrimenkul satışında değer artış kazancı (GVK mükerrer madde 80/6) için yaklaşık gelir vergisi hesabı.
// Bilgi amaçlıdır; kesin sonuç için mali müşavire danışılmalıdır. Kaynaklar VERGI_SOURCES içinde yazılıdır.

/**
 * Yurt İçi Üretici Fiyat Endeksi (Yİ-ÜFE, 2003=100), aylık. Anahtar "YYYY-MM".
 * Seriden hesaplanan yıllık değişimler TCMB'nin Üretici Fiyatları sayfasındaki 95 aylık
 * yıllık değişimle (2019-01 … 2026-11) tutarlı; GİB rehberindeki örnek endeks değerleriyle de aynı
 * (2022-10: 2011,13; 2024-01: 3035,59; 2025-03 / 2022-08 oranı). Yeni ay TÜİK'te her ayın 3'ünde yayımlanır.
 */
export const YIUFE: Record<string, number> = {
  '2018-01': 319.6, '2018-02': 328.17, '2018-03': 333.21, '2018-04': 341.88, '2018-05': 354.85, '2018-06': 365.6,
  '2018-07': 372.06, '2018-08': 396.62, '2018-09': 439.78, '2018-10': 443.78, '2018-11': 432.55, '2018-12': 422.94,
  '2019-01': 424.86, '2019-02': 425.26, '2019-03': 431.98, '2019-04': 444.85, '2019-05': 456.74, '2019-06': 457.16,
  '2019-07': 452.63, '2019-08': 449.96, '2019-09': 450.55, '2019-10': 451.31, '2019-11': 450.97, '2019-12': 454.08,
  '2020-01': 462.42, '2020-02': 464.64, '2020-03': 468.69, '2020-04': 474.69, '2020-05': 482.02, '2020-06': 485.37,
  '2020-07': 490.33, '2020-08': 501.85, '2020-09': 515.13, '2020-10': 533.44, '2020-11': 555.18, '2020-12': 568.27,
  '2021-01': 583.38, '2021-02': 590.52, '2021-03': 614.93, '2021-04': 641.63, '2021-05': 666.79, '2021-06': 693.54,
  '2021-07': 710.61, '2021-08': 730.28, '2021-09': 741.58, '2021-10': 780.45, '2021-11': 858.43, '2021-12': 1022.25,
  '2022-01': 1129.03, '2022-02': 1210.6, '2022-03': 1321.9, '2022-04': 1423.27, '2022-05': 1548.01, '2022-06': 1652.75,
  '2022-07': 1738.21, '2022-08': 1780.05, '2022-09': 1865.09, '2022-10': 2011.13, '2022-11': 2026.08, '2022-12': 2021.19,
  '2023-01': 2105.17, '2023-02': 2138.04, '2023-03': 2147.44, '2023-04': 2164.94, '2023-05': 2179.02, '2023-06': 2320.72,
  '2023-07': 2511.75, '2023-08': 2659.6, '2023-09': 2749.98, '2023-10': 2803.29, '2023-11': 2882.04, '2023-12': 2915.02,
  '2024-01': 3035.59, '2024-02': 3149.03, '2024-03': 3252.79, '2024-04': 3369.98, '2024-05': 3435.96, '2024-06': 3483.25,
  '2024-07': 3550.88, '2024-08': 3610.51, '2024-09': 3659.84, '2024-10': 3707.1, '2024-11': 3731.43, '2024-12': 3746.52,
  '2025-01': 3861.33, '2025-02': 3943.01, '2025-03': 4017.3, '2025-04': 4128.19, '2025-05': 4230.69, '2025-06': 4334.94,
  '2025-07': 4409.73, '2025-08': 4518.89, '2025-09': 4632.89, '2025-10': 4708.2, '2025-11': 4747.63, '2025-12': 4783.04,
  '2026-01': 4910.53, '2026-02': 5029.76, '2026-03': 5145.36, '2026-04': 5308.46, '2026-05': 5454.58, '2026-06': 5552.52,
  '2026-07': 5637.14, '2026-08': 5781.74, '2026-09': 5901.26, '2026-10': 5998.51, '2026-11': 6076.82,
};
export const YIUFE_LAST = '2026-11';

/** Ücret dışı gelirler için gelir vergisi tarifesi (GVK 103): [dilim üst sınırı, oran]. Son dilimin sınırı sonsuz. */
type Tariff = readonly (readonly [number, number])[];

export interface YearRule {
  year: number;
  /** Değer artışı kazancı istisnası (GVK mük. 80, son fıkra). */
  exemption: number;
  tariff: Tariff;
  source: string;
}

export const YEAR_RULES: Record<number, YearRule> = {
  2025: {
    year: 2025,
    exemption: 120_000,
    tariff: [[158_000, 15], [330_000, 20], [800_000, 27], [4_300_000, 35], [Infinity, 40]],
    source: '329 Seri No.lu GVK Genel Tebliği tarifesi; istisna 120.000 TL (GİB Diğer Kazanç ve İratlar Rehberi, Şubat 2026).',
  },
  2026: {
    year: 2026,
    exemption: 150_000,
    tariff: [[190_000, 15], [400_000, 20], [1_000_000, 27], [5_300_000, 35], [Infinity, 40]],
    source: '332 Seri No.lu GVK Genel Tebliği (RG 31.12.2025) tarifesi; istisna 150.000 TL.',
  },
};
const FIRST_YEAR = 2025;
const LAST_YEAR = 2026;

export const VERGI_SOURCES = [
  'GVK mükerrer 80/6: bedel karşılığı edinilen taşınmazın edinmeden itibaren 5 yıl içinde satışı. Miras ve bağış gibi bedelsiz edinmeler kapsam dışı.',
  'GİB, Gayrimenkullerin 5 Yıl İçinde Elden Çıkarılmasında Gelir Vergisi Beyanı broşürü ve Diğer Kazanç ve İratlar Rehberi (Şubat 2026): edinme tarihi kural olarak tapu tescil tarihi; alış bedeli Yİ-ÜFE artışı %10 ve üzerindeyse, edinme ve satış aylarından önceki ayların endeksiyle artırılır.',
  'Yİ-ÜFE endeksi TÜİK verisi; yıllık değişimler TCMB Üretici Fiyatları tablosuyla karşılaştırıldı.',
];

export const VERGI_NOTICE =
  'Bu hesap bilgi amaçlıdır, mali müşavir görüşü yerine geçmez. Ticari faaliyet kapsamındaki satışlar, şirketler ve özel durumlar (kat karşılığı, cins değişikliği, tapudan önce fiilen teslim) farklı sonuç doğurabilir.';

export type Acquire = 'bedelli' | 'bedelsiz';

export interface VergiInput {
  acquire: Acquire;
  /** YYYY-MM-DD */
  buyDate: string;
  /** YYYY-MM-DD */
  saleDate: string;
  buyPrice: number;
  salePrice: number;
  /** Satışta satıcının üstünde kalan, belgeli giderler (komisyon, satıcı tapu harcı vb.). */
  expenses: number;
  /** Aynı yıl beyan edilecek diğer gelirlerin vergiye tabi tutarı (dilim için). */
  otherIncome?: number;
  /** Endeks tabloda yoksa elle girilen değerler. */
  buyIndex?: number;
  saleIndex?: number;
}

export type VergiStatus =
  | 'eksik'       // tarih veya bedel eksik/geçersiz
  | 'bedelsiz'    // miras/bağış: vergi yok
  | 'bes-yil'     // 5 yıl dolmuş: vergi yok
  | 'zarar'       // kazanç yok
  | 'istisna'     // kazanç istisnanın altında: beyan yok
  | 'vergi';      // vergi doğar

export interface VergiResult {
  status: VergiStatus;
  /** Okunabilir kısa sonuç. */
  headline: string;
  /** 5 yılın dolduğu gün (YYYY-MM-DD). */
  fiveYear?: string;
  /** 5 yıl sınırına 30 günden yakın mı. */
  nearLimit?: boolean;
  buyIndexMonth?: string;
  saleIndexMonth?: string;
  buyIndex?: number;
  saleIndex?: number;
  /** Endeksi eksik olan ay (elle girilmeli). */
  missingIndex?: string[];
  /** Yİ-ÜFE artışı, yüzde. */
  indexRise?: number;
  indexed?: boolean;
  cost?: number;
  gain?: number;
  exemption?: number;
  base?: number;
  tax?: number;
  /** Diğer gelir yokken bu kazancın ortalama vergi oranı, yüzde. */
  rate?: number;
  rule?: YearRule;
  /** Tutarları en son açıklanan yıldan alınmışsa uyarı. */
  ruleNote?: string;
  /** Beyan dönemi metni. */
  filing?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const daysBetween = (a: string, b: string) => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86_400_000);

/** "GG.AA.YYYY" → "YYYY-MM-DD"; geçersizse boş. */
export function dmyToIso(s: string): string {
  const m = (s || '').trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!m) return '';
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return '';
  return `${y}-${pad(mo)}-${pad(d)}`;
}

/** Yazarken noktaları ekler: "01022024" → "01.02.2024". */
export function maskDmy(v: string): string {
  const d = (v || '').replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}.${d.slice(2)}`;
  return `${d.slice(0, 2)}.${d.slice(2, 4)}.${d.slice(4)}`;
}

/** Edinme tarihinden 5 yıl sonrası. 29 Şubat → 1 Mart. */
export function fiveYearsAfter(iso: string): string {
  const y = +iso.slice(0, 4) + 5;
  const dt = new Date(Date.UTC(y, +iso.slice(5, 7) - 1, +iso.slice(8, 10)));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** Verilen tarihin ayından bir önceki ay, "YYYY-MM". */
export function prevMonth(iso: string): string {
  let y = +iso.slice(0, 4);
  let m = +iso.slice(5, 7) - 1;
  if (m === 0) { m = 12; y -= 1; }
  return `${y}-${pad(m)}`;
}

/** "2026-03" → "Mart 2026" */
export function monthLabel(ym: string): string {
  const M = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  return `${M[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
}

/** Artan oranlı tarife ile vergi. */
export function tariffTax(income: number, tariff: Tariff): number {
  let tax = 0;
  let lower = 0;
  const x = Math.max(0, income || 0);
  for (const [upper, rate] of tariff) {
    if (x <= lower) break;
    tax += ((Math.min(x, upper) - lower) * rate) / 100;
    lower = upper;
  }
  return tax;
}

export function ruleFor(year: number): { rule: YearRule; note?: string } {
  if (YEAR_RULES[year]) return { rule: YEAR_RULES[year] };
  if (year > LAST_YEAR) return { rule: YEAR_RULES[LAST_YEAR], note: `${year} yılı tarifesi ve istisna tutarı henüz eklenmedi; ${LAST_YEAR} tutarlarıyla hesaplandı.` };
  return { rule: YEAR_RULES[FIRST_YEAR], note: `${year} satışlarının beyan süresi geçti; ${FIRST_YEAR} tutarlarıyla yaklaşık hesaplandı.` };
}

const fmtTl = (n: number) => `${Math.round(n).toLocaleString('tr-TR')} TL`;

export function hesaplaVergi(i: VergiInput): VergiResult {
  if (i.acquire === 'bedelsiz') return { status: 'bedelsiz', headline: 'Vergi doğmaz: miras veya bağışla edinilen taşınmazın satışı değer artışı kazancı sayılmaz.' };
  if (!isDay(i.buyDate) || !isDay(i.saleDate)) return { status: 'eksik', headline: 'Alış ve satış tarihlerini GG.AA.YYYY olarak yazın.' };
  if (i.saleDate < i.buyDate) return { status: 'eksik', headline: 'Satış tarihi alış tarihinden önce olamaz.' };

  const fiveYear = fiveYearsAfter(i.buyDate);
  const nearLimit = Math.abs(daysBetween(i.saleDate, fiveYear)) <= 30;
  // "5 yıl içinde" ifadesi: 5. yıl dönümü günü dahil temkinli olarak vergiye tabi sayılır.
  if (i.saleDate > fiveYear) return { status: 'bes-yil', headline: 'Vergi doğmaz: satış, alıştan 5 yıl geçtikten sonra yapılıyor.', fiveYear, nearLimit };

  if (!(i.buyPrice > 0) || !(i.salePrice > 0)) return { status: 'eksik', headline: 'Alış ve satış bedelini yazın.', fiveYear, nearLimit };

  const buyIndexMonth = prevMonth(i.buyDate);
  const saleIndexMonth = prevMonth(i.saleDate);
  const buyIndex = i.buyIndex && i.buyIndex > 0 ? i.buyIndex : YIUFE[buyIndexMonth];
  const saleIndex = i.saleIndex && i.saleIndex > 0 ? i.saleIndex : YIUFE[saleIndexMonth];
  const missingIndex = [!buyIndex ? buyIndexMonth : '', !saleIndex ? saleIndexMonth : ''].filter(Boolean);

  let indexRise: number | undefined;
  let indexed = false;
  let cost = i.buyPrice;
  if (buyIndex && saleIndex) {
    indexRise = (saleIndex / buyIndex - 1) * 100;
    if (indexRise >= 10) {
      indexed = true;
      cost = (i.buyPrice * saleIndex) / buyIndex;
    }
  }

  const year = +i.saleDate.slice(0, 4);
  const { rule, note: ruleNote } = ruleFor(year);
  const filing = `${year} satışı, ${year + 1} Mart ayında yıllık gelir vergisi beyannamesiyle bildirilir; vergi Mart ve Temmuz'da iki taksitte ödenir.`;
  const gain = i.salePrice - cost - Math.max(0, i.expenses || 0);
  const common = { fiveYear, nearLimit, buyIndexMonth, saleIndexMonth, buyIndex, saleIndex, missingIndex, indexRise, indexed, cost, gain, exemption: rule.exemption, rule, ruleNote };

  if (gain <= 0) return { ...common, status: 'zarar', headline: 'Vergi doğmaz: endekslenmiş maliyet ve giderler düşüldükten sonra kazanç kalmıyor.' };
  if (gain <= rule.exemption) return { ...common, status: 'istisna', headline: `Vergi doğmaz: kazanç ${year} istisnası olan ${fmtTl(rule.exemption)} altında, beyanname gerekmez.` };

  const base = gain - rule.exemption;
  const other = Math.max(0, i.otherIncome || 0);
  const tax = tariffTax(other + base, rule.tariff) - tariffTax(other, rule.tariff);
  return {
    ...common, status: 'vergi', base, tax, rate: (tax / base) * 100, filing,
    headline: `Vergi doğar: yaklaşık ${fmtTl(tax)} gelir vergisi.`,
  };
}

/** Paylaşım metni. */
export function vergiText(i: VergiInput, r: VergiResult, title?: string): string {
  const L: string[] = [];
  if (title) L.push(title);
  L.push('Satışta gelir vergisi (değer artış kazancı) tahmini');
  L.push(r.headline);
  if (r.status !== 'bedelsiz' && r.status !== 'eksik') {
    L.push(`Alış: ${i.buyDate.split('-').reverse().join('.')}, ${fmtTl(i.buyPrice)}`);
    L.push(`Satış: ${i.saleDate.split('-').reverse().join('.')}, ${fmtTl(i.salePrice)}`);
    if (r.fiveYear) L.push(`5 yılın dolduğu gün: ${r.fiveYear.split('-').reverse().join('.')}`);
  }
  if (r.cost !== undefined) {
    if (r.indexed) L.push(`Endekslenmiş alış bedeli: ${fmtTl(r.cost)} (Yİ-ÜFE artışı %${(r.indexRise ?? 0).toLocaleString('tr-TR', { maximumFractionDigits: 2 })})`);
    if (i.expenses) L.push(`Satış giderleri: ${fmtTl(i.expenses)}`);
    if (r.gain !== undefined) L.push(`Kazanç: ${fmtTl(Math.max(0, r.gain))}`);
  }
  if (r.status === 'vergi' && r.base !== undefined) {
    L.push(`İstisna: ${fmtTl(r.exemption ?? 0)}, matrah: ${fmtTl(r.base)}`);
    if (r.filing) L.push(r.filing);
  }
  L.push(VERGI_NOTICE);
  return L.join('\n');
}
