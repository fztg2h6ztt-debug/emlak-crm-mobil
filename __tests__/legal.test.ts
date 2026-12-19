import { readFileSync } from 'fs';
import { join } from 'path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { fillLegal, LEGAL_PAGES } = require('../scripts/legal-pages');
import { LEGAL, sellerLine, contactEmail } from '../src/lib/legal';
import { LEGAL_VERSION, consentMeta, needsConsent, signUpProblem } from '../src/lib/account';

describe('yasal sayfalar', () => {
  it('dolu alanı yazar, boş alanın bloğunu siler', () => {
    const html = '<p>{{ad}}<!--if:unvan--> ({{unvan}})<!--/if:unvan--></p><!--if:eposta--><a>{{eposta}}</a><!--/if:eposta-->';
    expect(fillLegal(html, { ad: 'A & B', unvan: '', eposta: 'x@y.z' })).toBe('<p>A &amp; B</p><a>x@y.z</a>');
  });

  it('üç sayfa da doldurulunca yer tutucu kalmaz ve veri sorumlusu görünür', () => {
    for (const f of LEGAL_PAGES) {
      const out = fillLegal(readFileSync(join(__dirname, '..', 'public', f), 'utf8'), LEGAL);
      expect(out).not.toMatch(/\{\{|<!--if:|<!--\/if:/);
      expect(out).toContain(LEGAL.ad);
      if (LEGAL.eposta) expect(out).toContain(LEGAL.eposta);
    }
  });

  it('aydınlatma metni harici sağlayıcıları ve ofis ağını anlatır', () => {
    const k = readFileSync(join(__dirname, '..', 'public', 'kvkk.html'), 'utf8');
    for (const s of ['Supabase', 'GitHub', 'OpenStreetMap', 'Frankfurter', 'Apple', 'Google', 'portföy ağı', 'm. 9']) expect(k).toContain(s);
  });
});

describe('uygulamadaki yasal bilgi', () => {
  it('satıcı satırı ad ve iletişimi içerir', () => {
    expect(sellerLine()).toContain(LEGAL.ad);
    expect(contactEmail()).toBe(LEGAL.eposta);
  });

  it('kayıt üç onay ister ve sürümü yazar', () => {
    const base = { name: 'Ali', kvkk: true, privacy: true, terms: true, password: '12345678' };
    expect(signUpProblem(base)).toBe('');
    expect(signUpProblem({ ...base, terms: false })).toMatch(/Kullanım Koşulları/);
    expect(signUpProblem({ ...base, password: '1234567' })).toMatch(/8 karakter/);
    const m = consentMeta(new Date('2026-12-19T10:00:00Z'));
    expect(m.yasal_surum).toBe(LEGAL_VERSION);
    expect(m.kosullar_kabul).toBe('2026-12-19T10:00:00.000Z');
  });

  it('eski sürümü onaylamış ya da hiç onaylamamış hesap yeniden onay görür', () => {
    expect(needsConsent({})).toBe(true);
    expect(needsConsent({ yasal_surum: '2026-12-14' })).toBe(true);
    expect(needsConsent({ yasal_surum: LEGAL_VERSION, kvkk_okundu: 'x' })).toBe(false);
    expect(needsConsent({ yasal_surum: LEGAL_VERSION })).toBe(true);
    expect(needsConsent(undefined)).toBe(true);
  });
});

describe('bilgilendirme e-postası', () => {
  it('sunucu fonksiyonundaki legal.json kökteki ile aynı', () => {
    const a = readFileSync(join(__dirname, '..', 'legal.json'), 'utf8');
    const b = readFileSync(join(__dirname, '..', 'supabase', 'functions', '_shared', 'legal.json'), 'utf8');
    expect(b).toBe(a);
  });

  it('yalnız yeni ve işaretsiz hesapta denenir', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { shouldTryInfoEmail } = require('../src/lib/infoEmail');
    const now = Date.parse('2026-12-20T00:00:00Z');
    expect(shouldTryInfoEmail({ created_at: '2026-12-19T10:00:00Z' }, now)).toBe(true);
    expect(shouldTryInfoEmail({ created_at: '2026-12-01T10:00:00Z' }, now)).toBe(false);
    expect(shouldTryInfoEmail({ created_at: '2026-12-19T10:00:00Z', app_metadata: { bilgi_epostasi: 'x' } }, now)).toBe(false);
    expect(shouldTryInfoEmail(null, now)).toBe(false);
  });
});

describe('içerik kaldırma', () => {
  it('şikayet e-postasındaki ilan satırından kimliği alır', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { takedownId } = require('../src/lib/admin');
    expect(takedownId('İlan: 3+1 Daire Başakşehir (l_abc123)')).toBe('l_abc123');
    expect(takedownId('  l_abc123 ')).toBe('l_abc123');
  });
});
