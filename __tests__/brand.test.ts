// Firmaya özel sürüm: EXPO_PUBLIC_BRAND=mostar ile derlenince doğru ad, renk, örnek veri ve yerel kayıt.
describe('Mostar sürümü', () => {
  const load = () => {
    let mods: any;
    jest.isolateModules(() => {
      process.env.EXPO_PUBLIC_BRAND = 'mostar';
      mods = {
        brand: require('../src/brand'),
        config: require('../src/config'),
        theme: require('../src/theme'),
        sample: require('../src/data/sample'),
        match: require('../src/lib/match'),
      };
    });
    delete process.env.EXPO_PUBLIC_BRAND;
    return mods;
  };

  it('Mostar adı, logosu ve renkleriyle, veritabanına bağlanmadan açılır', () => {
    const { brand, config, theme } = load();
    expect(brand.BRAND.appName).toBe('Mostar CRM');
    expect(brand.BRAND.logo).toBeTruthy();
    expect(config.CLOUD).toBe(false);
    expect(theme.colors.brick).toBe('#7A6B44');
    expect(theme.colors.ok).toBe('#1F6B45'); // değişmeyen renkler yerinde
  });

  it('örnek kayıtlar Mostar projelerinden ve açıkça örnek', () => {
    const { sample, match } = load();
    const s = sample.sampleState(new Date(2026, 11, 11));
    expect(s.office.name).toBe('Mostar Projeleri Satış Ofisi');
    expect(s.listings.every((l: any) => l.hood.startsWith('Mostar') && l.desc.includes('Örnek'))).toBe(true);
    expect(s.clients.every((c: any) => c.tel.includes(' 555 '))).toBe(true);
    expect(match.topMatches(s.clients, s.listings).length).toBeGreaterThan(0);
  });

  it('marka verilmezse standart Emlak CRM kalır', () => {
    let b: any, c: any;
    jest.isolateModules(() => { b = require('../src/brand'); c = require('../src/config'); });
    expect(b.BRAND.appName).toBe('Emlak CRM');
    expect(c.CLOUD).toBe(true);
  });
});
