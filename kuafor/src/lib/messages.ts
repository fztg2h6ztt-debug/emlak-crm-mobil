import { Platform } from 'react-native';

import type { Appt, Service } from '../data/types';
import { dayLabel, fdate } from './format';

/** Uygulamanın web adresi (ör. https://…/emlak-crm-mobil/fg-hair). Telefonda boş döner. */
export function appUrl(): string {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return '';
  const { origin, pathname } = window.location;
  const i = pathname.indexOf('/fg-hair');
  return origin + (i >= 0 ? pathname.slice(0, i + '/fg-hair'.length) : '');
}

/** Müşterinin "Geliyorum / Gelemiyorum" diyeceği sayfa. */
export const answerLink = (a: Pick<Appt, 'id'>) => `${appUrl()}/?r=${a.id}`;

const when = (a: Appt) => `${dayLabel(a.date) === 'Bugün' || dayLabel(a.date) === 'Yarın' ? dayLabel(a.date).toLocaleLowerCase('tr') : fdate(a.date)} saat ${a.start}`;

export const approvedText = (a: Appt, s: Service | undefined, salon: string) =>
  `Merhaba ${a.name}, ${salon} randevunuz onaylandı: ${fdate(a.date)} saat ${a.start}${s ? ` (${s.name})` : ''}. Randevudan 1 saat önce size hatırlatma göndereceğiz. Görüşmek üzere!`;

export const declinedText = (a: Appt, salon: string) =>
  `Merhaba ${a.name}, ${fdate(a.date)} saat ${a.start} için ${salon} randevu talebinizi bu saatte karşılayamıyoruz. Başka bir boş saat seçmek için: ${appUrl() || salon}`;

export const reminderText = (a: Appt, salon: string) =>
  `Merhaba ${a.name}, ${salon} randevunuz ${when(a)}. Gelebilecek misiniz? Onaylamak ya da iptal etmek için dokunun: ${answerLink(a)}`;

export const requestText = (a: Appt, s: Service | undefined) =>
  `Merhaba, ${fdate(a.date)} saat ${a.start} için${s ? ` ${s.name}` : ''} randevu talebi oluşturdum. Adım: ${a.name}`;
