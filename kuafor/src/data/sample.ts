import { addDays, uid } from '../lib/format';
import { toMin, toTime } from '../lib/slots';
import type { Appt, DayHours, Service, State, Status } from './types';

export const SERVICES: Service[] = [
  { id: 'kesim', name: 'Saç kesimi', minutes: 30, price: 500 },
  { id: 'sakal', name: 'Sakal tıraşı', minutes: 15, price: 250 },
  { id: 'sac-sakal', name: 'Saç + sakal', minutes: 45, price: 700 },
  { id: 'cocuk', name: 'Çocuk tıraşı', minutes: 30, price: 350 },
  { id: 'fon', name: 'Yıkama + fön', minutes: 15, price: 200 },
  { id: 'cilt', name: 'Cilt bakımı', minutes: 30, price: 600 },
];

const day = (open: boolean): DayHours => ({ open, start: '10:00', end: '21:00', breakStart: '14:00', breakEnd: '14:30' });
/** 0 = Pazar kapalı, Pazartesi–Cumartesi 10:00–21:00, 14:00–14:30 ara. */
export const HOURS: DayHours[] = [day(false), day(true), day(true), day(true), day(true), day(true), day(true)];

const PEOPLE = [
  ['Emre Yılmaz', '0532 000 00 01'],
  ['Burak Demir', '0533 000 00 02'],
  ['Mert Kaya', '0535 000 00 03'],
  ['Can Şahin', '0542 000 00 04'],
  ['Onur Çelik', '0544 000 00 05'],
  ['Kerem Aydın', '0505 000 00 06'],
  ['Serkan Arslan', '0530 000 00 07'],
] as const;

/**
 * Örnek randevular bugünün saatine göre kurulur: biri 45 dk sonraya (hatırlatma zamanı gelmiş),
 * ikisi onay bekleyen talep, kalanlar bugün ve yarın. Kişiler ve numaralar uydurmadır.
 */
export function sampleState(now = new Date()): State {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const soon = Math.ceil((nowMin + 45) / 15) * 15;
  const t = (m: number) => toTime(Math.min(Math.max(m, 0), 23 * 60 + 30));
  const mk = (i: number, date: string, start: string, serviceId: string, status: Status, extra: Partial<Appt> = {}): Appt => {
    const s = SERVICES.find((x) => x.id === serviceId)!;
    return {
      id: uid(), date, start, end: toTime(toMin(start) + s.minutes), serviceId,
      name: PEOPLE[i][0], phone: PEOPLE[i][1], status, createdAt: now.getTime() - (i + 1) * 3600_000, sample: true, ...extra,
    };
  };
  const today = addDays(0, now);
  const tomorrow = addDays(1, now);
  const appts: Appt[] = [
    mk(0, today, t(soon), 'kesim', 'onay'),
    mk(1, today, t(soon + 60), 'sac-sakal', 'geliyor', { remindedAt: now.getTime() - 600_000, answeredAt: now.getTime() - 300_000 }),
    mk(2, today, t(soon + 150), 'sakal', 'talep'),
    mk(3, tomorrow, '11:00', 'kesim', 'onay'),
    mk(4, tomorrow, '15:00', 'cilt', 'talep'),
    mk(5, tomorrow, '18:30', 'cocuk', 'onay'),
    mk(6, today, t(soon + 120), 'kesim', 'iptal', { remindedAt: now.getTime() - 900_000, answeredAt: now.getTime() - 800_000 }),
  ];
  return {
    v: 1,
    services: SERVICES,
    hours: HOURS,
    blocks: [{ id: uid(), date: addDays(2, now), start: '10:00', end: '12:00', note: 'Örnek: sabah kapalı' }],
    appts,
    settings: { salonName: 'FG Hair Studio', salonPhone: '', step: 15, autoApprove: false, daysAhead: 14 },
    me: { name: '', phone: '' },
  };
}
