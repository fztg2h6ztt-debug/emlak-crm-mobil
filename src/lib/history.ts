// Alan bazında değişiklik geçmişi: bir ilan ya da müşteride kim, ne zaman, hangi bilgiyi neden neye değiştirdi.
// Kayıtları sunucudaki tetikleyici yazar (supabase/migrations/20261219_degisiklik_gecmisi.sql); uygulama yalnızca okur.
// Herkes yalnızca kendi ofisinin geçmişini görür (RLS). Tablo henüz kurulmadıysa ekran bunu açıkça söyler.
import { fdate, ymd } from './format';
import { tx } from './i18n';
import { supabase } from './supabase';

export type HistoryTable = 'listings' | 'clients';
export type FieldChange = { field: string; label: string; old: string; new: string };
export type HistoryEntry = { id: string; op: 'insert' | 'update' | 'delete'; at: string; by: string; label: string; changes: FieldChange[] };
export type HistoryResult =
  | { state: 'ok'; entries: HistoryEntry[] }
  | { state: 'kapali' } // sunucuda geçmiş tablosu henüz kurulmadı
  | { state: 'cevrimdisi' }
  | { state: 'hata'; message: string };

/** Ekranda gösterilen alan adları. Listede olmayan alan veritabanındaki adıyla gösterilir. */
const LABELS: Record<string, string> = {
  title: 'Başlık', deal: 'İşlem', type: 'Tür', price: 'Fiyat', currency: 'Para birimi', gross: 'Brüt m²', net: 'Net m²', rooms: 'Oda',
  floor: 'Kat', age: 'Bina yaşı', heat: 'Isınma', city: 'İl', district: 'İlçe', hood: 'Mahalle', owner: 'Mal sahibi', owner_tel: 'Mal sahibi telefonu',
  status: 'Durum', descr: 'Açıklama', photos: 'Fotoğraflar', closed_at: 'Kapanış tarihi', closed_price: 'Kapanış fiyatı', buyer_id: 'Alıcı',
  commission: 'Komisyon', commission_paid: 'Komisyon tahsil edildi', auth_until: 'Yetki bitişi', sahibinden: 'sahibinden bağlantısı', offers: 'Teklifler',
  report_sent: 'Mal sahibi raporu', network: 'Ofis ağında', ada: 'Ada', parsel: 'Parsel', lat: 'Konum', lng: 'Konum', features: 'Özellikler',
  panoramas: '360° fotoğraflar', tour_url: '3D tur', name: 'Ad soyad', tel: 'Telefon', kind: 'Müşteri türü', bud_min: 'En düşük bütçe',
  bud_max: 'En yüksek bütçe', note: 'Not', created: 'Kayıt tarihi', last: 'Son görüşme', notes: 'Görüşme notları',
};
/** Geçmişte gösterilmeyen alanlar: kapak fotoğrafı fotoğraf listesinden gelir, konumun ikinci yarısı ilkiyle birlikte gösterilir. */
const HIDDEN = new Set(['photo', 'lng', 'created_by', 'updated_at', 'office_id', 'id']);
const MONEY = new Set(['price', 'closed_price', 'commission', 'bud_min', 'bud_max']);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_TEXT = 140;

const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Bir değeri kısa, okunur metne çevirir. Boş değer "boş" olarak gösterilir. */
export function showValue(field: string, v: unknown, row?: Record<string, unknown>): string {
  if (v == null || v === '' || (Array.isArray(v) && v.length === 0)) return tx('boş');
  if (typeof v === 'boolean') return v ? tx('Evet') : tx('Hayır');
  if (field === 'lat' && row) return `${v}, ${row.lng ?? ''}`.replace(/, $/, '');
  if (typeof v === 'number') return MONEY.has(field) ? thousands(v) : String(v);
  if (Array.isArray(v)) {
    if (field === 'photos') return tx('{0} fotoğraf', { 0: v.length });
    if (field === 'panoramas') return tx('{0} fotoğraf', { 0: v.length });
    if (field === 'offers') return tx('{0} teklif', { 0: v.length });
    if (field === 'notes') return tx('{0} not', { 0: v.length });
    if (v.every((x) => typeof x === 'string')) return clip(v.join(', '));
    return tx('{0} kayıt', { 0: v.length });
  }
  if (typeof v === 'object') return clip(JSON.stringify(v));
  const s = String(v);
  if (DATE.test(s)) return fdate(s) + ' ' + s.slice(0, 4);
  return clip(s);
}
const clip = (s: string) => (s.length > MAX_TEXT ? s.slice(0, MAX_TEXT - 1) + '…' : s);

