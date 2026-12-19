import { cleanPlace, geocodeQueries, geocodeQuery } from '../src/lib/geo';

describe('adresten konum arama', () => {
  it('mahalle ekini atar', () => {
    expect(cleanPlace('İOSB MAH.')).toBe('İOSB');
    expect(cleanPlace('Moda Mahallesi')).toBe('Moda');
    expect(cleanPlace('Caferağa Mh.')).toBe('Caferağa');
    expect(cleanPlace('Bahçelievler')).toBe('Bahçelievler');
  });
  it('mahalle bulunmazsa ilçe, sonra il denenir', () => {
    const q = geocodeQueries({ hood: 'İOSB MAH.', district: 'Başakşehir', city: 'İstanbul' }, 'TR');
    expect(q).toEqual(['İOSB, Başakşehir, İstanbul, Türkiye', 'Başakşehir, İstanbul, Türkiye', 'İstanbul, Türkiye']);
    expect(geocodeQuery({ hood: 'İOSB MAH.', district: 'Başakşehir', city: 'İstanbul' }, 'TR')).toBe(q[0]);
  });
  it('boş alanlar tekrar eden arama üretmez', () => {
    expect(geocodeQueries({ hood: '', district: '', city: 'Ankara' }, 'TR')).toEqual(['Ankara, Türkiye']);
    expect(geocodeQueries({ hood: '', district: 'Γλυφάδα', city: '' }, 'GR')).toEqual(['Γλυφάδα, Αθήνα, Ελλάδα', 'Αθήνα, Ελλάδα']);
  });
});
