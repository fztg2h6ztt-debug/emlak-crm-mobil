// Fırsat bildirimlerinin "görüldü / gönderildi / gizlendi" işaretleri. Danışmana özel olduğu için telefonda tutulur.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useSyncExternalStore } from 'react';

import { BRAND } from '../brand';
import { buildAlerts, type Alert } from '../lib/alerts';
import { findDeals, type DealInfo } from '../lib/deals';
import { today } from '../lib/format';
import { useRates } from './fx';
import { useStore } from './Store';

export type Mark = 'seen' | 'sent' | 'hidden';
const MAX = 500;
const key = (scope: string) => `emlak-crm/alerts/${scope}/v1`;

let scope = '';
let marks: Record<string, Mark> = {};
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

function load(sc: string) {
  if (sc === scope) return;
  scope = sc;
  marks = {};
  emit();
  AsyncStorage.getItem(key(sc))
    .then((raw) => {
      if (scope !== sc || !raw) return;
      const o = JSON.parse(raw);
      if (o && typeof o === 'object') marks = o;
      emit();
    })
    .catch(() => {});
}

function save() {
  const entries = Object.entries(marks);
  if (entries.length > MAX) marks = Object.fromEntries(entries.slice(-MAX));
  AsyncStorage.setItem(key(scope), JSON.stringify(marks)).catch(() => {});
  emit();
}

export function markAlert(id: string, m: Mark) {
  if (marks[id] === m || (marks[id] && m === 'seen')) return;
  marks = { ...marks, [id]: m };
  save();
}

export function markAllSeen(ids: string[]) {
  let changed = false;
  const next = { ...marks };
  for (const id of ids) if (!next[id]) (next[id] = 'seen'), (changed = true);
  if (!changed) return;
  marks = next;
  save();
}

export interface AlertsView {
  deals: Map<string, DealInfo>;
  /** Gönderilmemiş ve gizlenmemiş uyarılar. */
  alerts: Alert[];
  /** Henüz bakılmamış uyarı sayısı. */
  fresh: number;
  marks: Record<string, Mark>;
}

/** Ofisin fırsat ilanları ve danışmanın fırsat bildirimleri. Plan kontrolü çağıranda. */
export function useAlerts(): AlertsView {
  const { state, me } = useStore();
  const rates = useRates();
  const sc = me ? `${me.officeId}/${me.userId}` : BRAND.id || 'local';
  useEffect(() => load(sc), [sc]);
  const m = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => marks,
    () => marks,
  );
  const deals = useMemo(() => findDeals(state.listings, rates), [state.listings, rates]);
  const all = useMemo(() => buildAlerts(state, today(), deals), [state, deals]);
  const alerts = useMemo(() => all.filter((a) => m[a.id] !== 'sent' && m[a.id] !== 'hidden'), [all, m]);
  return { deals, alerts, fresh: alerts.filter((a) => !m[a.id]).length, marks: m };
}
