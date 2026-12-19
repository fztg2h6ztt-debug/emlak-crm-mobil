export const DEALS = ['Satılık', 'Kiralık'] as const;
export const LISTING_TYPES = ['Daire', 'Villa', 'Müstakil ev', 'Rezidans', 'Arsa', 'İşyeri', 'Dükkan'] as const;
export const ROOMS = ['1+0', '1+1', '2+1', '3+1', '4+1', '5+1', '6+'] as const;
/** İstanbul'un 39 ilçesi, alfabetik. */
export const DISTRICTS = [
  'Adalar', 'Arnavutköy', 'Ataşehir', 'Avcılar', 'Bağcılar', 'Bahçelievler', 'Bakırköy', 'Başakşehir',
  'Bayrampaşa', 'Beşiktaş', 'Beykoz', 'Beylikdüzü', 'Beyoğlu', 'Büyükçekmece', 'Çatalca', 'Çekmeköy',
  'Esenler', 'Esenyurt', 'Eyüpsultan', 'Fatih', 'Gaziosmanpaşa', 'Güngören', 'Kadıköy', 'Kağıthane',
  'Kartal', 'Küçükçekmece', 'Maltepe', 'Pendik', 'Sancaktepe', 'Sarıyer', 'Silivri', 'Sultanbeyli',
  'Sultangazi', 'Şile', 'Şişli', 'Tuzla', 'Ümraniye', 'Üsküdar', 'Zeytinburnu',
] as const;
/** Para birimleri; TRY varsayılan. Eski kayıtlarda alan yoksa TL sayılır. */
export const CURRENCIES = ['TRY', 'USD', 'EUR', 'GBP', 'CHF', 'RUB', 'AED', 'SAR'] as const;
export type Currency = (typeof CURRENCIES)[number];
export const CURRENCY_LABELS: Record<Currency, string> = { TRY: 'TL', USD: 'Dolar $', EUR: 'Euro €', GBP: 'Sterlin £', CHF: 'Frank CHF', RUB: 'Ruble ₽', AED: 'Dirhem AED', SAR: 'Riyal SAR' };
/** Isıtma tipleri. Bir ilanda birden çok seçilebilir; veritabanında virgülle ayrılmış tek metin olarak tutulur. */
export const HEATING = ['Kombi', 'Merkezi', 'Merkezi (pay ölçer)', 'Yerden ısıtma', 'Klima', 'Isı pompası', 'Soba'] as const;

/** Konut tiplerinde seçilebilen site ve toplu konut özellikleri. */
export const SITE_FEATURES = [
  'Site içinde', '7/24 güvenlik', 'Kamera sistemi', 'Kapalı otopark', 'Açık otopark', 'Sosyal tesis', 'Çocuk oyun parkı',
  'Fitness salonu', 'Açık yüzme havuzu', 'Kapalı yüzme havuzu', 'Sauna', 'Tenis kortu', 'Basketbol sahası', 'Futbol sahası',
  'Yürüyüş parkuru', 'Yeşil alan', 'Kreş', 'Market', 'Kapıcı', 'Asansör', 'Jeneratör', 'Hidrofor', 'Su deposu',
  'Isı yalıtımı', 'Engelli erişimi', 'Evcil hayvan uygun',
] as const;
/** İşyeri ve dükkan ilanlarında seçilebilen özellikler. */
export const WORK_FEATURES = [
  'Depolu', 'Asma katlı', 'Bodrum katlı', 'Vitrinli', 'Köşe', 'Ana cadde üzerinde', 'Yüksek tavan', 'Yük asansörü', 'Rampa',
  'Tır girişi', 'Otopark', 'Güvenlik', 'Jeneratör', 'Sanayi elektriği', 'Doğalgaz', 'Klima', 'Mutfak', 'WC', 'Yangın sistemi',
  'Kepenk', 'İskanlı',
] as const;
export const HOME_TYPES = ['Daire', 'Villa', 'Müstakil ev', 'Rezidans'] as const;
export const WORK_TYPES = ['İşyeri', 'Dükkan'] as const;
export const LISTING_STATUS = ['Aktif', 'Opsiyonlu', 'Satıldı', 'Kiralandı', 'Pasif'] as const;
export const CLIENT_KINDS = ['Alıcı', 'Kiracı', 'Satıcı', 'Ev sahibi'] as const;
export const CLIENT_HEAT = ['Sıcak', 'Ilık', 'Soğuk'] as const;
export const NOTE_KINDS = ['Telefon', 'Yüz yüze', 'WhatsApp', 'Not'] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];
/** Bir müşteride tutulan en çok görüşme notu; eskiler düşer. */
export const NOTE_MAX = 200;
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
  currency?: Currency;
  gross?: number;
  net?: number;
  rooms: string;
  floor: string;
  /** Binanın toplam kat sayısı. */
  floors?: number;
  age?: number;
  heat: string;
  city: string;
  district: string;
  hood: string;
  owner: string;
  ownerTel: string;
  status: ListingStatus;
  desc: string;
  /** Kapak fotoğrafı; photos varsa ilkiyle aynıdır (eski sürümler bunu okur). */
  photo: string;
  /** Tüm fotoğraflar, ilki kapak. En çok PHOTO_MAX. */
  photos?: string[];
  created: string; // YYYY-MM-DD
  /** Satış ya da kira kapanışı. */
  closedAt?: string;
  closedPrice?: number;
  /** Alan ya da kiralayan müşteri. */
  buyerId?: string;
  commission?: number;
  commissionPaid?: boolean;
  /** Yetki belgesinin bitiş tarihi, YYYY-MM-DD. */
  authUntil?: string;
  /** sahibinden.com ilan bağlantısı ya da ilan numarası */
  sahibinden?: string;
  /** Gelen teklifler, en yenisi önce. Mal sahibi raporunda yalnızca tarih ve tutar görünür. */
  offers?: Offer[];
  /** Mal sahibine son raporun gönderildiği gün, YYYY-MM-DD. */
  reportSent?: string;
  /** Ofisler arası portföy ağında paylaşılıyor mu. */
  network?: boolean;
  /** Tapu kaydındaki ada ve parsel numarası. */
  ada?: string;
  parsel?: string;
  /** Haritadaki konum (WGS84). */
  lat?: number;
  lng?: number;
  /** Seçilen site / işyeri özellikleri (SITE_FEATURES, WORK_FEATURES). */
  features?: string[];
  /** 360° fotoğraflar; uygulamada parmakla sürükleyerek gezilir. En çok PANO_MAX. */
  panoramas?: string[];
  /** Dışarıdaki 3D / sanal tur bağlantısı (Matterport, Kuula vb.). */
  tourUrl?: string;
}

export interface Offer {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  amount: number;
  currency?: Currency;
  /** Teklifi veren müşteri; rapora girmez. */
  clientId?: string;
  note?: string;
}

/** Bir ilanda tutulan en çok teklif; eskiler düşer. */
export const OFFER_MAX = 100;

export const PHOTO_MAX = 15;
/** Bir ilanda en çok 360° fotoğraf. */
export const PANO_MAX = 10;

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
  currency?: Currency;
  note: string;
  created: string;
  last: string;
  /** Görüşme notları, en yenisi önce. */
  notes?: ClientNote[];
}

export interface ClientNote {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  kind: NoteKind;
  text: string;
  /** Notu yazan danışman */
  by?: string;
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
  /** Ortak kullanımda görevin atandığı danışman (kullanıcı kimliği). Boşsa kimseye atanmamış. */
  to?: string;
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
