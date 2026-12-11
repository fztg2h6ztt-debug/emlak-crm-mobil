// Mal sahibi raporu: ev sahibine giden, ofis logolu kısa rapor (gösterim, ilgilenen müşteri, teklifler).
// Rapora alıcı ya da kiracı müşterilerin adı, telefonu ve notları hiçbir zaman girmez; yalnızca sayılar, tarihler ve tutarlar.
import type { Appointment, Client, Listing, Office } from '../data/types';
import { addDays, fdate, money, parseDay, today as todayFn } from './format';
import { matchesForListing } from './match';
import type { PresentationData } from './presentation';
import { listingPhotos } from './rows';

/** Yalnızca https ve uygulamanın kendi data: görselleri. */
const safeImg = (u?: string) => (u && (/^https:\/\//i.test(u) || /^data:image\/(png|jpe?g|webp);base64,/i.test(u)) ? u : '');

/** Gün sayısı; 0 = ilan eklendiğinden beri. */
export type ReportPeriod = 7 | 30 | 0;
export const REPORT_PERIODS: ReportPeriod[] = [7, 30, 0];
export const PERIOD_LABELS: Record<ReportPeriod, string> = { 7: 'Son 7 gün', 30: 'Son 30 gün', 0: 'Baştan beri' };

/** Mal sahibine kaç günde bir rapor gönderilmesi önerilir. */
export const REPORT_EVERY = 7;

export interface OwnerReport {
  heading: string;
  place: string;
  price: string;
  status: string;
  owner: string;
  officeName: string;
  agent: string;
  tel: string;
  logo: string;
  photo: string;
  /** Raporun kapsadığı aralık, okunur biçimde. */
  range: string;
  periodLabel: string;
  daysListed: number;
  showings: number;
  showingsTotal: number;
  upcoming: number;
  interested: number;
  offers: { date: string; amount: string }[];
  offersTotal: number;
  bestOffer: string;
  matching: number;
  note: string;
  date: string;
}

const between = (d: string, from: string, to: string) => !!d && d >= from && d <= to;

/** Raporun verileri. Müşteri bilgisi dışarı çıkmaz: yalnızca sayılır. */
export function ownerReport(
  l: Listing,
  s: { appts: Appointment[]; clients: Client[]; office: Office },
  opts: { period?: ReportPeriod; note?: string; logo?: string; today?: string } = {},
): OwnerReport {
  const today = opts.today ?? todayFn();
  const period = opts.period ?? 7;
  const from = period ? addDays(-(period - 1), parseDay(today)) : l.created || today;
  const mine = s.appts.filter((a) => a.listingId === l.id);
  const shows = mine.filter((a) => a.kind === 'Yer gösterme' && a.done);
  const inRange = (d: string) => between(d, from, today);
  const offers = l.offers ?? [];
  const offersIn = offers.filter((o) => inRange(o.date));
  // İlgilenen: bu ilan için randevusu olan ya da teklif veren farklı müşteriler. Müşterisi seçilmemiş teklif ayrı sayılır.
  const people = new Set<string>();
  let anon = 0;
  for (const a of mine) if (a.clientId && inRange(a.date) && a.date <= today) people.add(a.clientId);
  for (const o of offersIn) if (o.clientId) people.add(o.clientId);
  else anon++;
  const best = offers.length ? offers.reduce((m, o) => ((o.currency || l.currency) === (m.currency || l.currency) && o.amount > m.amount ? o : m), offers[0]) : undefined;
  const range = `${fdate(from)} – ${fdate(today)}`;
  return {
    heading: l.title,
    place: [l.district, l.hood, l.city && l.city !== 'İstanbul' ? l.city : ''].filter(Boolean).join(' / '),
    price: `${money(l.price, l.currency)}${l.deal === 'Kiralık' ? ' /ay' : ''}`,
    status: l.status,
    owner: l.owner.trim(),
    officeName: s.office.name || '',
    agent: s.office.agent || '',
    tel: s.office.tel || '',
    logo: safeImg(opts.logo),
    photo: listingPhotos(l).map(safeImg).find(Boolean) ?? '',
    range,
    periodLabel: PERIOD_LABELS[period],
    daysListed: l.created ? Math.max(0, Math.round((parseDay(today).getTime() - parseDay(l.created).getTime()) / 86_400_000)) : 0,
    showings: shows.filter((a) => inRange(a.date)).length,
    showingsTotal: shows.length,
    upcoming: mine.filter((a) => a.kind === 'Yer gösterme' && !a.done && a.date >= today).length,
    interested: people.size + anon,
    offers: offersIn.map((o) => ({ date: fdate(o.date), amount: money(o.amount, o.currency || l.currency) })),
    offersTotal: offers.length,
    bestOffer: best ? money(best.amount, best.currency || l.currency) : '',
    matching: matchesForListing(l, s.clients).length,
    note: (opts.note ?? '').trim(),
    date: fdate(today),
  };
}

/** Raporun satırları; metin, ekran ve PDF aynı satırlardan kurulur. */
export function reportRows(r: OwnerReport): [string, string][] {
  const rows: [string, string][] = [
    ['Yer gösterme', r.showingsTotal !== r.showings ? `${r.showings} (toplam ${r.showingsTotal})` : String(r.showings)],
    ['İlgilenen müşteri', String(r.interested)],
    ['Gelen teklif', r.offersTotal !== r.offers.length ? `${r.offers.length} (toplam ${r.offersTotal})` : String(r.offers.length)],
  ];
  if (r.bestOffer) rows.push(['En yüksek teklif', r.bestOffer]);
  if (r.upcoming) rows.push(['Planlanan gösterim', String(r.upcoming)]);
  rows.push(['Uygun kayıtlı müşteri', String(r.matching)]);
  rows.push(['Yayında', `${r.daysListed} gün`]);
  return rows;
}

/** WhatsApp'tan mal sahibine gidecek kısa metin. */
export function reportText(r: OwnerReport): string {
  const lines = [
    r.owner ? `Merhaba ${r.owner},` : 'Merhaba,',
    '',
    `📋 ${r.heading} için ${r.periodLabel.toLocaleLowerCase('tr')} raporu (${r.range})`,
    `👀 Yer gösterme: ${r.showings}${r.showingsTotal !== r.showings ? ` (toplam ${r.showingsTotal})` : ''}`,
    `🙋 İlgilenen müşteri: ${r.interested}`,
    `💬 Gelen teklif: ${r.offers.length}${r.bestOffer ? `, en yüksek ${r.bestOffer}` : ''}`,
  ];
  for (const o of r.offers.slice(0, 5)) lines.push(`   • ${o.date}: ${o.amount}`);
  if (r.upcoming) lines.push(`📅 Planlanan gösterim: ${r.upcoming}`);
  if (r.matching) lines.push(`🔎 Portföyümüzde evinize uygun ${r.matching} kayıtlı müşteri var.`);
  if (r.note) lines.push('', r.note);
  lines.push('', [r.agent, r.officeName].filter(Boolean).join(' · '));
  if (r.tel) lines.push(`☎ ${r.tel}`);
  return lines.join('\n');
}

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Ekranda gösterilen tam sayfa. */
export function reportHtml(r: OwnerReport): string {
  const head = r.logo ? `<img class="logo" src="${esc(r.logo)}" alt="">` : `<div class="office">${esc(r.officeName)}</div>`;
  const rows = reportRows(r).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
  const offers = r.offers.length
    ? `<h2>Teklifler</h2><table>${r.offers.map((o) => `<tr><th>${esc(o.date)}</th><td>${esc(o.amount)}</td></tr>`).join('')}</table>`
    : '';
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(r.heading)} · Mal sahibi raporu</title><style>
body{margin:0;font-family:-apple-system,Helvetica,Arial,sans-serif;color:#1b1a18;background:#fff}
.r{padding:18px;max-width:820px;margin:0 auto}
header{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #1b1a18;padding-bottom:10px;margin-bottom:14px}
.logo{max-height:56px;max-width:220px}.office{font-weight:800;font-size:22px}.contact{text-align:right;font-size:13px;line-height:1.5}
.kicker{color:#a33b20;font-weight:700;font-size:13px;letter-spacing:.04em;text-transform:uppercase;margin:0}
h1{font-size:22px;margin:4px 0}.place{color:#666;margin:0 0 4px}.price{font-weight:800;font-size:20px;margin:0 0 10px}
.cover{width:100%;max-height:220px;object-fit:cover;border-radius:8px;margin-bottom:6px}
h2{font-size:16px;margin:16px 0 4px}
table{border-collapse:collapse;width:100%;margin:6px 0}th,td{text-align:left;padding:8px;border-bottom:1px solid #e3e0da;font-size:15px}th{color:#666;font-weight:500;width:55%}td{font-weight:700}
.note{white-space:pre-wrap;font-size:14px;line-height:1.55;background:#f6f3ee;border-radius:8px;padding:10px 12px;margin-top:12px}
footer{margin-top:18px;padding-top:8px;border-top:1px solid #e3e0da;font-size:12px;color:#777;display:flex;justify-content:space-between}
</style></head><body><div class="r">
<header>${head}<div class="contact">${esc(r.agent)}${r.agent ? '<br>' : ''}${esc(r.tel)}${r.logo ? `<br>${esc(r.officeName)}` : ''}</div></header>
<p class="kicker">Mal sahibi raporu · ${esc(r.periodLabel)} (${esc(r.range)})</p>
<h1>${esc(r.heading)}</h1><p class="place">${esc(r.place)}</p><p class="price">${esc(r.price)}</p>
${r.photo ? `<img class="cover" src="${esc(r.photo)}" alt="">` : ''}
<table>${rows}</table>
${offers}
${r.note ? `<div class="note">${esc(r.note)}</div>` : ''}
<footer><span>${esc(r.officeName)}</span><span>${esc(r.date)}</span></footer>
</div></body></html>`;
}

/** PDF için: sunumun çizim kodu aynen kullanılır, yalnızca içerik rapora göre doldurulur. */
export function reportPdfData(r: OwnerReport): PresentationData {
  return {
    title: `Mal sahibi raporu ${r.heading}`,
    heading: `Mal sahibi raporu: ${r.heading}`,
    place: [r.place, `${r.periodLabel} (${r.range})`].filter(Boolean).join(' · '),
    price: r.price,
    officeName: r.officeName,
    agent: r.agent,
    tel: r.tel,
    logo: r.logo,
    photos: r.photo ? [r.photo] : [],
    specs: [...reportRows(r), ...r.offers.map((o): [string, string] => [`Teklif · ${o.date}`, o.amount])],
    desc: r.note,
    date: r.date,
  };
}

/** Raporu gönderilmesi gereken ilanlar: mal sahibi kayıtlı, aktif ya da opsiyonlu, son rapordan (ya da eklenişten) bu yana en az REPORT_EVERY gün. */
export function reportsDue(listings: Listing[], today = todayFn()): Listing[] {
  const limit = addDays(-REPORT_EVERY, parseDay(today));
  return listings
    .filter((l) => (l.status === 'Aktif' || l.status === 'Opsiyonlu') && (l.owner.trim() || l.ownerTel.trim()))
    .filter((l) => (l.reportSent || l.created || today) <= limit)
    .sort((a, b) => (a.reportSent || a.created).localeCompare(b.reportSent || b.created));
}

/** "12.11.2026", "12/11/2026" ya da "2026-11-12" → YYYY-MM-DD; gelecekteki ve geçersiz tarihler reddedilir. */
export function parseOfferDate(s: string, now = todayFn()): string | null {
  const t = s.trim();
  let y: number, m: number, d: number;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  const tr = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(t);
  if (iso) [y, m, d] = [+iso[1], +iso[2], +iso[3]];
  else if (tr) [d, m, y] = [+tr[1], +tr[2], +tr[3]];
  else return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  const out = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return out <= now ? out : null;
}

/** "4.250.000" ya da "4250000": yalnızca rakamlar okunur ("4,25 milyon" gibi yazımlar değil). */
export const parseAmount = (s: string) => {
  const n = Number(s.replace(/[^\d]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

