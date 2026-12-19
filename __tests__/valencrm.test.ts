// ValenCRM'e geçiş (1.0.3): ad, koyu tema, web sitesi bağlantısı; Mostar sürümü açık temada kalır.
describe('ValenCRM markası', () => {
  const OLD = process.env.EXPO_PUBLIC_BRAND;
  afterEach(() => {
    process.env.EXPO_PUBLIC_BRAND = OLD;
  });

  it('standart sürüm ValenCRM adıyla ve koyu temayla açılır', () => {
    delete process.env.EXPO_PUBLIC_BRAND;
    let b: any, t: any;
    jest.isolateModules(() => { b = require('../src/brand'); t = require('../src/theme'); });
    expect(b.BRAND.appName).toBe('ValenCRM');
    expect(t.isDark).toBe(true);
    expect(t.colors.background).toBe('#060A14');
    expect(t.colors.ink).toBe('#EEF3FF');
  });

  it('Mostar sürümü eski açık temada ve kendi renklerinde kalır', () => {
    process.env.EXPO_PUBLIC_BRAND = 'mostar';
    let b: any, t: any;
    jest.isolateModules(() => { b = require('../src/brand'); t = require('../src/theme'); });
    expect(b.BRAND.appName).toBe('Mostar CRM');
    expect(t.isDark).toBe(false);
    expect(t.colors.background).toBe('#F3F1EC');
    expect(t.colors.surface).toBe('#FFFFFF');
  });

  it('web sitesi adresi valencrm.com', () => {
    const s = require('../src/lib/site');
    expect(s.SITE_URL).toBe('https://valencrm.com');
    expect(s.SITE_LABEL).toBe('valencrm.com');
  });

  it('uygulama adı, sürümü ve koyu arayüzü app.json\'da', () => {
    const app = require('../app.json').expo;
    expect(app.name).toBe('ValenCRM');
    expect(app.version).toMatch(/^1\.0\./);
    expect(app.userInterfaceStyle).toBe('dark');
    expect(app.ios.bundleIdentifier).toBe('com.emlakcrm.mobil');
  });
});
