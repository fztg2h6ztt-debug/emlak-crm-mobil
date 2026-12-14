// "Beni hatırla": oturum bilgisinin nerede tutulacağını seçer.
// İşaretliyse (varsayılan) oturum cihazda kalır, uygulama kapanıp açılınca giriş istenmez.
// İşaretli değilse oturum yalnızca o açılışta (web'de sekme kapanana kadar) tutulur.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const REMEMBER_KEY = 'emlak-crm/remember-me';
const EMAIL_KEY = 'emlak-crm/remembered-email';

const memory = new Map<string, string>();
let remember: boolean | null = null;

const session = (): Storage | null => {
  if (Platform.OS !== 'web') return null;
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  } catch {
    return null;
  }
};

async function isRemembered() {
  if (remember === null) remember = (await AsyncStorage.getItem(REMEMBER_KEY).catch(() => null)) !== '0';
  return remember;
}

/** Girişten hemen önce çağrılır. E-posta yalnızca "Beni hatırla" işaretliyse saklanır. */
export async function setRemember(on: boolean, email: string) {
  remember = on;
  await AsyncStorage.setItem(REMEMBER_KEY, on ? '1' : '0').catch(() => {});
  if (on && email) await AsyncStorage.setItem(EMAIL_KEY, email).catch(() => {});
  else await AsyncStorage.removeItem(EMAIL_KEY).catch(() => {});
}

/** Giriş ekranı açılınca: kutunun son durumu ve hatırlanan e-posta. */
export async function loadRemember(): Promise<{ on: boolean; email: string }> {
  const on = await isRemembered();
  const email = on ? ((await AsyncStorage.getItem(EMAIL_KEY).catch(() => null)) ?? '') : '';
  return { on, email };
}

const temp = {
  get: (k: string) => session()?.getItem(k) ?? memory.get(k) ?? null,
  set: (k: string, v: string) => {
    const s = session();
    if (s) s.setItem(k, v);
    else memory.set(k, v);
  },
  del: (k: string) => {
    session()?.removeItem(k);
    memory.delete(k);
  },
};

/** Supabase istemcisine verilen depo. */
export const authStorage = {
  async getItem(key: string) {
    if (await isRemembered()) return AsyncStorage.getItem(key);
    return temp.get(key);
  },
  async setItem(key: string, value: string) {
    if (await isRemembered()) {
      temp.del(key);
      await AsyncStorage.setItem(key, value);
    } else {
      temp.set(key, value);
      await AsyncStorage.removeItem(key);
    }
  },
  async removeItem(key: string) {
    temp.del(key);
    await AsyncStorage.removeItem(key);
  },
};

/** Testler için iç durumu sıfırlar. */
export const __resetAuthStorage = () => {
  remember = null;
  memory.clear();
};
