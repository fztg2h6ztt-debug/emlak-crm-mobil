import AsyncStorage from '@react-native-async-storage/async-storage';
import type { RealtimeChannel, Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import { BRAND } from '../brand';
import { CLOUD } from '../config';
import { emptyState, sampleState } from '../data/sample';
import type { Appointment, Client, ClientNote, CrmState, Listing, LogEntry, Offer, Office } from '../data/types';
import { fdate, money, today, uid } from '../lib/format';
import { cleanNotes, cleanOffers, fromRow, rowToLog, sameRecord, type Row, type Table } from '../lib/rows';
import { isNetworkError, supabase, trError } from '../lib/supabase';
import { inFreePeriod, planOf, type Plan } from '../lib/plan';
import { fetchAll, loadLogo, loadMembers, loadMembership, push, removeLogo, uploadLogo, uploadPhoto, type Me, type Member } from './cloud';
import { cacheText, describeRebase, pendingCount, pendingOf, readCache, rebase, restoreSynced } from './outbox';
import { diff, isEmpty, markSynced, snapshot, TABLES, type Synced } from './sync';

export type Action =
  | { type: 'hydrate'; state: CrmState }
  | { type: 'saveListing'; listing: Listing }
  | { type: 'deleteListing'; id: string }
  /** Adresten bulunan konum; yalnızca ilanın konumu hâlâ boşsa yazılır. */
  | { type: 'setListingPos'; id: string; lat: number; lng: number }
  | { type: 'saveClient'; client: Client }
  | { type: 'deleteClient'; id: string }
  | { type: 'saveAppt'; appt: Appointment }
  | { type: 'deleteAppt'; id: string }
  | { type: 'toggleAppt'; id: string }
  | { type: 'called'; id: string }
  | { type: 'addNote'; clientId: string; note: ClientNote }
  | { type: 'deleteNote'; clientId: string; noteId: string }
  | { type: 'offerSent'; clientName: string; listingTitle: string }
  | { type: 'addOffer'; listingId: string; offer: Offer }
  | { type: 'deleteOffer'; listingId: string; offerId: string }
  | { type: 'reportSent'; listingId: string }
  | { type: 'setNetwork'; listingId: string; on: boolean }
  | { type: 'addTask'; text: string; due: string; to?: string; toName?: string }
  | { type: 'assignTask'; id: string; to?: string; toName?: string }
  | { type: 'toggleTask'; id: string }
  | { type: 'deleteTask'; id: string }
  | { type: 'setOffice'; office: Office }
  | { type: 'loadSample' }
  | { type: 'clearAll' }
  | { type: 'import'; state: CrmState }
  | { type: 'merge'; state: CrmState }
  // Sunucudan gelen değişiklikler: bunlar geri gönderilmez.
  | { type: 'remoteUpsert'; table: Table; row: { id: string } }
  | { type: 'remoteDelete'; table: Table; id: string }
  | { type: 'remoteLog'; entry: LogEntry }
  | { type: 'remoteOffice'; name: string; tel: string };

// Firmaya özel sürüm aynı alan adında yayınlanınca kayıtlar karışmasın diye ayrı anahtar.
const LOCAL_KEY = BRAND.id ? `emlak-crm/${BRAND.id}/state/v1` : 'emlak-crm/state/v1';
const officeKey = (id: string) => `emlak-crm/office/${id}/v1`;
const meKeyOf = (userId: string) => `emlak-crm/me/${userId}/v1`;
const LOG_MAX = 50;

const withLog = (s: CrmState, text: string): CrmState => ({
  ...s,
  log: [{ id: uid(), t: Date.now(), text, ...(s.office.agent ? { by: s.office.agent } : {}) }, ...s.log].slice(0, LOG_MAX),
});
const upsert = <T extends { id: string }>(arr: T[], item: T) => (arr.some((x) => x.id === item.id) ? arr.map((x) => (x.id === item.id ? item : x)) : [item, ...arr]);

export function reducer(s: CrmState, a: Action): CrmState {
  switch (a.type) {
    case 'hydrate':
      return a.state;
    case 'saveListing': {
      const isNew = !s.listings.some((l) => l.id === a.listing.id);
      return withLog({ ...s, listings: upsert(s.listings, a.listing) }, `${isNew ? 'Yeni portföy' : 'Portföy güncellendi'}: ${a.listing.title}`);
    }
    case 'setListingPos': {
      const l = s.listings.find((x) => x.id === a.id);
      if (!l || (l.lat != null && l.lng != null)) return s;
      return { ...s, listings: s.listings.map((x) => (x.id === a.id ? { ...x, lat: a.lat, lng: a.lng } : x)) };
    }
    case 'deleteListing': {
      const l = s.listings.find((x) => x.id === a.id);
      // Silinen ilana bağlı randevular kalır; yalnızca bağlantı kopar.
      return withLog(
        { ...s, listings: s.listings.filter((x) => x.id !== a.id), appts: s.appts.map((p) => (p.listingId === a.id ? { ...p, listingId: '' } : p)) },
        `Portföy silindi: ${l?.title ?? ''}`,
      );
    }
    case 'saveClient': {
      const isNew = !s.clients.some((c) => c.id === a.client.id);
      return withLog({ ...s, clients: upsert(s.clients, a.client) }, `${isNew ? 'Yeni müşteri' : 'Müşteri güncellendi'}: ${a.client.name}`);
    }
    case 'deleteClient': {
      const c = s.clients.find((x) => x.id === a.id);
      return withLog(
        { ...s, clients: s.clients.filter((x) => x.id !== a.id), appts: s.appts.map((p) => (p.clientId === a.id ? { ...p, clientId: '' } : p)) },
        `Müşteri silindi: ${c?.name ?? ''}`,
      );
    }
    case 'saveAppt': {
      const isNew = !s.appts.some((p) => p.id === a.appt.id);
      const c = s.clients.find((x) => x.id === a.appt.clientId);
      return withLog({ ...s, appts: upsert(s.appts, a.appt) }, `Randevu ${isNew ? 'eklendi' : 'güncellendi'}: ${fdate(a.appt.date)} ${a.appt.time}${c ? ' · ' + c.name : ''}`);
    }
    case 'deleteAppt':
      return { ...s, appts: s.appts.filter((p) => p.id !== a.id) };
    case 'toggleAppt': {
      const p = s.appts.find((x) => x.id === a.id);
      if (!p) return s;
      const done = !p.done;
      let next: CrmState = { ...s, appts: s.appts.map((x) => (x.id === a.id ? { ...x, done } : x)) };
      if (done) {
        const c = s.clients.find((x) => x.id === p.clientId);
        // Tamamlanan randevu, müşterinin son görüşme tarihini ileri taşır.
        if (c && p.date > c.last) next = { ...next, clients: next.clients.map((x) => (x.id === c.id ? { ...x, last: p.date } : x)) };
        next = withLog(next, `Randevu tamamlandı: ${p.kind}${c ? ' · ' + c.name : ''}`);
      }
      return next;
    }
    case 'called': {
      const c = s.clients.find((x) => x.id === a.id);
      if (!c) return s;
      return withLog({ ...s, clients: s.clients.map((x) => (x.id === a.id ? { ...x, last: today() } : x)) }, `Görüşüldü: ${c.name}`);
    }
    case 'addNote': {
      const c = s.clients.find((x) => x.id === a.clientId);
      if (!c) return s;
      const note: ClientNote = { ...a.note, ...(s.office.agent && !a.note.by ? { by: s.office.agent } : {}) };
      const notes = cleanNotes([note, ...(c.notes ?? [])]);
      // Gerçek bir görüşme (telefon, yüz yüze, WhatsApp) son görüşme tarihini ileri taşır.
      const last = note.kind !== 'Not' && note.date > (c.last || '') ? note.date : c.last;
      return withLog({ ...s, clients: s.clients.map((x) => (x.id === c.id ? { ...x, notes, last } : x)) }, `Görüşme notu: ${c.name}`);
    }
    case 'deleteNote': {
      const c = s.clients.find((x) => x.id === a.clientId);
      if (!c) return s;
      const notes = (c.notes ?? []).filter((n) => n.id !== a.noteId);
      return { ...s, clients: s.clients.map((x) => (x.id === c.id ? { ...x, notes: notes.length ? notes : undefined } : x)) };
    }
    case 'offerSent':
      return withLog(s, `Fırsat gönderildi: ${a.clientName} · ${a.listingTitle}`);
    case 'addOffer': {
      const l = s.listings.find((x) => x.id === a.listingId);
      if (!l) return s;
      const offers = cleanOffers([a.offer, ...(l.offers ?? [])]);
      return withLog(
        { ...s, listings: s.listings.map((x) => (x.id === l.id ? { ...x, offers: offers.length ? offers : undefined } : x)) },
        `Teklif: ${l.title} · ${money(a.offer.amount, a.offer.currency || l.currency)}`,
      );
    }
    case 'deleteOffer': {
      const l = s.listings.find((x) => x.id === a.listingId);
      if (!l) return s;
      const offers = (l.offers ?? []).filter((o) => o.id !== a.offerId);
      return { ...s, listings: s.listings.map((x) => (x.id === l.id ? { ...x, offers: offers.length ? offers : undefined } : x)) };
    }
    case 'reportSent': {
      const l = s.listings.find((x) => x.id === a.listingId);
      if (!l) return s;
      return withLog({ ...s, listings: s.listings.map((x) => (x.id === l.id ? { ...x, reportSent: today() } : x)) }, `Mal sahibi raporu gönderildi: ${l.title}`);
    }
    case 'setNetwork': {
      const l = s.listings.find((x) => x.id === a.listingId);
      if (!l) return s;
      return withLog(
        { ...s, listings: s.listings.map((x) => (x.id === l.id ? { ...x, network: a.on || undefined } : x)) },
        `${a.on ? 'Ofis ağında paylaşıldı' : 'Ofis ağından çıkarıldı'}: ${l.title}`,
      );
    }
    case 'addTask':
      return withLog(
        { ...s, tasks: [...s.tasks, { id: uid(), text: a.text, due: a.due, done: false, ...(a.to ? { to: a.to } : {}) }] },
        `Görev eklendi: ${a.text}${a.toName ? `, ${a.toName}` : ''}`,
      );
    case 'assignTask': {
      const t = s.tasks.find((x) => x.id === a.id);
      if (!t || t.to === a.to) return s;
      const next = { ...s, tasks: s.tasks.map((x) => (x.id === a.id ? { ...x, to: a.to } : x)) };
      return a.toName ? withLog(next, `Görev atandı: ${t.text}, ${a.toName}`) : next;
    }
    case 'toggleTask': {
      const t = s.tasks.find((x) => x.id === a.id);
      if (!t) return s;
      const next = { ...s, tasks: s.tasks.map((x) => (x.id === a.id ? { ...x, done: !x.done } : x)) };
      return t.done ? next : withLog(next, `Görev tamamlandı: ${t.text}`);
    }
    case 'deleteTask':
      return { ...s, tasks: s.tasks.filter((x) => x.id !== a.id) };
    case 'setOffice':
      return { ...s, office: a.office };
    case 'loadSample':
      return sampleState(new Date(), s.office);
    case 'clearAll':
      return withLog(emptyState(s.office), 'Tüm veriler silindi');
    case 'import':
      return withLog({ ...a.state, sample: false }, 'Yedek yüklendi');
    case 'merge': {
      // Var olan kayıtlara dokunmadan yalnızca yenileri ekler (ortak ofise aktarım için).
      const add = <T extends { id: string }>(cur: T[], inc: T[]) => {
        const ids = new Set(cur.map((x) => x.id));
        return [...inc.filter((x) => !ids.has(x.id)), ...cur];
      };
      return withLog(
        { ...s, listings: add(s.listings, a.state.listings), clients: add(s.clients, a.state.clients), appts: add(s.appts, a.state.appts), tasks: add(s.tasks, a.state.tasks) },
        `Kayıtlar aktarıldı: ${a.state.listings.length} ilan, ${a.state.clients.length} müşteri`,
      );
    }
    case 'remoteUpsert': {
      const cur = s[a.table] as { id: string }[];
      return { ...s, [a.table]: upsert(cur, a.row) };
    }
    case 'remoteDelete':
      return { ...s, [a.table]: (s[a.table] as { id: string }[]).filter((x) => x.id !== a.id) };
    case 'remoteLog':
      return s.log.some((e) => e.id === a.entry.id) ? s : { ...s, log: [a.entry, ...s.log].sort((x, y) => y.t - x.t).slice(0, LOG_MAX) };
    case 'remoteOffice':
      return { ...s, office: { ...s.office, name: a.name, tel: a.tel } };
  }
}

/** Yedek metnini doğrular; eksik alanları boşlarla tamamlar. Geçersizse null. */
export function parseBackup(text: string): CrmState | null {
  try {
    const o = JSON.parse(text);
    if (!o || !Array.isArray(o.listings) || !Array.isArray(o.clients)) return null;
    const base = emptyState();
    return {
      office: { ...base.office, ...(o.office ?? {}) },
      listings: o.listings,
      clients: o.clients,
      appts: Array.isArray(o.appts) ? o.appts : [],
      tasks: Array.isArray(o.tasks) ? o.tasks : [],
      // Eski sürümlerin hareket kayıtlarında kimlik yoktu.
      log: Array.isArray(o.log) ? o.log.map((e: LogEntry) => ({ ...e, id: e.id || uid() })) : [],
      sample: o.sample === true,
    };
  } catch {
    return null;
  }
}

export type Status = 'loading' | 'signedOut' | 'noOffice' | 'ready' | 'error';

interface Ctx {
  state: CrmState;
  dispatch: (a: Action) => void;
  ready: boolean;
  /** Ortak veritabanı kullanılıyor mu. */
  cloud: boolean;
  status: Status;
  me: Me | null;
  members: Member[];
  /** Kaydedilemeyen değişiklik varsa kullanıcıya gösterilecek açıklama. */
  syncError: string;
  /** Sunucuya ulaşılamıyor; telefondaki kopya gösteriliyor. */
  offline: boolean;
  /** Henüz sunucuya gitmemiş değişiklik sayısı (bu telefonda bekliyor). */
  pending: number;
  /** İnternetsizken yapılanlar kaydedildikten sonra gösterilecek bilgi (çakışmalar dahil). */
  syncNotice: string;
  clearSyncNotice: () => void;
  /** Bu telefonda, ortak ofise aktarılabilecek kayıtlar (örnek veriler hariç). */
  localData: CrmState | null;
  createOffice: (name: string, memberName: string, importLocal: boolean, networkOptin?: boolean) => Promise<void>;
  joinOffice: (code: string, memberName: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshMembers: () => Promise<void>;
  newJoinCode: () => Promise<void>;
  removeMember: (userId: string) => Promise<void>;
  /** Hesabı kalıcı olarak siler (mağazaların istediği uygulama içi silme). */
  deleteAccount: () => Promise<void>;
  uploadPhoto: (listingId: string, uri: string, mime?: string) => Promise<string>;
  /** Ücretsiz ya da Premium. Firmaya özel deneme sürümünde her şey açık. */
  plan: Plan;
  /** Ofis logosu (sunumlarda); yoksa boş. */
  logoUrl: string;
  setLogo: (uri: string, mime?: string) => Promise<void>;
  clearLogo: () => Promise<void>;
  retrySync: () => void;
  /** Açılışta sunucuya ulaşılamadıysa yeniden dener. */
  reconnect: () => void;
}
const StoreCtx = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => (CLOUD ? emptyState() : sampleState()));
  const [status, setStatus] = useState<Status>('loading');
  const [me, setMe] = useState<Me | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [syncError, setSyncError] = useState('');
  const [localData, setLocalData] = useState<CrmState | null>(null);
  const [tick, setTick] = useState(0);
  const [logoUrl, setLogoUrl] = useState('');
  const [offline, setOffline] = useState(false);
  const [pending, setPending] = useState(0);
  const [syncNotice, setSyncNotice] = useState('');

  const stateRef = useRef(state);
  stateRef.current = state;
  const meRef = useRef<Me | null>(null);
  meRef.current = me;
  const synced = useRef<Synced | null>(null);
  const hydrated = useRef(false);
  const running = useRef(false);
  const again = useRef(false);
  const channel = useRef<RealtimeChannel | null>(null);
  /** Bağlantı koptuysa göndermeden önce sunucudaki güncel hal çekilip birleştirilir. */
  const needsRebase = useRef(false);
  const sessionRef = useRef<Session | null>(null);
  const namesRef = useRef<Record<string, string>>({});
  namesRef.current = Object.fromEntries(members.map((m) => [m.userId, m.name]));

  // ------------------------------------------------ yalnızca bu telefonda
  useEffect(() => {
    if (CLOUD) return;
    AsyncStorage.getItem(LOCAL_KEY)
      .then((raw) => {
        const saved = raw ? parseBackup(raw) : null;
        if (saved) dispatch({ type: 'hydrate', state: saved });
      })
      .catch(() => {})
      .finally(() => {
        hydrated.current = true;
        setStatus('ready');
      });
  }, []);

  // ------------------------------------------------ ortak veritabanı
  const stopRealtime = () => {
    if (channel.current && supabase) supabase.removeChannel(channel.current);
    channel.current = null;
  };

  const startRealtime = useCallback((officeId: string) => {
    if (!supabase) return;
    stopRealtime();
    const ch = supabase.channel(`office-${officeId}`);
    for (const t of TABLES) {
      ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, (p) => {
        const sy = synced.current;
        if (!sy) return;
        if (p.eventType === 'DELETE') {
          const id = String((p.old as Row).id ?? '');
          if (!id) return;
          sy.rows[t].delete(id);
          dispatch({ type: 'remoteDelete', table: t, id });
          return;
        }
        const row = fromRow[t](p.new as Row);
        // Kendi gönderdiğimiz değişikliğin yankısı veya aynı içerik: dokunma.
        const known = sy.rows[t].get(row.id) as typeof row | undefined;
        const local = (stateRef.current[t] as { id: string }[]).find((x) => x.id === row.id) as typeof row | undefined;
        if ((known && sameRecord(t, known, row)) || (local && sameRecord(t, local, row))) {
          if (local) sy.rows[t].set(row.id, local);
          return;
        }
        sy.rows[t].set(row.id, row);
        dispatch({ type: 'remoteUpsert', table: t, row });
      });
    }
    ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'activity' }, (p) => {
      const e = rowToLog(p.new as Row, namesRef.current);
      synced.current?.log.add(e.id);
      dispatch({ type: 'remoteLog', entry: e });
    });
    ch.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'offices' }, (p) => {
      const r = p.new as Row;
      const name = String(r.name ?? ''), tel = String(r.tel ?? '');
      if (synced.current?.office) synced.current.office = { ...synced.current.office, name, tel };
      dispatch({ type: 'remoteOffice', name, tel });
      const pl = planOf(r);
      setMe((m) => (m ? { ...m, joinCode: String(r.join_code ?? m.joinCode), plan: pl.plan, planUntil: pl.until } : m));
    });
    ch.subscribe();
    channel.current = ch;
  }, []);

  /** Sunucudaki son hali yükler; yereldeki her şeyin yerine geçer. */
  const reload = useCallback(async (m: Me, officeName: string, officeTel: string) => {
    if (!supabase) return;
    const { state: s, members: mem } = await fetchAll(supabase, m, officeName, officeTel);
    synced.current = snapshot(s);
    setMembers(mem);
    dispatch({ type: 'hydrate', state: s });
  }, []);

  /**
   * Sunucudaki güncel hali çeker ve telefonda bekleyen değişiklikleri alan bazında onun üzerine uygular
   * (kurallar: state/outbox.ts). Bekleyen bir şey yoksa sonuç sunucudaki halin aynısıdır.
   */
  const resync = useCallback(async (m: Me, officeName: string, officeTel: string) => {
    if (!supabase) return;
    const { state: srv, members: mem } = await fetchAll(supabase, m, officeName, officeTel);
    setMembers(mem);
    const base = synced.current;
    if (!base) {
      synced.current = snapshot(srv);
      dispatch({ type: 'hydrate', state: srv });
      return;
    }
    const r = rebase(base, stateRef.current, srv);
    synced.current = r.synced;
    stateRef.current = r.state;
    dispatch({ type: 'hydrate', state: r.state });
    const note = describeRebase(r);
    if (note) setSyncNotice(note);
  }, []);

  const enterOffice = useCallback(
    async (session: Session) => {
      if (!supabase) return;
      const u = session.user;
      const meKey = meKeyOf(u.id);
      let got: Awaited<ReturnType<typeof loadMembership>>;
      try {
        got = await loadMembership(supabase, u.id, u.email ?? '');
        if (got) AsyncStorage.setItem(meKey, JSON.stringify(got)).catch(() => {});
        else AsyncStorage.removeItem(meKey).catch(() => {});
      } catch (e) {
        // İnternetsiz açılış: son bilinen üyelikle telefondaki kopyayı göster.
        const raw = isNetworkError(e) ? await AsyncStorage.getItem(meKey).catch(() => null) : null;
        if (!raw) throw e;
        got = JSON.parse(raw);
      }
      if (!got) {
        stopRealtime();
        synced.current = null;
        setMe(null);
        setStatus('noOffice');
        return;
      }
      setMe(got.me);
      // Önce telefondaki son kopyayı göster, sonra sunucudan tazele.
      // Kopyanın yanında, internetsizken yapılıp henüz gönderilmemiş değişiklikler de saklıdır.
      const raw = await AsyncStorage.getItem(officeKey(got.me.officeId)).catch(() => null);
      const cached = readCache(raw, parseBackup);
      if (cached) {
        // Sunucuyla birleştirilmeden gönderim yapılmasın.
        needsRebase.current = true;
        const s = { ...cached.state, office: { name: got.officeName, tel: got.officeTel, agent: got.me.name }, sample: false };
        synced.current = restoreSynced(s, cached.pending);
        stateRef.current = s;
        dispatch({ type: 'hydrate', state: s });
        setPending(pendingCount(cached.pending));
        setStatus('ready');
      } else {
        synced.current = null;
      }
      try {
        await resync(got.me, got.officeName, got.officeTel);
        needsRebase.current = false;
        setOffline(false);
        setSyncError('');
      } catch (e) {
        if (!cached || !isNetworkError(e)) throw e;
        // İnternet yok: telefondaki kopya gösterilir, bağlantı gelince birleştirilip gönderilir.
        needsRebase.current = true;
        setOffline(true);
      }
      startRealtime(got.me.officeId);
      setStatus('ready');
      loadLogo(supabase, got.me.officeId).then(setLogoUrl).catch(() => {});
    },
    [reload, startRealtime],
  );

  useEffect(() => {
    if (!supabase) return;
    const sb = supabase;
    // Yerelde kalmış kayıtları ortak ofise aktarma seçeneği için oku.
    AsyncStorage.getItem(LOCAL_KEY)
      .then((raw) => {
        const s = raw ? parseBackup(raw) : null;
        if (s && !s.sample && (s.listings.length || s.clients.length)) setLocalData(s);
      })
      .catch(() => {});

    // İlk çağrıda oturum yoksa da giriş ekranına geçilsin diye başlangıç değeri boş dizgi değil.
    let current: string | null = null;
    const handle = (session: Session | null) => {
      sessionRef.current = session;
      const key = session ? session.user.id : '';
      if (key === current) return;
      current = key;
      if (!session) {
        stopRealtime();
        needsRebase.current = false;
        setOffline(false);
        setPending(0);
        setSyncNotice('');
        synced.current = null;
        setMe(null);
        setMembers([]);
        dispatch({ type: 'hydrate', state: emptyState() });
        setStatus('signedOut');
        return;
      }
      setStatus('loading');
      enterOffice(session).catch((e) => {
        setSyncError(trError(e));
        setStatus('error');
      });
    };
    sb.auth.getSession().then(({ data }) => handle(data.session));
    const { data } = sb.auth.onAuthStateChange((_ev, session) => handle(session));
    return () => {
      data.subscription.unsubscribe();
      stopRealtime();
    };
  }, [enterOffice]);

  // Telefona kopya: yerel modda tek kayıt yeri, ortak modda hızlı açılış ve bağlantısız görüntüleme için.
  // Ortak modda gönderilmemiş değişiklikler de aynı kayda yazılır; uygulama internetsiz kapansa da kaybolmaz.
  const persist = useCallback(() => {
    const m = meRef.current, sy = synced.current;
    if (!m || !sy) return;
    const p = pendingOf(sy, stateRef.current);
    setPending(pendingCount(p));
    AsyncStorage.setItem(officeKey(m.officeId), cacheText(stateRef.current, p)).catch(() => {});
  }, []);

  // Değişiklikleri gönder: aynı anda tek gönderim; sırada değişiklik varsa ardından tekrar.
  const runSync = useCallback(async () => {
    const sb = supabase, m = meRef.current, sy = synced.current;
    if (!sb || !m || !sy) return;
    if (running.current) {
      again.current = true;
      return;
    }
    running.current = true;
    try {
      if (needsRebase.current) {
        // Bağlantı kopukken başkalarının yaptıkları kaçırılmış olabilir: önce güncel hal çekilip birleştirilir,
        // böylece bu telefondaki kayıt başkasının değiştirdiği alanların üzerine yazılmaz.
        const o = stateRef.current.office;
        await resync(m, o.name, o.tel);
        needsRebase.current = false;
        setOffline(false);
      }
      const cur = synced.current;
      for (let i = 0; cur && i < 5; i++) {
        again.current = false;
        const ops = diff(cur, stateRef.current);
        if (isEmpty(ops)) break;
        await push(sb, m, ops);
        markSynced(cur, ops);
        setOffline(false);
        setSyncError('');
        if (!again.current) break;
      }
      persist();
    } catch (e) {
      if (isNetworkError(e)) {
        needsRebase.current = true;
        setOffline(true);
        setSyncError('');
      } else {
        setSyncError(`Bir değişiklik kaydedilemedi (${trError(e)}). Ofisteki son hal yüklendi.`);
        const o = stateRef.current.office;
        await reload(m, o.name, o.tel).catch(() => {});
      }
    } finally {
      running.current = false;
    }
  }, [reload, resync, persist]);

  useEffect(() => {
    if (CLOUD && status === 'ready') runSync();
  }, [state, status, tick, runSync]);

  // Bağlantı gelmediyse 20 saniyede bir ve uygulama öne geldiğinde yeniden dene.
  useEffect(() => {
    if (!CLOUD || (!syncError && !offline)) return;
    const t = setInterval(() => setTick((x) => x + 1), 20000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setTick((x) => x + 1));
    // Web'de tarayıcı bağlantının geldiğini bildirir; beklemeden denenir.
    const w = Platform.OS === 'web' && typeof window !== 'undefined' ? window : null;
    const back = () => setTick((x) => x + 1);
    w?.addEventListener?.('online', back);
    return () => {
      clearInterval(t);
      sub.remove();
      w?.removeEventListener?.('online', back);
    };
  }, [syncError, offline]);

  useEffect(() => {
    if (!CLOUD) {
      if (hydrated.current) AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(state)).catch(() => {});
      return;
    }
    if (status === 'ready' && me) persist();
  }, [state, status, me, persist]);

  // ------------------------------------------------ ofis işlemleri
  const afterJoin = useCallback(
    async (importLocal: boolean) => {
      if (!supabase) return;
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      await enterOffice(data.session);
      if (importLocal && localData) {
        dispatch({ type: 'merge', state: localData });
        setLocalData(null);
        await AsyncStorage.removeItem(LOCAL_KEY).catch(() => {});
      }
    },
    [enterOffice, localData],
  );

  const createOffice = useCallback(
    async (name: string, memberName: string, importLocal: boolean, networkOptin = false) => {
      if (!supabase) return;
      const { error } = await supabase.rpc('create_office', { p_name: name, p_member_name: memberName });
      if (error) throw new Error(trError(error));
      // Kayıtta verilen ofisler arası paylaşım onayı. Kaydedilemezse ofis yine kurulur; onay Ayarlar'dan verilebilir.
      if (networkOptin) await supabase.rpc('set_network', { p_optin: true, p_tel: '' }).then(() => undefined, () => undefined);
      await afterJoin(importLocal);
    },
    [afterJoin],
  );

  const joinOffice = useCallback(
    async (code: string, memberName: string) => {
      if (!supabase) return;
      const { error } = await supabase.rpc('join_office', { p_code: code, p_member_name: memberName });
      if (error) throw new Error(trError(error));
      await afterJoin(false);
    },
    [afterJoin],
  );

  /** Çıkışta ofisin bu cihazdaki kopyası da silinir (başkası aynı cihazı kullanırsa görmesin). */
  const signOut = useCallback(async () => {
    const m = meRef.current;
    if (m) await AsyncStorage.multiRemove([officeKey(m.officeId), meKeyOf(m.userId)]).catch(() => {});
    if (!supabase) return;
    // İnternetsizken sunucuya ulaşılamaz; oturum yine de bu cihazda kapatılır.
    const r = await supabase.auth.signOut().catch((e) => ({ error: e }));
    if (r.error) await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
  }, []);

  const refreshMembers = useCallback(async () => {
    if (supabase) setMembers(await loadMembers(supabase));
  }, []);

  const newJoinCode = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.rpc('new_join_code');
    if (error) throw new Error(trError(error));
    setMe((m) => (m ? { ...m, joinCode: String(data) } : m));
  }, []);

  const removeMember = useCallback(
    async (userId: string) => {
      if (!supabase) return;
      const { error } = await supabase.from('members').delete().eq('user_id', userId);
      if (error) throw new Error(trError(error));
      await refreshMembers();
    },
    [refreshMembers],
  );

  const deleteAccount = useCallback(async () => {
    if (!supabase) return;
    const m = meRef.current;
    const alone = !!m && m.role === 'owner' && members.length <= 1;
    // Tek kişilik ofis tamamen silineceği için fotoğrafları da kaldırılır.
    if (m && alone) {
      const { data } = await supabase.storage.from('photos').list(m.officeId, { limit: 1000 });
      const paths = (data ?? []).map((f) => `${m.officeId}/${f.name}`);
      if (paths.length) await supabase.storage.from('photos').remove(paths);
    }
    const { error } = await supabase.rpc('delete_account');
    if (error) throw new Error(trError(error));
    if (m) {
      await AsyncStorage.multiRemove([officeKey(m.officeId), meKeyOf(m.userId)]).catch(() => {});
    }
    // Hesap silindikten sonra oturum her durumda kapanır. Çıkış çağrısı hata verirse (kullanıcı artık yok)
    // telefonda kayıtlı oturum elle silinir; ardından ekran giriş sayfasına döner.
    let outFailed = false;
    try {
      const { error: outErr } = await supabase.auth.signOut({ scope: 'local' });
      outFailed = !!outErr;
    } catch {
      outFailed = true;
    }
    if (outFailed) {
      const keys = await AsyncStorage.getAllKeys().catch(() => [] as readonly string[]);
      const auth = keys.filter((k: string) => k.startsWith('sb-') && k.endsWith('-auth-token'));
      if (auth.length) await AsyncStorage.multiRemove(auth).catch(() => {});
    }
    sessionRef.current = null;
    stopRealtime();
    synced.current = null;
    setMe(null);
    setMembers([]);
    dispatch({ type: 'hydrate', state: emptyState() });
    setStatus('signedOut');
  }, [members]);

  const upload = useCallback(async (listingId: string, uri: string, mime?: string) => {
    const m = meRef.current;
    if (!supabase || !m) return uri;
    return uploadPhoto(supabase, m.officeId, listingId, uri, mime);
  }, []);

  const setLogo = useCallback(async (uri: string, mime?: string) => {
    const m = meRef.current;
    if (!supabase || !m) return;
    setLogoUrl(await uploadLogo(supabase, m.officeId, uri, mime));
  }, []);

  const clearLogo = useCallback(async () => {
    const m = meRef.current;
    if (!supabase || !m) return;
    await removeLogo(supabase, m.officeId);
    setLogoUrl('');
  }, []);

  const plan: Plan = BRAND.demo || inFreePeriod() ? 'premium' : (me?.plan ?? 'free');

  const retrySync = useCallback(() => setTick((x) => x + 1), []);
  const clearSyncNotice = useCallback(() => setSyncNotice(''), []);

  const reconnect = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    setStatus('loading');
    enterOffice(session)
      .then(() => setSyncError(''))
      .catch((e) => {
        setSyncError(trError(e));
        setStatus('error');
      });
  }, [enterOffice]);

  const value = useMemo<Ctx>(
    () => ({
      state, dispatch, ready: status === 'ready', cloud: CLOUD, status, me, members, syncError, offline, pending, syncNotice, clearSyncNotice, localData,
      createOffice, joinOffice, signOut, refreshMembers, newJoinCode, removeMember, deleteAccount, uploadPhoto: upload, retrySync, reconnect,
      plan, logoUrl, setLogo, clearLogo,
    }),
    [state, status, me, members, syncError, offline, pending, syncNotice, clearSyncNotice, localData, createOffice, joinOffice, signOut, refreshMembers, newJoinCode, removeMember, deleteAccount, upload, retrySync, reconnect, plan, logoUrl, setLogo, clearLogo],
  );
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore, StoreProvider içinde kullanılmalı');
  return c;
}
