// Ofisler arası portföy ağı için sunucu çağrıları. Hepsi veritabanındaki kontrollü fonksiyonlardan geçer;
// başka ofisin ilan tablosu doğrudan okunamaz, yalnızca paylaşılan ilan bilgisi gelir.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { canUse } from '../lib/plan';
import { addBlocked, BLOCK_KEY, removeBlocked, withoutBlocked, type BlockedOffice } from '../lib/networkBlock';
import {
  rowToNetworkListing, rowToNetworkOffice, rowToNetworkRequest,
  type NetworkListing, type NetworkOffice, type NetworkRequest, type RequestStatus,
} from '../lib/network';
import { supabase, trError } from '../lib/supabase';
import { useStore } from './Store';

export interface NetworkSettings {
  optin: boolean;
  tel: string;
}

type Rows = Record<string, unknown>[];

const need = () => {
  if (!supabase) throw new Error('Portföy ağı için ofis hesabıyla giriş yapın.');
  return supabase;
};

export async function loadNetworkSettings(officeId: string): Promise<NetworkSettings | null> {
  const sb = need();
  const { data, error } = await sb.from('offices').select('network_optin, network_tel').eq('id', officeId).maybeSingle();
  if (error || !data) return null; // sütun yoksa (eski şema) ağ kapalı sayılır
  return { optin: !!data.network_optin, tel: String(data.network_tel ?? '') };
}

export async function setNetwork(optin: boolean, tel: string): Promise<void> {
  const { error } = await need().rpc('set_network', { p_optin: optin, p_tel: tel.trim().slice(0, 40) });
  if (error) throw new Error(trError(error));
}

/** Onay değişince ilan formu ve Panel'deki soru aynı değeri görsün. */
export function noteOptin(officeId: string, optin: boolean) {
  optinCache.set(officeId, optin);
  optinSubs.forEach((f) => f());
}

// Ofisin ağ onayı; ilan formu ve Panel aynı değeri okur, onay değişince hepsi güncellenir.
const optinCache = new Map<string, boolean>();
const optinSubs = new Set<() => void>();

/** Ofis ağa onay vermiş mi? Bilinmiyorsa null. Ağ bu ofiste kullanılamıyorsa false. */
export function useNetworkOptin(): boolean | null {
  const { me, plan } = useStore();
  const officeId = me?.officeId ?? '';
  const allowed = !!supabase && !!me && canUse('network', plan);
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    optinSubs.add(f);
    return () => { optinSubs.delete(f); };
  }, []);
  useEffect(() => {
    if (!allowed || !officeId) return;
    if (optinCache.has(officeId)) return;
    let live = true;
    loadNetworkSettings(officeId)
      .then((s) => {
        optinCache.set(officeId, !!s?.optin);
        if (live) bump((n) => n + 1);
      })
      .catch(() => {});
    return () => { live = false; };
  }, [allowed, officeId]);
  if (!allowed) return false;
  return optinCache.has(officeId) ? optinCache.get(officeId)! : null;
}

export async function loadNetwork(): Promise<{ listings: NetworkListing[]; offices: NetworkOffice[]; requests: NetworkRequest[] }> {
  const sb = need();
  const [l, o, r] = await Promise.all([sb.rpc('network_listings'), sb.rpc('network_offices'), sb.rpc('my_network_requests')]);
  const err = l.error || o.error || r.error;
  if (err) throw new Error(trError(err));
  return {
    listings: ((l.data ?? []) as Rows).map(rowToNetworkListing),
    offices: ((o.data ?? []) as Rows).map(rowToNetworkOffice),
    requests: ((r.data ?? []) as Rows).map(rowToNetworkRequest),
  };
}

export async function sendRequest(listingId: string, share: number, message: string): Promise<void> {
  const { error } = await need().rpc('network_request', { p_listing: listingId, p_share: share, p_message: message.trim().slice(0, 500) });
  if (error) throw new Error(trError(error));
}

export async function answerRequest(id: string, status: Exclude<RequestStatus, 'Bekliyor'>, reply = ''): Promise<void> {
  const { error } = await need().rpc('network_answer', { p_id: id, p_status: status, p_reply: reply.trim().slice(0, 500) });
  if (error) throw new Error(trError(error));
}

// Bu cihazda engellenen ofisler; bütün ağ ekranları aynı listeyi paylaşır.
let blockedCache: BlockedOffice[] | null = null;
const blockSubs = new Set<(b: BlockedOffice[]) => void>();
async function readBlocked(): Promise<BlockedOffice[]> {
  if (blockedCache) return blockedCache;
  try { blockedCache = JSON.parse((await AsyncStorage.getItem(BLOCK_KEY)) || '[]') as BlockedOffice[]; } catch { blockedCache = []; }
  return blockedCache;
}
function writeBlocked(next: BlockedOffice[]) {
  blockedCache = next;
  AsyncStorage.setItem(BLOCK_KEY, JSON.stringify(next)).catch(() => {});
  blockSubs.forEach((f) => f(next));
}

/** Engellenen ofisler ve engelleme / engeli kaldırma. */
export function useBlockedOffices() {
  const [blocked, setBlocked] = useState<BlockedOffice[]>(blockedCache ?? []);
  useEffect(() => {
    let live = true;
    readBlocked().then((b) => live && setBlocked(b));
    blockSubs.add(setBlocked);
    return () => { live = false; blockSubs.delete(setBlocked); };
  }, []);
  const block = useCallback(async (b: BlockedOffice) => writeBlocked(addBlocked(await readBlocked(), b)), []);
  const unblock = useCallback(async (id: string) => writeBlocked(removeBlocked(await readBlocked(), id)), []);
  return { blocked, block, unblock };
}

/** Ağ ekranları için: ayar, ağdaki ilanlar, onay veren ofisler ve talepler. Engellenen ofisler çıkarılır. */
export function useNetwork() {
  const { me, plan } = useStore();
  const allowed = !!supabase && !!me && canUse('network', plan);
  const [settings, setSettings] = useState<NetworkSettings | null>(null);
  const [listings, setListings] = useState<NetworkListing[]>([]);
  const [offices, setOffices] = useState<NetworkOffice[]>([]);
  const [requests, setRequests] = useState<NetworkRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!allowed || !me) return;
    setLoading(true);
    setError('');
    try {
      const s = await loadNetworkSettings(me.officeId);
      setSettings(s);
      noteOptin(me.officeId, !!s?.optin);
      if (s?.optin) {
        const d = await loadNetwork();
        setListings(d.listings);
        setOffices(d.offices);
        setRequests(d.requests);
      } else {
        setListings([]);
        setOffices([]);
        setRequests([]);
      }
    } catch (e) {
      setError(trError(e));
    } finally {
      setLoading(false);
    }
  }, [allowed, me]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const { blocked } = useBlockedOffices();
  const shown = useMemo(() => withoutBlocked({ listings, offices, requests }, blocked), [listings, offices, requests, blocked]);
  return { allowed, settings, ...shown, loading, error, refresh };
}
