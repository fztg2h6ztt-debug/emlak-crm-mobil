export const DEALS = ['Satılık', 'Kiralık'] as const;
export const LISTING_TYPES = ['Daire', 'Villa', 'Müstakil ev', 'Rezidans', 'Arsa', 'İşyeri', 'Dükkan'] as const;
export const ROOMS = ['1+0', '1+1', '2+1', '3+1', '4+1', '5+1', '6+'] as const;
export const DISTRICTS = ['Kadıköy', 'Ataşehir', 'Üsküdar', 'Maltepe', 'Beşiktaş', 'Şişli', 'Sarıyer', 'Bakırköy', 'Beylikdüzü', 'Çekmeköy'] as const;
export const HEATING = ['Kombi', 'Merkezi', 'Yerden ısıtma', 'Klima', 'Soba'] as const;
export const LISTING_STATUS = ['Aktif', 'Opsiyonlu', 'Satıldı', 'Kiralandı', 'Pasif'] as const;
export const CLIENT_KINDS = ['Alıcı', 'Kiracı', 'Satıcı', 'Ev sahibi'] as const;
export const CLIENT_HEAT = ['Sıcak', 'Ilık', 'Soğuk'] as const;
export const APPT_KINDS = ['Yer gösterme', 'Toplantı', 'Telefon', 'Tapu', 'Sözleşme', 'Diğer'] as const;

export type Deal = (typeof DEALS)[number];
export type ListingStatus = (typeof LISTING_STATUS)[number];
export type ClientKind = (typeof CLIENT_KINDS)[number];
export type ClientHeat = (typeof CLIENT_HEAT)[number];

export interface Listing {
  id: string;
  title: string;
  deal: Deal;
  type: string;
  price: number;
  gross?: number;
  net?: number;
  rooms: string;
  floor: string;
  age?: number;
  heat: string;
  city: string;
  district: string;
  hood: string;
  owner: string;
  ownerTel: string;
  status: ListingStatus;
  desc: string;
  photo: string;
  created: string; // YYYY-MM-DD
}

export interface Client {
  id: string;
  name: string;
  tel: string;
  kind: ClientKind;
  heat: ClientHeat;
  type: string;
  rooms: string;
  district: string;
  budMin?: number;
  budMax?: number;
  note: string;
  created: string;
  last: string;
}

export interface Appointment {
  id: string;
  date: string;
  time: string; // HH:MM
  kind: string;
  clientId: string;
  listingId: string;
  note: string;
  done: boolean;
}

export interface Task {
  id: string;
  text: string;
  due: string;
  done: boolean;
}

export interface LogEntry {
  id: string;
  t: number;
  text: string;
  /** Ortak kullanımda işlemi yapan danışmanın adı. */
  by?: string;
}

export interface Office {
  name: string;
  agent: string;
  tel: string;
}

export interface CrmState {
  office: Office;
  listings: Listing[];
  clients: Client[];
  appts: Appointment[];
  tasks: Task[];
  log: LogEntry[];
  sample: boolean;
}
