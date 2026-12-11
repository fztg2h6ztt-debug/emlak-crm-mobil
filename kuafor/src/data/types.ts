export type Status =
  | 'talep' // müşteri istedi, salonun onayını bekliyor
  | 'onay' // salon onayladı
  | 'hatirlatildi' // 1 saat önce WhatsApp hatırlatması gönderildi
  | 'geliyor' // müşteri "Geliyorum" dedi
  | 'iptal' // müşteri "Gelemiyorum" dedi: saat yeniden boş
  | 'red' // salon reddetti: saat yeniden boş
  | 'geldi'
  | 'gelmedi';

export interface Service { id: string; name: string; minutes: number; price?: number }

/** Haftanın günü (0 = Pazar) için çalışma saatleri. */
export interface DayHours { open: boolean; start: string; end: string; breakStart?: string; breakEnd?: string }

/** Salonun kapattığı saat aralığı (izin, özel iş). */
export interface Block { id: string; date: string; start: string; end: string; note?: string }

export interface Appt {
  id: string;
  date: string; // YYYY-MM-DD
  start: string; // HH:MM
  end: string;
  serviceId: string;
  name: string;
  phone: string;
  note?: string;
  status: Status;
  createdAt: number;
  remindedAt?: number;
  answeredAt?: number;
  /** Örnek kayıt: deneme verisi. */
  sample?: boolean;
}

export interface Settings {
  salonName: string;
  /** Salonun WhatsApp numarası: müşteri talebini kuaföre de yazabilsin diye. Boşsa düğme görünmez. */
  salonPhone: string;
  /** Saat aralığı, dakika. */
  step: number;
  /** Talepler salonun onayı beklenmeden onaylı sayılsın. */
  autoApprove: boolean;
  /** Müşteri kaç gün ilerisini görebilir. */
  daysAhead: number;
}

export interface State {
  v: 1;
  services: Service[];
  hours: DayHours[]; // 7 gün, 0 = Pazar
  blocks: Block[];
  appts: Appt[];
  settings: Settings;
  /** Bu telefondaki müşterinin bilgileri: bir dahaki talepte hazır gelsin. */
  me: { name: string; phone: string };
}

export const STATUS_LABEL: Record<Status, string> = {
  talep: 'Onay bekliyor',
  onay: 'Onaylandı',
  hatirlatildi: 'Hatırlatıldı',
  geliyor: 'Geliyor',
  iptal: 'Müşteri iptal etti',
  red: 'Reddedildi',
  geldi: 'Geldi',
  gelmedi: 'Gelmedi',
};

/** Saati dolu tutan durumlar. İptal ve ret saati boşaltır. */
export const BUSY: Status[] = ['talep', 'onay', 'hatirlatildi', 'geliyor', 'geldi', 'gelmedi'];
