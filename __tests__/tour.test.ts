import { PANO_MAX, type Listing } from '../src/data/types';
import { listingToRow, rowToListing } from '../src/lib/rows';
import { listingShareText } from '../src/lib/share';
import { cleanPanoramas, clampY, hasTour, looks360, panoSize, tourLink, wrapOffset } from '../src/lib/tour';

const base: Listing = {
  id: 'l1', title: 'Deneme', deal: 'Satılık', type: 'Daire', price: 5000000, rooms: '3+1', floor: '2', heat: '', city: 'İstanbul',
  district: 'Kadıköy', hood: 'Moda', owner: '', ownerTel: '', status: 'Aktif', desc: '', photo: '', created: '2026-12-12',
};

describe('3D gezinti', () => {
  test('tur bağlantısı: yalnız http(s), sağlayıcı adı', () => {
    expect(tourLink('https://my.matterport.com/show/?m=abc123')).toEqual({ url: 'https://my.matterport.com/show/?m=abc123', label: 'Matterport' });
    expect(tourLink(' https://kuula.co/share/collection/7abc ').label).toBe('Kuula');
    expect(tourLink('www.example.com/tur')).toEqual({ url: 'https://www.example.com/tur', label: 'Sanal tur' });
    expect(tourLink('https://youtu.be/xyz').label).toBe('YouTube 360');
    expect(tourLink('javascript:alert(1)')).toEqual({});
    expect(tourLink('matterport')).toEqual({});
    expect(tourLink('https://x')).toEqual({});
    expect(tourLink('https://evil.com@bad.com/')).toEqual({});
    expect(tourLink('')).toEqual({});
    expect(tourLink('https://a.com/' + 'x'.repeat(1000))).toEqual({});
  });

  test('360° fotoğraf listesi temizlenir ve sınırlanır', () => {
    expect(cleanPanoramas(['a', ' a ', '', 'b', 3])).toEqual(['a', 'b']);
    expect(cleanPanoramas(Array.from({ length: 20 }, (_, i) => `u${i}`))).toHaveLength(PANO_MAX);
    expect(cleanPanoramas(null)).toEqual([]);
  });

  test('görüntüleyici hesapları', () => {
    expect(wrapOffset(-10, 100)).toBe(90);
    expect(wrapOffset(250, 100)).toBe(50);
    expect(wrapOffset(5, 0)).toBe(0);
    expect(clampY(20, 400, 600)).toBe(0);
    expect(clampY(-300, 400, 600)).toBe(-200);
    expect(clampY(-50, 400, 400)).toBe(0);
    expect(panoSize(390, 600, 2)).toEqual({ w: 1200, h: 600 });
    expect(panoSize(1400, 500, 2)).toEqual({ w: 1400, h: 700 });
    expect(panoSize(390, 600, 2, 9).h).toBe(1800);
    expect(looks360(4000, 2000)).toBe(true);
    expect(looks360(4000, 3000)).toBe(false);
  });

  test('veritabanı satırına yazılır ve geri okunur', () => {
    const l = { ...base, panoramas: ['https://x.supabase.co/p/1.jpg', 'https://x.supabase.co/p/1.jpg'], tourUrl: 'https://my.matterport.com/show/?m=1' };
    const row = listingToRow(l);
    expect(row.panoramas).toEqual(['https://x.supabase.co/p/1.jpg']);
    expect(row.tour_url).toBe('https://my.matterport.com/show/?m=1');
    const back = rowToListing(row);
    expect(back.panoramas).toEqual(['https://x.supabase.co/p/1.jpg']);
    expect(back.tourUrl).toBe('https://my.matterport.com/show/?m=1');
    expect(hasTour(back)).toBe(true);
    const plain = listingToRow(base);
    expect(plain.panoramas).toEqual([]);
    expect(plain.tour_url).toBe('');
    delete plain.panoramas;
    delete plain.tour_url;
    const old = rowToListing(plain);
    expect(old.panoramas).toBeUndefined();
    expect(old.tourUrl).toBeUndefined();
    expect(hasTour(old)).toBe(false);
  });

  test('paylaşım metnine tur bağlantısı eklenir', () => {
    const office = { name: 'Ofis', agent: '', tel: '' } as never;
    expect(listingShareText({ ...base, tourUrl: 'https://kuula.co/share/1' }, office)).toContain('3D tur: https://kuula.co/share/1');
    expect(listingShareText(base, office)).not.toContain('3D tur');
  });
});
