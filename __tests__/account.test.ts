import { LEGAL_VERSION, consentMeta, newPasswordProblem, normalizeTrPhone, readAuthLink, signUpProblem } from '../src/lib/account';

describe('normalizeTrPhone', () => {
  it('Türkiye cep numaralarını 905XXXXXXXXX biçimine çevirir', () => {
    expect(normalizeTrPhone('0555 123 45 67')).toBe('905551234567');
    expect(normalizeTrPhone('+90 (555) 123-45-67')).toBe('905551234567');
    expect(normalizeTrPhone('5551234567')).toBe('905551234567');
    expect(normalizeTrPhone('00905551234567')).toBe('905551234567');
  });
  it('sabit hat ve eksik numarayı reddeder', () => {
    expect(normalizeTrPhone('0212 123 45 67')).toBe('');
    expect(normalizeTrPhone('0555 123')).toBe('');
    expect(normalizeTrPhone('')).toBe('');
  });
});

describe('signUpProblem', () => {
  const ok = { name: 'Ali Veli', kvkk: true, privacy: true };
  it('her şey tamamsa boş döner', () => expect(signUpProblem(ok)).toBe(''));
  it('ad zorunlu', () => expect(signUpProblem({ ...ok, name: ' ' })).toMatch(/Adınızı/));
  it('KVKK kutusu zorunlu', () => expect(signUpProblem({ ...ok, kvkk: false })).toMatch(/KVKK/));
  it('gizlilik kutusu zorunlu', () => expect(signUpProblem({ ...ok, privacy: false })).toMatch(/Gizlilik/));
  it('telefon boş olabilir, yazıldıysa geçerli olmalı', () => {
    expect(signUpProblem({ ...ok, phone: '' })).toBe('');
    expect(signUpProblem({ ...ok, phone: '123' })).toMatch(/Cep telefonu/);
  });
});

describe('consentMeta', () => {
  it('onay zamanlarını ve sürümü yazar', () => {
    const m = consentMeta(new Date('2026-12-14T09:00:00Z'));
    expect(m).toEqual({ kvkk_okundu: '2026-12-14T09:00:00.000Z', gizlilik_kabul: '2026-12-14T09:00:00.000Z', kosullar_kabul: '2026-12-14T09:00:00.000Z', yasal_surum: LEGAL_VERSION });
  });
  it('geçerli telefonu ekler, geçersizi eklemez', () => {
    expect(consentMeta(new Date(), { phone: '0555 123 45 67' }).telefon).toBe('905551234567');
    expect(consentMeta(new Date(), { phone: '12' }).telefon).toBeUndefined();
  });
});

describe('newPasswordProblem', () => {
  it('kısa ve uyuşmayan şifreyi yakalar', () => {
    expect(newPasswordProblem('1234567', '1234567')).toMatch(/8/);
    expect(newPasswordProblem('12345678', '12345679')).toMatch(/aynı değil/);
    expect(newPasswordProblem('12345678', '12345678')).toBe('');
  });
});

describe('readAuthLink', () => {
  it('şifre yenileme bağlantısını tanır', () => {
    expect(readAuthLink('#access_token=x&refresh_token=y&type=recovery')).toEqual({ recovery: true, error: '' });
  });
  it('e-posta onayı yenileme sayılmaz', () => {
    expect(readAuthLink('#access_token=x&type=signup').recovery).toBe(false);
  });
  it('süresi dolmuş bağlantıyı açıklar', () => {
    const r = readAuthLink('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
    expect(r.recovery).toBe(false);
    expect(r.error).toMatch(/süresi dolmuş/);
  });
  it('boş adreste bir şey yapmaz', () => expect(readAuthLink('', '')).toEqual({ recovery: false, error: '' }));
});
