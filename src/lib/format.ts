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
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
export const dayLabel = (s: string) => {
  if (s === today()) return 'Bugün';
  if (s === addDays(1)) return 'Yarın';
  if (s === addDays(-1)) return 'Dün';
  return DAYS[parseDay(s).getDay()];
};

const nf = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });
export const tl = (n?: number) => (n || n === 0 ? `${nf.format(n)} ₺` : '—');
export const budget = (min?: number, max?: number) => (max ? `${tl(min ?? 0)} – ${tl(max)}` : '');

export const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

export const ago = (t: number, now = Date.now()) => {
  const m = Math.round((now - t) / 60000);
  if (m < 1) return 'az önce';
  if (m < 60) return `${m} dk önce`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} sa önce`;
  return `${Math.round(h / 24)} gün önce`;
};

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** "0532 555 01 12" → "905325550112" (WhatsApp ve arama bağlantıları için). */
export const intlPhone = (tel: string) => {
  const d = tel.replace(/\D/g, '');
  if (d.startsWith('90')) return d;
  if (d.startsWith('0')) return '9' + d;
  return d.length === 10 ? '90' + d : d;
};

export const lower = (s: string) => s.toLocaleLowerCase('tr');
