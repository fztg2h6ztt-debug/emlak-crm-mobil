// Girişte "Davet kodu" sekmesinden yazılan kod: hesap açılıp ofis ekranına gelinince otomatik kullanılır.
// Cihazda ve hesap bilgisinde (e-posta onayından sonra başka cihazda açılsa da) tutulur.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from './supabase';

const KEY = 'emlak-crm/pending-invite';

/** Davet kodunu büyük harfe çevirir, boşluk ve tireleri atar. 6 karakter değilse boş döner. */
export function cleanInviteCode(v: string): string {
  const c = v.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === 6 ? c : '';
}

export async function savePendingInvite(code: string) {
  const c = cleanInviteCode(code);
  if (c) await AsyncStorage.setItem(KEY, c).catch(() => {});
}

/** Cihazdaki ya da hesap bilgisindeki bekleyen kod. */
export async function readPendingInvite(meta?: Record<string, unknown> | null): Promise<string> {
  const local = await AsyncStorage.getItem(KEY).catch(() => null);
  return cleanInviteCode(local ?? '') || cleanInviteCode(typeof meta?.invite_code === 'string' ? meta.invite_code : '');
}

/** Kod bir kez kullanılınca cihazdan ve hesap bilgisinden silinir; ofisten ayrılınca tekrar katılmaya çalışılmaz. */
export async function clearPendingInvite(meta?: Record<string, unknown> | null) {
  await AsyncStorage.removeItem(KEY).catch(() => {});
  if (meta?.invite_code) await supabase?.auth.updateUser({ data: { invite_code: null } }).catch(() => {});
}
