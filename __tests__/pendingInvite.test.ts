import AsyncStorage from '@react-native-async-storage/async-storage';
import { cleanInviteCode, clearPendingInvite, readPendingInvite, savePendingInvite } from '../src/lib/pendingInvite';

describe('davet kodu', () => {
  beforeEach(() => AsyncStorage.clear());

  it('kodu büyük harfe çevirir, boşluk ve tireyi atar', () => {
    expect(cleanInviteCode(' 4f9-a2c ')).toBe('4F9A2C');
    expect(cleanInviteCode('4F9A')).toBe('');
  });

  it('cihazda saklanan kodu okur ve siler', async () => {
    await savePendingInvite('4f9a2c');
    expect(await readPendingInvite()).toBe('4F9A2C');
    await clearPendingInvite();
    expect(await readPendingInvite()).toBe('');
  });

  it('cihazda yoksa hesap bilgisindeki kodu kullanır', async () => {
    expect(await readPendingInvite({ invite_code: 'abc123' })).toBe('ABC123');
  });
});