export const fieldLabel = (f: string) => (LABELS[f] ? tx(LABELS[f]) : f);

/** Sunucudan gelen "changes" sütununu ekranın satırlarına çevirir. */
export function parseChanges(op: string, raw: unknown): FieldChange[] {
  if (op !== 'update' || !raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
  const r = raw as Record<string, unknown>;
  const olds: Record<string, unknown> = {}, news: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(r)) {
    const c = (v ?? {}) as Record<string, unknown>;
    olds[k] = c.old;
    news[k] = c.new;
  }
  const out: FieldChange[] = [];
  for (const k of Object.keys(r)) {
    if (HIDDEN.has(k)) continue;
    // Yalnızca boylam değiştiyse konum yine de gösterilir.
    out.push({ field: k, label: fieldLabel(k), old: showValue(k, olds[k], olds), new: showValue(k, news[k], news) });
  }
  if (!('lat' in r) && 'lng' in r) out.push({ field: 'lat', label: fieldLabel('lat'), old: showValue('lng', olds.lng), new: showValue('lng', news.lng) });
  return out.sort((a, b) => order(a.field) - order(b.field));
}
const KEYS = Object.keys(LABELS);
const order = (f: string) => (KEYS.indexOf(f) < 0 ? KEYS.length : KEYS.indexOf(f));

/** Kişi adı: ofis üyesiyse adı, hesabı silinmişse "Eski üye", sunucunun kendisiyse "Sistem". */
export function whoName(userId: unknown, names: Record<string, string>): string {
  if (!userId) return tx('Sistem');
  return names[String(userId)] || tx('Eski üye');
}

/** Zaman damgası: "17 Aralık 2026, 14:05" (cihazın saatine göre). */
export function whenText(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${fdate(ymd(d))} ${d.getFullYear()}, ${hm}`;
}

export function parseEntries(rows: unknown[], names: Record<string, string>): HistoryEntry[] {
  return rows
    .map((x) => (x ?? {}) as Record<string, unknown>)
    .filter((r) => r.op === 'insert' || r.op === 'update' || r.op === 'delete')
    .map((r) => ({
      id: String(r.id ?? ''),
      op: r.op as HistoryEntry['op'],
      at: String(r.at ?? ''),
      by: whoName(r.user_id, names),
      label: String(r.label ?? ''),
      changes: parseChanges(String(r.op), r.changes),
    }))
    // Yalnızca gizli alanlar (ör. kapak fotoğrafı) değiştiyse satır gösterilmez.
    .filter((e) => e.op !== 'update' || e.changes.length > 0);
}

/** Hata, tablonun henüz kurulmadığını mı söylüyor? */
export const isMissingTable = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === '42P01' || e.code === 'PGRST205' || /change_log/.test(e.message ?? '') && /not find|does not exist/i.test(e.message ?? ''));

const isNetwork = (e: { message?: string } | null) => !!e && /fetch|network|internet|timed? ?out/i.test(e.message ?? '');

/** Bir kaydın geçmişi, en yenisi önce. */
export async function fetchHistory(table: HistoryTable, id: string, names: Record<string, string>, limit = 100): Promise<HistoryResult> {
  if (!supabase) return { state: 'kapali' };
  try {
    const { data, error } = await supabase
      .from('change_log')
      .select('id, op, changes, label, user_id, at')
      .eq('tbl', table)
      .eq('record_id', id)
      .order('at', { ascending: false })
      .limit(limit);
    if (error) {
      if (isMissingTable(error)) return { state: 'kapali' };
      if (isNetwork(error)) return { state: 'cevrimdisi' };
      return { state: 'hata', message: error.message };
    }
    return { state: 'ok', entries: parseEntries(data ?? [], names) };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return isNetwork({ message }) ? { state: 'cevrimdisi' } : { state: 'hata', message };
  }
}
