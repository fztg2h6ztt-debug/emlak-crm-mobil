// Yönetici ekranı (yalnızca uygulamanın sahibi için). Veriyi sunucudaki admin_overview() verir; o işlev yalnızca
// app_admins tablosundaki hesaba yanıt döndürür (bkz. supabase/migrations/20261218_yonetici_ekrani.sql).
// Buradaki kod yalnızca gösterim içindir, erişimi korumaz. Ekran Salih'e özel olduğu için metinler Türkçedir.
import { supabase } from './supabase';

export type AdminMember = { name: string; email: string | null; role: string };
export type AdminOffice = {
  id: string;
  name: string;
  createdAt: string;
  plan: string;
  planUntil: string | null;
  ownerEmail: string | null;
  mine: boolean;
  members: number;
  listings: number;
  clients: number;
  lastSignIn: string | null;
  lastRecord: string | null;
  team: AdminMember[];
};
export type LooseUser = { email: string | null; createdAt: string; lastSignIn: string | null };
export type AdminOverview = { generatedAt: string; offices: AdminOffice[]; looseUsers: LooseUser[] };

/** Ofisin durumu: yarım (içinde kimse yok), boş (kimse kayıt girmemiş), kullanıyor. */
export type OfficeState = 'yarim' | 'bos' | 'aktif';
export const officeState = (o: AdminOffice): OfficeState => (o.members === 0 ? 'yarim' : o.listings + o.clients === 0 ? 'bos' : 'aktif');
export const STATE_LABEL: Record<OfficeState, string> = { yarim: 'Yarım kayıt', bos: 'Henüz kayıt yok', aktif: 'Kullanıyor' };

const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0);
const str = (v: unknown) => (typeof v === 'string' && v ? v : null);

/** Sunucudan gelen JSON'u ekranın kullandığı biçime çevirir. Beklenmeyen ya da boş yanıt null olur. */
export function parseOverview(raw: unknown): AdminOverview | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.offices)) return null;
  const offices: AdminOffice[] = r.offices.map((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    return {
      id: String(o.id ?? ''),
      name: String(o.name ?? ''),
      createdAt: String(o.created_at ?? ''),
      plan: String(o.plan ?? 'free'),
      planUntil: str(o.plan_until),
      ownerEmail: str(o.owner_email),
      mine: o.mine === true,
      members: num(o.members),
      listings: num(o.listings),
      clients: num(o.clients),
      lastSignIn: str(o.last_sign_in),
      lastRecord: str(o.last_record),
      team: Array.isArray(o.team)
        ? o.team.map((m) => {
            const t = (m ?? {}) as Record<string, unknown>;
            return { name: String(t.name ?? ''), email: str(t.email), role: String(t.role ?? '') };
          })
        : [],
    };
  });
  const looseUsers: LooseUser[] = (Array.isArray(r.loose_users) ? r.loose_users : []).map((x) => {
    const u = (x ?? {}) as Record<string, unknown>;
    return { email: str(u.email), createdAt: String(u.created_at ?? ''), lastSignIn: str(u.last_sign_in) };
  });
  return { generatedAt: String(r.generated_at ?? ''), offices, looseUsers };
}

/** Üstteki toplamlar. Yöneticinin kendi ofisleri sayılmaz (gerçek kullanıcıları görmek için). */
export function adminTotals(d: AdminOverview) {
  const others = d.offices.filter((o) => !o.mine);
  const by = (s: OfficeState) => others.filter((o) => officeState(o) === s).length;
  return {
    offices: others.length,
    active: by('aktif'),
    empty: by('bos'),
    half: by('yarim'),
    people: others.reduce((a, o) => a + o.members, 0),
    listings: others.reduce((a, o) => a + o.listings, 0),
    clients: others.reduce((a, o) => a + o.clients, 0),
    loose: d.looseUsers.length,
  };
}

/** Son kaydı olanlar ya da son girenler üstte; en yeni ofis önce. */
export function sortOffices(list: AdminOffice[], by: 'yeni' | 'son-giris' | 'kayit'): AdminOffice[] {
  const t = (s: string | null) => (s ? Date.parse(s) || 0 : 0);
  const key = (o: AdminOffice) =>
    by === 'son-giris' ? t(o.lastSignIn) : by === 'kayit' ? o.listings + o.clients : t(o.createdAt);
  return [...list].sort((a, b) => key(b) - key(a) || t(b.createdAt) - t(a.createdAt));
}

/** 17.12.2026 14:05 biçiminde, Türkiye saatiyle. */
export function adminDate(s: string | null, time = false): string {
  if (!s) return '—';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('tr-TR', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...(time ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

/** Giriş yapan hesap yönetici mi? Sunucu yalnızca evet/hayır söyler; hata ya da bulut yoksa hayır. */
export async function amIAdmin(): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('am_i_admin');
  return !error && data === true;
}

/** Yönetici özeti. Yönetici değilse sunucu boş döner ve sonuç null olur. */
export async function fetchOverview(): Promise<AdminOverview | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('admin_overview');
  if (error) throw new Error(error.message);
  return parseOverview(data);
}

/** Şikayet ya da hak sahibi bildirimiyle ilanı kaldırma sonucu. */
export type TakedownResult = { found: boolean; title?: string; photosRemoved?: number };

/** Şikayet e-postasındaki "İlan: başlık (kimlik)" satırından kimliği çıkarır; düz kimlik de kabul edilir. */
export function takedownId(raw: string): string {
  const s = raw.trim();
  const m = s.match(/\(([^()\s]+)\)\s*$/);
  return (m ? m[1] : s).trim();
}

/**
 * İlanı ofis ağından çıkarır, istenirse fotoğraflarını kayıttan kaldırır; işlem sunucuda kayıt altına alınır
 * (admin_takedown_listing, supabase/migrations/20261219b_icerik_kaldirma.sql). Sunucuda işlev yoksa anlaşılır hata verir.
 */
export async function takedownListing(listingId: string, reason: string, photos: boolean): Promise<TakedownResult> {
  if (!supabase) throw new Error('Sunucu bağlantısı yok.');
  const { data, error } = await supabase.rpc('admin_takedown_listing', { p_listing: listingId, p_reason: reason, p_photos: photos });
  if (error) {
    if (/admin_takedown_listing|function .* does not exist|PGRST202/i.test(`${error.code ?? ''} ${error.message}`)) throw new Error('Kaldırma işlevi sunucuda henüz kurulmadı.');
    throw new Error(error.message);
  }
  const r = (data ?? {}) as Record<string, unknown>;
  return { found: r.found === true, title: typeof r.title === 'string' ? r.title : undefined, photosRemoved: typeof r.photos_removed === 'number' ? r.photos_removed : undefined };
}
