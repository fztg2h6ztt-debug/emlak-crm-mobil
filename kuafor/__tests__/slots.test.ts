import { sampleState } from '../src/data/sample';
import type { State } from '../src/data/types';
import { dayGrid, dueReminders, freeSlots, samePhone } from '../src/lib/slots';

// 2026-12-14 Pazartesi, 2026-12-13 Pazar.
const MON = '2026-12-14';
const base = (): State => ({ ...sampleState(new Date(2026, 11, 1, 9, 0)), appts: [], blocks: [] });
const morning = new Date(2026, 11, 14, 8, 0);

test('kapalı günde boş saat yok', () => {
  expect(freeSlots(base(), '2026-12-13', 30, morning)).toEqual([]);
});

test('açılış ile kapanış arası, öğle arası hariç', () => {
  const s = freeSlots(base(), MON, 30, morning);
  expect(s[0]).toBe('10:00');
  expect(s.at(-1)).toBe('20:30');
  expect(s).not.toContain('14:00');
  expect(s).toContain('13:30');
  expect(s).not.toContain('13:45'); // 13:45 + 30 dk aranın içine taşar
  expect(s).toContain('14:30');
});

test('dolu randevu saati kapatır, iptal edilince saat yeniden boş', () => {
  const st = base();
  st.appts.push({ id: 'a', date: MON, start: '11:00', end: '11:30', serviceId: 'kesim', name: 'X', phone: '1', status: 'onay', createdAt: 0 });
  expect(freeSlots(st, MON, 30, morning)).not.toContain('11:00');
  expect(freeSlots(st, MON, 30, morning)).not.toContain('10:45');
  st.appts[0].status = 'iptal';
  expect(freeSlots(st, MON, 30, morning)).toContain('11:00');
  st.appts[0].status = 'red';
  expect(freeSlots(st, MON, 30, morning)).toContain('11:00');
});

test('salonun kapattığı aralık ve geçmiş saatler çıkar', () => {
  const st = base();
  st.blocks.push({ id: 'b', date: MON, start: '16:00', end: '17:00' });
  const s = freeSlots(st, MON, 15, new Date(2026, 11, 14, 12, 10));
  expect(s[0]).toBe('12:15');
  expect(s).not.toContain('16:00');
  expect(s).not.toContain('16:45');
  expect(s).toContain('17:00');
});

test('hatırlatma: 60 dakika ya da daha az kalan, onaylı ve hatırlatılmamış', () => {
  const st = base();
  const mk = (id: string, start: string, status: 'onay' | 'talep', remindedAt?: number) =>
    ({ id, date: MON, start, end: start, serviceId: 'kesim', name: id, phone: '1', status, createdAt: 0, remindedAt });
  st.appts.push(mk('yakin', '13:00', 'onay'), mk('uzak', '15:00', 'onay'), mk('talep', '12:45', 'talep'), mk('gitti', '12:30', 'onay', 1));
  const now = new Date(2026, 11, 14, 12, 10).getTime();
  expect(dueReminders(st.appts, now).map((a) => a.id)).toEqual(['yakin']);
});

test('takvim hücreleri: randevu, ara, kapalı, boş', () => {
  const st = base();
  st.appts.push({ id: 'a', date: MON, start: '10:00', end: '10:45', serviceId: 'sac-sakal', name: 'X', phone: '1', status: 'talep', createdAt: 0 });
  st.blocks.push({ id: 'b', date: MON, start: '11:00', end: '11:15' });
  const g = dayGrid(st, MON, morning);
  expect(g[0]).toMatchObject({ start: '10:00', kind: 'appt' });
  expect(g.filter((c) => c.appt?.id === 'a')).toHaveLength(1); // 45 dk randevu tek satır
  expect(g.find((c) => c.start === '11:00')?.kind).toBe('block');
  expect(g.find((c) => c.start === '14:00')?.kind).toBe('break');
  expect(g.find((c) => c.start === '11:15')?.kind).toBe('free');
});

test('telefon karşılaştırma biçimden bağımsız', () => {
  expect(samePhone('0532 000 00 01', '+90 532 000 0001')).toBe(true);
  expect(samePhone('0532 000 00 01', '0532 000 00 02')).toBe(false);
});

test('örnek verilerde hatırlatma zamanı gelmiş bir randevu var', () => {
  const now = new Date(2026, 11, 14, 12, 0);
  const s = sampleState(now);
  expect(dueReminders(s.appts, now.getTime())).toHaveLength(1);
  expect(s.appts.filter((a) => a.status === 'talep')).toHaveLength(2);
});
