import { locale, tx } from './i18n';
import { getMarket, type Market } from './market';

const pad = (n: number) => String(n).padStart(2, '0');

export const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const DAYS_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
export const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

/** Yerel tarih, YYYY-MM-DD. toISOString UTC'ye çevirdiği için kullanılmaz. */
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => ymd(new Date());
export const addDays = (n: number, from = new Date()) => {
  const d = new Date(from);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
/** YYYY-MM-DD'yi yerel gece yarısı olarak okur (Date('2026-01-02') UTC olurdu). */
export const parseDay = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const fdate = (s?: string) => {
  if (!s) return '';
  const d = parseDay(s);
  return `${d.getDate()} ${tx(MONTHS[d.getMonth()])}`;
};
export const dayLabel = (s: string) => {
  if (s === today()) return tx('Bugün');
  if (s === addDays(1)) return tx('Yarın');
  if (s === addDays(-1)) return tx('Dün');
  return tx(DAYS[parseDay(s).getDay()]);
};

const nfs = new Map<string, Intl.NumberFormat>();
/** Seçili dile göre binlik ayırıcı (tr: 1.250.000, en: 1,250,000). */
const nf = { format: (n: number) => { const l = locale(); let f = nfs.get(l); if (!f) { f = new Intl.NumberFormat(l, { maximumFractionDigits: 0 }); nfs.set(l, f); } return f.format(n); } };
const SYMBOL: Record<string, string> = { TRY: 'TL', USD: '$', EUR: '€', GBP: '£', CHF: 'CHF', RUB: '₽', AED: 'AED', SAR: 'SAR' };
export const curSymbol = (cur?: string) => SYMBOL[cur || 'TRY'] ?? cur ?? 'TL';
/** Tutar ve para birimi: 14.750.000 TL, 250.000 €. */
export const money = (n?: number, cur?: string) => (n || n === 0 ? `${nf.format(n)} ${curSymbol(cur)}` : '—');
export const tl = (n?: number) => money(n, 'TRY');
export const budget = (min?: number, max?: number, cur?: string) => (max ? `${money(min ?? 0, cur)} – ${money(max, cur)}` : '');
/** Farklı para birimlerindeki tutarları ayrı ayrı toplar: "14.750.000 TL · 450.000 €". */
export const moneyTotals = (items: { price: number; currency?: string }[]) => {
  const sums = new Map<string, number>();
  for (const i of items) sums.set(i.currency || 'TRY', (sums.get(i.currency || 'TRY') ?? 0) + (i.price || 0));
  if (!sums.size) return money(0);
  return [...sums].sort((a, b) => (a[0] === 'TRY' ? -1 : b[0] === 'TRY' ? 1 : a[0].localeCompare(b[0]))).map(([c, n]) => money(n, c)).join(' · ');
};

export const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

export const ago = (t: number, now = Date.now()) => {
  const m = Math.round((now - t) / 60000);
  if (m < 1) return tx('az önce');
  if (m < 60) return tx('{0} dk önce', { 0: m });
  const h = Math.round(m / 60);
  if (h < 24) return tx('{0} sa önce', { 0: h });
  return tx('{0} gün önce', { 0: Math.round(h / 24) });
};

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** "0532 555 01 12" → "905325550112" (WhatsApp ve arama bağlantıları için). */
export const intlPhone = (tel: string, m: Market = getMarket()) => {
  if (m === 'GR') return intlPhoneGr(tel);
  const d = tel.replace(/\D/g, '');
  if (d.startsWith('90')) return d;
  if (d.startsWith('0')) return '9' + d;
  return d.length === 10 ? '90' + d : d;
};

/**
 * Yunanistan: "694 123 4567" ya da "210 123 4567" → "306941234567". Türk numarası (0532…) ve
 * +30 / +90 / 00 ile başlayan numaralar da tanınır.
 */
export const intlPhoneGr = (tel: string) => {
  let d = tel.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if ((d.startsWith('30') || d.startsWith('90')) && d.length === 12) return d;
  if (d.length === 10 && /^[26]/.test(d)) return '30' + d;
  if (d.startsWith('0') && d.length === 11) return '9' + d;
  return d;
};

export const lower = (s: string) => s.toLocaleLowerCase('tr');

/**
 * Türkiye telefon numarasını yazarken boşluklarla böler: "05555555555" -> "0555 555 55 55",
 * "+905555555555" -> "+90 555 555 55 55". Rakam dışındaki karakterler atılır (başta + kalır).
 * Yazılan rakamlar değişmez; WhatsApp ve arama bağlantıları boşlukları zaten yok sayar.
 */
export function formatTel(v: string): string {
  const plus = v.trim().startsWith('+');
  let d = v.replace(/\D/g, '');
  if (plus) {
    if (!d.startsWith('90')) return '+' + d;
    d = d.slice(2, 12);
    return ['+90', group(d, [3, 3, 2, 2])].filter(Boolean).join(' ').trim();
  }
  if (d.startsWith('00')) return d;
  if (d.startsWith('0')) return group(d.slice(0, 11), [4, 3, 2, 2]);
  return group(d.slice(0, 10), [3, 3, 2, 2]);
}
/** Telefon kutusuna yazılanı biçimler: Türkiye'de 0555 555 55 55, Yunanistan'da olduğu gibi. */
export const telInput = (v: string, m: Market = getMarket()) => (m === 'GR' ? v : formatTel(v));

function group(d: string, sizes: number[]): string {
  const out: string[] = [];
  let i = 0;
  for (const n of sizes) {
    if (i >= d.length) break;
    out.push(d.slice(i, i + n));
    i += n;
  }
  return out.join(' ');
}
