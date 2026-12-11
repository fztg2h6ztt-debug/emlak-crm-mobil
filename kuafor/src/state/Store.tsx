import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { sampleState } from '../data/sample';
import type { Appt, Block, DayHours, Service, Settings, State, Status } from '../data/types';
import { uid } from '../lib/format';
import { freeSlots, toMin, toTime } from '../lib/slots';

/** Deneme sürümü: veritabanı yok, her şey bu telefonda saklanır. */
const KEY = 'fg-hair/state/v1';

export type NewRequest = { date: string; start: string; serviceId: string; name: string; phone: string; note?: string };

interface Store {
  ready: boolean;
  state: State;
  /** Müşteri talebi. Saat bu arada dolduysa null döner. */
  request: (r: NewRequest) => Appt | null;
  setStatus: (id: string, status: Status) => void;
  markReminded: (id: string) => void;
  addBlock: (b: Omit<Block, 'id'>) => void;
  removeBlock: (id: string) => void;
  setHours: (weekday: number, patch: Partial<DayHours>) => void;
  setSettings: (patch: Partial<Settings>) => void;
  setService: (id: string, patch: Partial<Service>) => void;
  reset: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(() => sampleState());
  const [ready, setReady] = useState(false);
  const ref = useRef(state);
  ref.current = state;

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        const saved = raw ? (JSON.parse(raw) as State) : null;
        if (saved?.v === 1) setState(saved);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [state, ready]);

  const update = useCallback((f: (s: State) => State) => setState((s) => f(s)), []);
  const patchAppt = (id: string, f: (a: Appt) => Appt) => update((s) => ({ ...s, appts: s.appts.map((a) => (a.id === id ? f(a) : a)) }));

  const request = useCallback((r: NewRequest) => {
    const s = ref.current;
    const svc = s.services.find((x) => x.id === r.serviceId);
    if (!svc || !freeSlots(s, r.date, svc.minutes).includes(r.start)) return null;
    const appt: Appt = {
      id: uid(), date: r.date, start: r.start, end: toTime(toMin(r.start) + svc.minutes), serviceId: r.serviceId,
      name: r.name.trim(), phone: r.phone.trim(), note: r.note?.trim() || undefined,
      status: s.settings.autoApprove ? 'onay' : 'talep', createdAt: Date.now(),
    };
    const next = { ...s, appts: [...s.appts, appt], me: { name: appt.name, phone: appt.phone } };
    ref.current = next;
    setState(next);
    return appt;
  }, []);

  const value = useMemo<Store>(() => ({
    ready,
    state,
    request,
    setStatus: (id, status) => patchAppt(id, (a) => ({ ...a, status, answeredAt: status === 'geliyor' || status === 'iptal' ? Date.now() : a.answeredAt })),
    markReminded: (id) => patchAppt(id, (a) => ({ ...a, remindedAt: Date.now(), status: a.status === 'onay' ? 'hatirlatildi' : a.status })),
    addBlock: (b) => update((s) => ({ ...s, blocks: [...s.blocks, { ...b, id: uid() }] })),
    removeBlock: (id) => update((s) => ({ ...s, blocks: s.blocks.filter((b) => b.id !== id) })),
    setHours: (w, p) => update((s) => ({ ...s, hours: s.hours.map((h, i) => (i === w ? { ...h, ...p } : h)) })),
    setSettings: (p) => update((s) => ({ ...s, settings: { ...s.settings, ...p } })),
    setService: (id, p) => update((s) => ({ ...s, services: s.services.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
    reset: () => update(() => sampleState()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [ready, state, request, update]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider yok');
  return s;
}

/** Ekranın saati: 30 saniyede bir yenilenir, böylece boş saatler ve hatırlatmalar kendiliğinden güncellenir. */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
