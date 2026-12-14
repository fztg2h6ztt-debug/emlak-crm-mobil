// Şifre yenileme bağlantısıyla açılan oturum: yeni şifre belirlenene kadar uygulama yerine
// "Yeni şifre" ekranı gösterilir.
import { useSyncExternalStore } from 'react';

import { authLink, supabase } from '../lib/supabase';

let pending = authLink.recovery;
let linkError = authLink.error;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

supabase?.auth.onAuthStateChange((ev) => {
  if (ev === 'PASSWORD_RECOVERY' && !pending) {
    pending = true;
    emit();
  }
});

export const recovery = {
  done() {
    pending = false;
    emit();
  },
  clearError() {
    linkError = '';
    emit();
  },
};

const snap = () => `${pending ? 1 : 0}|${linkError}`;
const sub = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

export function useRecovery() {
  const s = useSyncExternalStore(sub, snap, snap);
  const [p, ...e] = s.split('|');
  return { pending: p === '1', linkError: e.join('|') };
}
