// Konut kredisi ve tapu harcı hesapları. Oranlar kullanıcı tarafından değiştirilebilir;
// buradaki varsayılanlar yalnızca başlangıç değeridir ve kaynağı ile tarihi yanında yazılıdır.

/** Varsayılan değerler ve kaynakları. Ekranda "kaynak" satırında gösterilir. */
export const DEFAULTS = {
  /** Aylık konut kredisi faizi, yüzde. 30 Kasım–4 Aralık 2026 haftasında listelenen en düşük banka oranı (Ziraat Bankası, 2,89). */
  loanRate: 2.89,
  loanRateSource: 'Banka karşılaştırması, 30 Kasım–4 Aralık 2026 (en düşük aylık oran %2,89). TCMB 20 Kasım 2026 haftası ortalaması yıllık %41,40.',
  loanMonths: 120,
  /** Peşinat oranı, yüzde. */
  downPct: 20,
  /** Tapu harcı: alıcı ve satıcı ayrı ayrı binde 20 (yüzde 2), toplam yüzde 4. 492 sayılı Harçlar Kanunu. */
  deedRateEach: 2,
  deedSource: '492 sayılı Harçlar Kanunu: alıcı %2, satıcı %2. Beyan edilen bedel emlak vergisi değerinden düşük olamaz.',
} as const;

export const VADELER = [12, 24, 36, 48, 60, 84, 96, 120, 144, 180] as const;

export interface LoanResult {
  principal: number;
  payment: number;
  total: number;
  interest: number;
  months: number;
}

/** Eşit taksitli kredi (annüite). rate aylık yüzde. Faiz 0 ise taksit = anapara / vade. */
export function loan(principal: number, ratePct: number, months: number): LoanResult {
  const P = Math.max(0, principal || 0);
  const n = Math.max(1, Math.round(months || 0));
  const r = Math.max(0, ratePct || 0) / 100;
  const payment = P === 0 ? 0 : r === 0 ? P / n : (P * r) / (1 - (1 + r) ** -n);
  const total = payment * n;
  return { principal: P, payment, total, interest: total - P, months: n };
}

export interface ScheduleRow {
  no: number;
  payment: number;
  interest: number;
  principal: number;
  balance: number;
}

/** Ödeme planı; son satırda kalan borç kuruş farkı nedeniyle sıfırlanır. */
export function schedule(principal: number, ratePct: number, months: number): ScheduleRow[] {
  const { payment, months: n } = loan(principal, ratePct, months);
  const r = Math.max(0, ratePct || 0) / 100;
  let bal = Math.max(0, principal || 0);
  const rows: ScheduleRow[] = [];
  for (let i = 1; i <= n; i++) {
    const int = bal * r;
    let pr = payment - int;
    if (i === n) pr = bal;
    bal = Math.max(0, bal - pr);
    rows.push({ no: i, payment: i === n ? pr + int : payment, interest: int, principal: pr, balance: bal });
  }
  return rows;
}

/** Verilen aylık taksitle çekilebilecek en yüksek kredi. */
export function maxLoan(payment: number, ratePct: number, months: number): number {
  const n = Math.max(1, Math.round(months || 0));
  const r = Math.max(0, ratePct || 0) / 100;
  if (!payment || payment <= 0) return 0;
  return r === 0 ? payment * n : (payment * (1 - (1 + r) ** -n)) / r;
}

/** Aylık faizden yıllık bileşik faiz, yüzde. */
export const annualFromMonthly = (ratePct: number) => ((1 + ratePct / 100) ** 12 - 1) * 100;

export interface DeedResult {
  /** Harcın hesaplandığı tutar: beyan edilen bedel ile emlak vergi değerinin büyüğü. */
  base: number;
  buyer: number;
  seller: number;
  total: number;
  fee: number;
  /** Beyan, emlak vergi değerinin altında kaldığı için matrah yükseltildi mi. */
  raised: boolean;
}

/** Tapu harcı. rateEach her bir taraf için yüzde; fee döner sermaye vb. sabit masraf (alıcıya yazılır). */
export function deedFee(price: number, rateEach: number, opts: { taxValue?: number; fee?: number; buyerPaysAll?: boolean } = {}): DeedResult {
  const p = Math.max(0, price || 0);
  const tv = Math.max(0, opts.taxValue || 0);
  const base = Math.max(p, tv);
  const each = (base * Math.max(0, rateEach || 0)) / 100;
  const fee = Math.max(0, opts.fee || 0);
  const buyer = (opts.buyerPaysAll ? each * 2 : each) + fee;
  const seller = opts.buyerPaysAll ? 0 : each;
  return { base, buyer, seller, total: each * 2 + fee, fee, raised: tv > p };
}

/** "1.250.000" ya da "1250000,50" gibi yazımları sayıya çevirir; boşsa 0. */
export function parseAmount(v: string): number {
  const s = (v || '').replace(/\s/g, '').replace(/[^\d.,]/g, '');
  if (!s) return 0;
  // Türkçe yazım: nokta binlik, virgül ondalık.
  const n = Number(s.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

/** Oran alanı: "2,89" ya da "2.89". */
export function parseRate(v: string): number {
  const n = Number((v || '').replace(',', '.').replace(/[^\d.]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

export interface PaybackResult {
  /** Yıllık brüt kira. */
  grossYear: number;
  /** Yıllık giderler düşülmüş kira. */
  netYear: number;
  /** Brüt ve net kira getirisi, yüzde. */
  grossPct: number;
  netPct: number;
  /** Fiyatın kirayla kaç yılda geri döndüğü (net kira, artışsız). Kira yoksa Infinity. */
  years: number;
  /** Aynı hesap ay olarak. */
  months: number;
}

/**
 * Kira getirisi ve geri dönüş (amortisman) süresi. Kira artışı ve enflasyon hesaba katılmaz;
 * emsal karşılaştırması için kullanılan basit, piyasada yaygın hesaptır.
 * yearlyCost: ev sahibinin ödediği yıllık giderler (emlak vergisi, DASK, bakım, boş kalma payı).
 */
export function payback(price: number, monthlyRent: number, yearlyCost = 0): PaybackResult {
  const P = Math.max(0, price || 0);
  const grossYear = Math.max(0, monthlyRent || 0) * 12;
  const netYear = Math.max(0, grossYear - Math.max(0, yearlyCost || 0));
  const years = netYear > 0 && P > 0 ? P / netYear : Infinity;
  return {
    grossYear,
    netYear,
    grossPct: P ? (grossYear / P) * 100 : 0,
    netPct: P ? (netYear / P) * 100 : 0,
    years,
    months: years === Infinity ? Infinity : years * 12,
  };
}

/** "17 yıl 4 ay" gibi okunur süre. */
export function yearsText(years: number): string {
  if (!isFinite(years) || years <= 0) return '—';
  const total = Math.round(years * 12);
  const y = Math.floor(total / 12);
  const m = total % 12;
  return [y ? `${y} yıl` : '', m ? `${m} ay` : ''].filter(Boolean).join(' ') || '1 aydan az';
}
