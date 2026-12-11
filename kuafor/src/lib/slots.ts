import { BUSY, type Appt, type Block, type DayHours, type State } from '../data/types';
import { parseDay, ymd } from './format';

export const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
const pad = (n: number) => String(n).padStart(2, '0');
export const toTime = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const overlaps = (a1: number, a2: number, b1: number, b2: number) => a1 < b2 && b1 < a2;

/** Randevunun başlangıç anı (yerel saat). */
export const apptTime = (a: Pick<Appt, 'date' | 'start'>) => {
  const d = parseDay(a.date);
  d.setMinutes(toMin(a.start));
  return d.getTime();
};

export const hoursFor = (s: Pick<State, 'hours'>, date: string): DayHours => s.hours[parseDay(date).getDay()];

/**
 * Seçilen gün ve hizmet süresi için boş başlangıç saatleri.
 * Kapalı gün, öğle arası, salonun kapattığı aralıklar, dolu randevular ve geçmiş saatler çıkarılır.
 */
export function freeSlots(s: Pick<State, 'hours' | 'blocks' | 'appts' | 'settings'>, date: string, minutes: number, now = new Date(), ignoreId?: string): string[] {
  const h = hoursFor(s, date);
  if (!h?.open) return [];
  const open = toMin(h.start);
  const close = toMin(h.end);
  const step = Math.max(5, s.settings.step || 30);
  const isToday = date === ymd(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const busy: [number, number][] = [];
  if (h.breakStart && h.breakEnd) busy.push([toMin(h.breakStart), toMin(h.breakEnd)]);
  for (const b of s.blocks) if (b.date === date) busy.push([toMin(b.start), toMin(b.end)]);
  for (const a of s.appts) if (a.date === date && a.id !== ignoreId && BUSY.includes(a.status)) busy.push([toMin(a.start), toMin(a.end)]);
  const out: string[] = [];
  for (let t = open; t + minutes <= close; t += step) {
    if (isToday && t <= nowMin) continue;
    if (busy.some(([b1, b2]) => overlaps(t, t + minutes, b1, b2))) continue;
    out.push(toTime(t));
  }
  return out;
}

/** Gün takviminde her aralığın durumu: salon paneli için. */
export type Cell = { start: string; kind: 'free' | 'break' | 'block' | 'appt' | 'past'; appt?: Appt; block?: Block };
export function dayGrid(s: Pick<State, 'hours' | 'blocks' | 'appts' | 'settings'>, date: string, now = new Date()): Cell[] {
  const h = hoursFor(s, date);
  if (!h?.open) return [];
  const step = Math.max(5, s.settings.step || 30);
  const isToday = date === ymd(now);
  const isPast = date < ymd(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const active = s.appts.filter((a) => a.date === date && BUSY.includes(a.status));
  const cells: Cell[] = [];
  for (let t = toMin(h.start); t < toMin(h.end); t += step) {
    const appt = active.find((a) => toMin(a.start) <= t && t < toMin(a.end));
    if (appt) {
      if (toMin(appt.start) === t || !cells.some((c) => c.appt?.id === appt.id)) cells.push({ start: toTime(t), kind: 'appt', appt });
      continue;
    }
    const block = s.blocks.find((b) => b.date === date && toMin(b.start) <= t && t < toMin(b.end));
    if (block) { cells.push({ start: toTime(t), kind: 'block', block }); continue; }
    if (h.breakStart && h.breakEnd && toMin(h.breakStart) <= t && t < toMin(h.breakEnd)) { cells.push({ start: toTime(t), kind: 'break' }); continue; }
    cells.push({ start: toTime(t), kind: isPast || (isToday && t <= nowMin) ? 'past' : 'free' });
  }
  return cells;
}

/** Hatırlatma zamanı gelmiş randevular: başlamasına 60 dakika ya da daha az kalan, onaylı ama hatırlatılmamış. */
export function dueReminders(appts: Appt[], now = Date.now(), lead = 60): Appt[] {
  return appts
    .filter((a) => a.status === 'onay' && !a.remindedAt)
    .filter((a) => {
      const left = (apptTime(a) - now) / 60000;
      return left <= lead && left > -15;
    })
    .sort((a, b) => apptTime(a) - apptTime(b));
}

/** Sıralama: tarih, sonra saat. */
export const byTime = (a: Appt, b: Appt) => (a.date === b.date ? a.start.localeCompare(b.start) : a.date.localeCompare(b.date));

/** Müşteri tarafında bu telefona ait gelecek randevular. */
export const samePhone = (a: string, b: string) => a.replace(/\D/g, '').slice(-10) === b.replace(/\D/g, '').slice(-10);
