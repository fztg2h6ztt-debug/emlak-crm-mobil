import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';

import { emptyState, sampleState } from '../data/sample';
import type { Appointment, Client, CrmState, Listing, Office } from '../data/types';
import { fdate, today, uid } from '../lib/format';

export type Action =
  | { type: 'hydrate'; state: CrmState }
  | { type: 'saveListing'; listing: Listing }
  | { type: 'deleteListing'; id: string }
  | { type: 'saveClient'; client: Client }
  | { type: 'deleteClient'; id: string }
  | { type: 'saveAppt'; appt: Appointment }
  | { type: 'deleteAppt'; id: string }
  | { type: 'toggleAppt'; id: string }
  | { type: 'called'; id: string }
  | { type: 'addTask'; text: string; due: string }
  | { type: 'toggleTask'; id: string }
  | { type: 'deleteTask'; id: string }
  | { type: 'setOffice'; office: Office }
  | { type: 'loadSample' }
  | { type: 'clearAll' }
  | { type: 'import'; state: CrmState };

const STORAGE_KEY = 'emlak-crm/state/v1';
const LOG_MAX = 50;

const withLog = (s: CrmState, text: string): CrmState => ({ ...s, log: [{ t: Date.now(), text }, ...s.log].slice(0, LOG_MAX) });
const upsert = <T extends { id: string }>(arr: T[], item: T) => (arr.some((x) => x.id === item.id) ? arr.map((x) => (x.id === item.id ? item : x)) : [item, ...arr]);

export function reducer(s: CrmState, a: Action): CrmState {
  switch (a.type) {
    case 'hydrate':
      return a.state;
    case 'saveListing': {
      const isNew = !s.listings.some((l) => l.id === a.listing.id);
      return withLog({ ...s, listings: upsert(s.listings, a.listing) }, `${isNew ? 'Yeni portföy' : 'Portföy güncellendi'}: ${a.listing.title}`);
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
    case 'addTask':
      return withLog({ ...s, tasks: [...s.tasks, { id: uid(), text: a.text, due: a.due, done: false }] }, `Görev eklendi: ${a.text}`);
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
      log: Array.isArray(o.log) ? o.log : [],
      sample: false,
    };
  } catch {
    return null;
  }
}

interface Ctx {
  state: CrmState;
  dispatch: (a: Action) => void;
  ready: boolean;
}
const StoreCtx = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => sampleState());
  const [ready, setReady] = useState(false);
  const hydrated = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        const saved = raw ? parseBackup(raw) : null;
        if (saved) dispatch({ type: 'hydrate', state: { ...saved, sample: JSON.parse(raw!).sample === true } });
      })
      .catch(() => {})
      .finally(() => {
        hydrated.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state]);

  const value = useMemo(() => ({ state, dispatch, ready }), [state, ready]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore, StoreProvider içinde kullanılmalı');
  return c;
}
