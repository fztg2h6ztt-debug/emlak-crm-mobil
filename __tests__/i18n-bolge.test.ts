import fs from 'fs';
import path from 'path';
import { ILCELER, ILLER } from '../src/data/iller';
import { EL } from '../src/i18n/el';
import { EN } from '../src/i18n/en';
import { deviceLang, missing, setLang, tx } from '../src/lib/i18n';
import { filterListings } from '../src/lib/office';
import { canonIl, commonIl, districtOptions, ilceler } from '../src/lib/region';
import { sahibindenSearch } from '../src/lib/share';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

afterEach(() => setLang('tr', false));

describe('dil', () => {
  it('Türkçede metin olduğu gibi kalır, yer tutucular dolar', () => {
    expect(tx('Kaydet')).toBe('Kaydet');
    expect(tx('{0} ilan', { 0: 3 })).toBe('3 ilan');
  });
  it('İngilizce ve Yunanca çevirir', () => {
    setLang('en', false);
    expect(tx('Kaydet')).toBe('Save');
    expect(tx('{0} ilan', { 0: 3 })).toBe('3 listings');
    setLang('el', false);
    expect(tx('Kaydet')).toBe('Αποθήκευση');
  });
  it('çevirisi olmayan metin Türkçe kalır', () => {
    setLang('en', false);
    expect(tx('Böyle bir metin yok')).toBe('Böyle bir metin yok');
  });
  it('cihaz dilinden seçer', () => {
    expect(deviceLang('tr-TR')).toBe('tr');
    expect(deviceLang('el-GR')).toBe('el');
    expect(deviceLang('en-US')).toBe('en');
    expect(deviceLang('de-DE')).toBe('tr');
  });
  it('koddaki her tx metninin İngilizce ve Yunancası var', () => {
    const keys = new Set<string>();
    const walk = (d: string) => {
      for (const f of fs.readdirSync(d)) {
        const p = path.join(d, f);
        if (fs.statSync(p).isDirectory()) { if (f !== 'i18n') walk(p); continue; }
        if (!/\.tsx?$/.test(f) || f === 'i18n.ts') continue;
        const src = fs.readFileSync(p, 'utf8');
        for (const m of src.matchAll(/\btx\(\s*'((?:[^'\\]|\\.)*)'/g)) keys.add(m[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\'));
      }
    };
    walk(path.join(__dirname, '../src'));
    expect(keys.size).toBeGreaterThan(500);
    expect(missing([...keys], 'en')).toEqual([]);
    expect(missing([...keys], 'el')).toEqual([]);
  });
  it('çevirilerde yer tutucular korunur', () => {
    for (const d of [EN, EL]) for (const [k, v] of Object.entries(d)) {
      const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
      expect([k, ph(v)]).toEqual([k, ph(k)]);
    }
  });
});

describe('81 il', () => {
  it('81 il ve ilçeleri var', () => {
    expect(ILLER).toHaveLength(81);
    expect(ilceler('Ankara')).toContain('Çankaya');
    expect(ilceler('izmir')).toContain('Karşıyaka');
    expect(ilceler('Hakkari').length).toBeGreaterThan(0);
    for (const il of ILLER) expect(ILCELER[il].length).toBeGreaterThan(0);
  });
  it('il yazımını düzeltir', () => {
    expect(canonIl('istanbul')).toBe('İstanbul');
    expect(canonIl(' ANTALYA ')).toBe('Antalya');
    expect(canonIl('Lefkoşa')).toBe('Lefkoşa');
  });
  it('en çok geçen ili bulur', () => {
    expect(commonIl(['izmir', 'İzmir', 'Ankara'])).toBe('İzmir');
    expect(commonIl([])).toBe('');
  });
  it('ilçe listesi o ilin ilçeleri ve kullanılmış olanlar', () => {
    const o = districtOptions('Bursa', [{ city: 'Bursa', district: 'Mudanya' }, { city: 'Bursa', district: 'Eski Ad' }, { city: 'İzmir', district: 'Bornova' }]);
    expect(o).toContain('Nilüfer');
    expect(o).toContain('Eski Ad');
    expect(o).not.toContain('Bornova');
    expect(o).not.toContain('Kadıköy');
  });
  it('portföy il filtresi', () => {
    const ls = [{ city: 'Ankara' }, { city: 'İstanbul' }, { city: '' }] as any[];
    expect(filterListings(ls, { city: 'ankara' } as any)).toHaveLength(1);
    expect(filterListings(ls, { city: 'İstanbul' } as any)).toHaveLength(2);
  });
  it('sahibinden araması ofisin iline göre', () => {
    const c = { kind: 'Alıcı', type: 'Daire', district: 'Çankaya', rooms: '3+1', budMin: 0, budMax: 0 } as any;
    expect(sahibindenSearch(c, 'Ankara')?.url).toContain('ankara-cankaya');
    expect(sahibindenSearch({ ...c, district: '' })?.url).toContain('istanbul');
  });
});
