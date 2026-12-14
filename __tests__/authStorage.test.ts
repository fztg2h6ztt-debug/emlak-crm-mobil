import AsyncStorage from '@react-native-async-storage/async-storage';

import { __resetAuthStorage, authStorage, loadRemember, setRemember } from '../src/lib/authStorage';

beforeEach(async () => {
  await AsyncStorage.clear();
  __resetAuthStorage();
});

it('varsayılan olarak oturum cihazda kalır', async () => {
  await authStorage.setItem('sb-token', 'abc');
  expect(await AsyncStorage.getItem('sb-token')).toBe('abc');
  expect(await authStorage.getItem('sb-token')).toBe('abc');
});

it('"Beni hatırla" kapalıyken oturum cihaza yazılmaz ve e-posta unutulur', async () => {
  await setRemember(true, 'a@b.com');
  expect(await loadRemember()).toEqual({ on: true, email: 'a@b.com' });
  await setRemember(false, 'a@b.com');
  await authStorage.setItem('sb-token', 'abc');
  expect(await AsyncStorage.getItem('sb-token')).toBeNull();
  expect(await authStorage.getItem('sb-token')).toBe('abc');
  expect(await loadRemember()).toEqual({ on: false, email: '' });
  // Uygulama yeniden açılınca (bellek sıfırlanır) oturum yoktur.
  __resetAuthStorage();
  expect(await authStorage.getItem('sb-token')).toBeNull();
});

it('çıkışta iki yerden de silinir', async () => {
  await authStorage.setItem('sb-token', 'abc');
  await authStorage.removeItem('sb-token');
  expect(await authStorage.getItem('sb-token')).toBeNull();
});
