import fs from 'fs';
import path from 'path';

import { cleanCode, groupSecret, mfaError, mfaState } from '../src/lib/mfa';

describe('yönetici giriş kodu', () => {
  const v = { id: 'a', status: 'verified', factor_type: 'totp' };
  const u = { id: 'b', status: 'unverified', factor_type: 'totp' };

  test('kod kurulmamışsa veya yarım kaldıysa kurulum istenir', () => {
    expect(mfaState('aal1', [])).toBe('kurulmadi');
    expect(mfaState('aal1', [u])).toBe('kurulmadi');
    expect(mfaState(null, [])).toBe('kurulmadi');
  });

  test('kod kuruluysa oturum düzeyine göre kod sorulur ya da açılır', () => {
    expect(mfaState('aal1', [v])).toBe('kod-gerekli');
    expect(mfaState(undefined, [v, u])).toBe('kod-gerekli');
    expect(mfaState('aal2', [v])).toBe('tamam');
  });

  test('kod temizlenir, anahtar gruplanır', () => {
    expect(cleanCode(' 123 456 ')).toBe('123456');
    expect(cleanCode('12-34-5678')).toBe('123456');
    expect(groupSecret('ABCDEFGHIJKL')).toBe('ABCD EFGH IJKL');
  });

  test('sunucu hataları Türkçeye çevrilir', () => {
    expect(mfaError('Invalid TOTP code entered')).toMatch(/Kod yanlış/);
    expect(mfaError('AAL2 required to unenroll verified factor')).toMatch(/önce giriş kodunu/);
    expect(mfaError('başka')).toBe('başka');
  });

  test('sunucu yönetici verisini giriş koduna bağlar', () => {
    const sql = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261219d_guvenlik_yonetici_kodu.sql'), 'utf8');
    expect(sql).toMatch(/auth\.jwt\(\) ->> 'aal'/);
    expect(sql).toMatch(/auth\.mfa_factors/);
    expect((sql.match(/if not public\.admin_ok\(\) then/g) ?? []).length).toBe(2);
    expect(sql).toMatch(/revoke execute on function public\.admin_ok\(\) from public, anon, authenticated/);
    const back = fs.readFileSync(path.join(__dirname, '../supabase/geri-al/20261219d_guvenlik_yonetici_kodu.sql'), 'utf8');
    expect(back).toMatch(/drop function if exists public\.admin_ok\(\)/);
  });
});
