// Raporlar: aylık satış, komisyon ve randevular; danışman performansı (son hareket kayıtlarından).
import type { Appointment, Client, Listing } from '../data/types';
import { MONTHS } from './format';
import { convert, type Rates } from './fx';

export interface MonthRow {
  /** YYYY-MM */
  month: string;
  label: string;
  closed: number;
  /** Kapanış bedelleri toplamı, TL. */
  volume: number;
  /** Komisyon toplamı, TL. */
  commission: number;
  newListings: number;
  newClients: number;
  /** Tamamlanan yer göstermeler. */
  shows: number;
  /** Tamamlanan tüm randevular. */
  appts: number;
}

const TRY_ONLY: Rates = { date: '', perTry: { TRY: 1 }, fetchedAt: 0 };
const toTl = (n: number | undefined, cur: string | undefined, r: Rates | null | undefined) =>
  n ? (convert(n, cur, 'TRY', (cur || 'TRY') === 'TRY' ? TRY_ONLY : r) ?? 0) : 0;

/** Son `months` ayın satırları, en yenisi önce. Kur yoksa döviz tutarları toplama girmez (missingFx). */
export function monthlyReport(
  s: { listings: Listing[]; clients: Client[]; appts: Appointment[] },
  today: string,
  r: Rates | null | undefined,
  months = 6,
): { rows: MonthRow[]; missingFx: boolean } {
  const [y0, m0] = today.split('-').map(Number);
  const rows: MonthRow[] = [];
  for (let i = 0; i < months; i++) {
    const d = new Date(y0, m0 - 1 - i, 1);
    const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    rows.push({ month, label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, closed: 0, volume: 0, commission: 0, newListings: 0, newClients: 0, shows: 0, appts: 0 });
  }
  const at = (date?: string) => (date ? rows.find((x) => date.startsWith(x.month)) : undefined);
  let missingFx = false;
  for (const l of s.listings) {
    const add = at(l.created);
    if (add) add.newListings++;
    if ((l.status === 'Satıldı' || l.status === 'Kiralandı') && l.closedAt) {
      const row = at(l.closedAt);
      if (!row) continue;
      row.closed++;
      if ((l.currency || 'TRY') !== 'TRY' && !r) missingFx = true;
      row.volume += toTl(l.closedPrice ?? l.price, l.currency, r);
      row.commission += toTl(l.commission, l.currency, r);
    }
  }
  for (const c of s.clients) {
    const row = at(c.created);
    if (row) row.newClients++;
  }
  for (const a of s.appts) {
    if (!a.done) continue;
    const row = at(a.date);
    if (!row) continue;
    row.appts++;
    if (a.kind === 'Yer gösterme') row.shows++;
  }
  for (const x of rows) {
    x.volume = Math.round(x.volume);
    x.commission = Math.round(x.commission);
  }
  return { rows, missingFx };
}

export interface AgentRow {
  name: string;
  listings: number;
  clients: number;
  /** Görüşme notu ve "görüşüldü" işaretleri. */
  contacts: number;
  appts: number;
  tasks: number;
  /** Müşteriye gönderilen fırsat mesajları. */
  offers: number;
  total: number;
}

const KINDS: [keyof Omit<AgentRow, 'name' | 'total'>, string[]][] = [
  ['listings', ['Yeni portföy']],
  ['clients', ['Yeni müşteri']],
  ['contacts', ['Görüşüldü', 'Görüşme notu']],
  ['appts', ['Randevu tamamlandı']],
  ['tasks', ['Görev tamamlandı']],
  ['offers', ['Fırsat gönderildi']],
];

/** Hareket kayıtlarından danışman bazında sayılar, en çalışkan önce. Adı olmayan kayıtlar "Bilinmiyor"a yazılır. */
export function agentReport(entries: { by?: string; text: string; t: number }[], sinceT: number): AgentRow[] {
  const map = new Map<string, AgentRow>();
  for (const e of entries) {
    if (e.t < sinceT) continue;
    const kind = KINDS.find(([, pre]) => pre.some((p) => e.text.startsWith(p)))?.[0];
    if (!kind) continue;
    const name = e.by?.trim() || 'Bilinmiyor';
    const row = map.get(name) ?? { name, listings: 0, clients: 0, contacts: 0, appts: 0, tasks: 0, offers: 0, total: 0 };
    row[kind]++;
    row.total++;
    map.set(name, row);
  }
  return [...map.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'tr'));
}
