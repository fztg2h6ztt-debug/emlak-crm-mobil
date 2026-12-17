// Ücretsiz ve Premium sürüm. Sınırlar ve fiyatlar tek yerde; Salih onaylayınca buradan değiştirilir.
import { FREE_UNTIL } from '../config';
import type { Client, Listing } from '../data/types';

export type Plan = 'free' | 'premium';

/** Ücretsiz sürümün sınırları. Satılan, kiralanan ve pasif ilanlar sayılmaz. */
export const FREE_LIMITS = { listings: 20, clients: 50, members: 1 } as const;

/** Fiyatlar (ofis başına; aylık 149 TL ve yıllık 1.490 TL Salih belirledi 2026-12-12; yıllık = 10 ay). Ödeme açılınca App Store'daki ürünle aynı olmalı. */
export const PRICES = { monthly: 149, yearly: 1490 } as const;

/**
 * Yunanca seçiliyken gösterilen euro fiyatı. Salih belirledi (2026-12-17): aylık 6,99 €; yıllık 69,90 € (yıllık = 10 ay, Türkiye'deki gibi).
 * App Store'da fiyat ülkeye göre Apple'ın tablosundan gelir; bu değerler yalnızca web ve App Store fiyatı alınamadığında görünür.
 */
export const PRICES_EUR = { monthly: 6.99, yearly: 69.9 } as const;

/** Pazara göre fiyat ve para birimi. */
export const pricesFor = (m: 'TR' | 'GR') => (m === 'GR' ? { ...PRICES_EUR, cur: 'EUR' as const } : { ...PRICES, cur: 'TRY' as const });

/** Fiyat metni: "149 TL", "14,90 €". */
export function priceLabel(n: number, cur: 'TRY' | 'EUR'): string {
  if (cur === 'EUR') return `${n.toLocaleString('el-GR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })} €`;
  return `${n.toLocaleString('tr-TR')} TL`;
}

export interface Feature {
  key: 'deals' | 'alerts' | 'team' | 'unlimited' | 'present' | 'reports' | 'owner' | 'network' | 'emsal';
  title: string;
  text: string;
}

export const FEATURES: Feature[] = [
  { key: 'alerts', title: 'Müşteriye fırsat bildirimi', text: 'Aylar önce bütçesini verdiği halde unutulan müşteriye uygun yeni portföy gelince haber verilir; tek dokunuşla WhatsApp mesajı gider.' },
  { key: 'deals', title: 'Fırsat portföy işareti', text: 'Bölgedeki benzer ilanların m² ortalamasının belirgin altında fiyatlı ilanlar işaretlenir.' },
  { key: 'team', title: 'Ekip ve görev atama', text: 'Danışmanlarınızı davet kodu ile ekleyin, görevleri kişiye atayın.' },
  { key: 'unlimited', title: 'Sınırsız kayıt', text: `Ücretsizde ${FREE_LIMITS.listings} aktif portföy ve ${FREE_LIMITS.clients} müşteri; Premium'da sınırsız.` },
  { key: 'present', title: 'Logolu sunum', text: 'Portföyü ofis logonuzla, fotoğraflı bir sunum olarak PDF kaydedin ve müşteriye gönderin.' },
  { key: 'reports', title: 'Raporlar', text: 'Aylık satış, komisyon, randevu ve danışman performansı.' },
  { key: 'owner', title: 'Mal sahibi raporu', text: 'Ev sahibine logolu haftalık rapor: kaç gösterim yapıldı, kaç müşteri ilgilendi, hangi teklifler geldi. Tek dokunuşla WhatsApp\'tan gider.' },
  { key: 'emsal', title: 'Emsal fiyat analizi', text: 'İlanın m² fiyatını kendi kayıtlarınızdaki satılmış ve benzer ilanlarla, elle eklediğiniz emsallerle karşılaştırın; önerilen fiyat aralığını mal sahibine gönderin.' },
  { key: 'network', title: 'Ofisler arası portföy ağı', text: 'Seçtiğiniz ilanları onay veren ofislerle paylaşın, onların ilanlarını kendi müşterinizle eşleştirip ortak satış talebi gönderin.' },
];

/**
 * Hangi yeni özellik yalnızca Premium'da. Salih karar verince buradan değişir; ağ için veritabanındaki network_ok da aynı kurala uyar.
 * emsal ve docs (yer gösterme belgesi, sözleşmeler) için öneri bekliyor: emsal Premium, belgeler herkese açık; logo yalnızca Premium'da basılır.
 */
export const PREMIUM_ONLY = { owner: true, network: true, emsal: true, docs: false } as const;
export const canUse = (f: keyof typeof PREMIUM_ONLY, plan: Plan) => plan === 'premium' || !PREMIUM_ONLY[f];

/** Ofis kaydındaki plan; bitiş tarihi geçmişse ücretsiz sayılır. Sütun yoksa (eski şema) ücretsiz. */
/** Herkese ücretsiz dönem sürüyor mu (config FREE_UNTIL)? */
export const inFreePeriod = (now = Date.now()) => now <= Date.parse(FREE_UNTIL);

export function planOf(office: { plan?: unknown; plan_until?: unknown } | null | undefined, now = Date.now()): { plan: Plan; until?: string } {
  if (inFreePeriod(now)) {
    // Ofisin kendi Premium'u daha uzunsa (ücretli abonelik) o tarih görünür.
    const own = office?.plan === 'premium' ? (office.plan_until ? String(office.plan_until) : null) : undefined;
    if (own === null) return { plan: 'premium' };
    return { plan: 'premium', until: own && Date.parse(own) > Date.parse(FREE_UNTIL) ? own : FREE_UNTIL };
  }
  if (!office || office.plan !== 'premium') return { plan: 'free' };
  const until = office.plan_until ? String(office.plan_until) : undefined;
  if (until && Date.parse(until) < now) return { plan: 'free', until };
  return { plan: 'premium', until };
}

const counted = (l: Listing) => l.status === 'Aktif' || l.status === 'Opsiyonlu';

export interface Usage {
  listings: number;
  clients: number;
}

export const usage = (listings: Listing[], clients: Client[]): Usage => ({ listings: listings.filter(counted).length, clients: clients.length });

/**
 * Yeni kayıt eklenebilir mi. Var olan kaydı düzenlemek her zaman serbesttir; sınırı aşan eski
 * kayıtlar (Premium'dan çıkınca) silinmez, yalnızca yenisi eklenemez.
 */
export function canAdd(kind: 'listing' | 'client', plan: Plan, u: Usage): boolean {
  if (plan === 'premium') return true;
  return kind === 'listing' ? u.listings < FREE_LIMITS.listings : u.clients < FREE_LIMITS.clients;
}

/** Düzenlenen ilan sayılan bir duruma geçiyorsa (pasiften aktife) o da yeni sayılır. */
export function listingNeedsSlot(before: Listing | undefined, after: Listing): boolean {
  return counted(after) && (!before || !counted(before));
}

/** Ekip: ücretsizde ofis yalnızca sahibinden oluşur. */
export const canInvite = (plan: Plan) => plan === 'premium';
