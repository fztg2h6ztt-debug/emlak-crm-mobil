import { fieldLabel, isMissingTable, parseChanges, parseEntries, showValue, whenText, whoName } from '../src/lib/history';

describe('değişiklik geçmişi', () => {
  const names = { u1: 'Ali Kaya', u2: 'Berk Ak' };

  it('alan değişikliklerini okunur satırlara çevirir', () => {
    const c = parseChanges('update', {
      price: { old: 3500000, new: 3250000 },
      owner_tel: { old: '0532 111 22 33', new: '0533 444 55 66' },
      photo: { old: 'a.jpg', new: 'b.jpg' },
      photos: { old: ['a.jpg'], new: ['b.jpg', 'a.jpg'] },
    });
    expect(c).toEqual([
      { field: 'price', label: 'Fiyat', old: '3.500.000', new: '3.250.000' },
      { field: 'owner_tel', label: 'Mal sahibi telefonu', old: '0532 111 22 33', new: '0533 444 55 66' },
      { field: 'photos', label: 'Fotoğraflar', old: '1 fotoğraf', new: '2 fotoğraf' },
    ]);
  });

  it('boş, evet/hayır, tarih ve uzun metin', () => {
    expect(showValue('note', '')).toBe('boş');
    expect(showValue('note', null)).toBe('boş');
    expect(showValue('network', true)).toBe('Evet');
    expect(showValue('commission_paid', false)).toBe('Hayır');
    expect(showValue('auth_until', '2026-12-31')).toBe('31 Aralık 2026');
    expect(showValue('descr', 'x'.repeat(300)).length).toBe(140);
    expect(showValue('features', ['Asansör', 'Otopark'])).toBe('Asansör, Otopark');
    expect(showValue('notes', [{ id: '1' }, { id: '2' }])).toBe('2 not');
    expect(fieldLabel('bilinmeyen_alan')).toBe('bilinmeyen_alan');
  });

  it('konum değişikliği tek satırda', () => {
    const c = parseChanges('update', { lat: { old: 41.1, new: 41.2 }, lng: { old: 29.1, new: 29.2 } });
    expect(c).toEqual([{ field: 'lat', label: 'Konum', old: '41.1, 29.1', new: '41.2, 29.2' }]);
  });

  it('kimin yaptığı: üye adı, silinmiş üye, sistem', () => {
    expect(whoName('u1', names)).toBe('Ali Kaya');
    expect(whoName('u9', names)).toBe('Eski üye');
    expect(whoName(null, names)).toBe('Sistem');
  });

  it('sunucu satırları: yeni önce gelir, yalnızca gizli alan değiştiyse gösterilmez', () => {
    const rows = [
      { id: 3, op: 'update', at: '2026-12-17T11:05:00Z', user_id: 'u2', label: 'Kadıköy 3+1', changes: { price: { old: 1, new: 2 } } },
      { id: 2, op: 'update', at: '2026-12-17T10:00:00Z', user_id: 'u1', label: 'Kadıköy 3+1', changes: { photo: { old: 'a', new: 'b' } } },
      { id: 1, op: 'insert', at: '2026-12-16T09:00:00Z', user_id: 'u1', label: 'Kadıköy 3+1', changes: null },
      { id: 0, op: 'truncate', at: '2026-12-16T09:00:00Z' },
    ];
    const e = parseEntries(rows, names);
    expect(e.map((x) => [x.id, x.op, x.by])).toEqual([
      ['3', 'update', 'Berk Ak'],
      ['1', 'insert', 'Ali Kaya'],
    ]);
    expect(e[1].changes).toEqual([]);
  });

  it('tablo henüz kurulmadıysa bunu ayırt eder', () => {
    expect(isMissingTable({ code: '42P01', message: 'relation "public.change_log" does not exist' })).toBe(true);
    expect(isMissingTable({ code: 'PGRST205', message: "Could not find the table 'public.change_log' in the schema cache" })).toBe(true);
    expect(isMissingTable({ code: '42501', message: 'permission denied' })).toBe(false);
    expect(isMissingTable(null)).toBe(false);
  });

  it('zaman cihazın saatine göre yazılır', () => {
    const d = new Date(2026, 11, 17, 9, 5);
    expect(whenText(d.toISOString())).toBe('17 Aralık 2026, 09:05');
    expect(whenText('bozuk')).toBe('');
  });
});
