import { alignmentPositions, byteCapacity, dataCodewords, eccBlocks, formatBits, makeQr, maskHit, qrPath, rsRemainder, versionBits, type QrCode, type QrEcc } from '../src/lib/qr';
import { APP_WEB_URL, installUrl } from '../src/config';

// Üretilen matrisi standarda göre geri okuyan küçük okuyucu: biçim bilgisini iki kopyadan okur,
// maskeyi kaldırır, veriyi zikzak sırayla toplar, blokları ayırır ve bayt kipindeki metni çıkarır.
// Hata düzeltme kullanılmaz; her bit doğru yerde olmalı.
function readBack(q: QrCode): { ecc: QrEcc; mask: number; text: string } {
  const s = q.size;
  const m = q.modules;
  const bitAt = (x: number, y: number) => (m[y][x] ? 1 : 0);
  let f1 = 0;
  const first: [number, number][] = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
  first.forEach(([x, y], i) => (f1 |= bitAt(x, y) << i));
  let f2 = 0;
  for (let i = 0; i < 8; i++) f2 |= bitAt(s - 1 - i, 8) << i;
  for (let i = 8; i < 15; i++) f2 |= bitAt(8, s - 15 + i) << i;
  expect(f1).toBe(f2);
  const fmt = (f1 ^ 0x5412) >>> 10;
  const ecc = (['M', 'L', 'H', 'Q'] as QrEcc[])[fmt >>> 3];
  const mask = fmt & 7;
  expect(f1).toBe(formatBits(ecc, mask));
  expect(m[s - 8][8]).toBe(true);

  // İşlev modülleri: bulucular + ayraçlar + biçim, zamanlama, hizalama, sürüm.
  const fn = Array.from({ length: s }, () => new Array<boolean>(s).fill(false));
  const mark = (x0: number, y0: number, w: number, h: number) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (x >= 0 && y >= 0 && x < s && y < s) fn[y][x] = true;
  };
  mark(0, 0, 9, 9);
  mark(s - 8, 0, 8, 9);
  mark(0, s - 8, 9, 8);
  mark(6, 0, 1, s);
  mark(0, 6, s, 1);
  const pos = alignmentPositions(q.version);
  const last = pos.length - 1;
  pos.forEach((a, i) => pos.forEach((b, j) => {
    // Bulucuların üstüne düşen üç köşe hizalaması çizilmez.
    if (!((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0))) mark(a - 2, b - 2, 5, 5);
  }));
  if (q.version >= 7) {
    mark(s - 11, 0, 3, 6);
    mark(0, s - 11, 6, 3);
  }

  const bits: number[] = [];
  let up = true;
  for (let right = s - 1; right > 0; right -= 2) {
    if (right === 6) right--;
    for (let k = 0; k < s; k++) {
      const y = up ? s - 1 - k : k;
      for (const x of [right, right - 1]) if (!fn[y][x]) bits.push(bitAt(x, y) ^ (maskHit(mask, x, y) ? 1 : 0));
    }
    up = !up;
  }
  const raw: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) raw.push(parseInt(bits.slice(i, i + 8).join(''), 2));

  // Blokları ayır: veri kod sözcükleri önce sütun sütun serpilmiştir.
  const dc = dataCodewords(q.version, ecc);
  const total = raw.length;
  const { blocks } = eccBlocks(q.version, ecc);
  const shortData = Math.floor(dc / blocks);
  const longCount = dc % blocks;
  const lens = Array.from({ length: blocks }, (_, i) => shortData + (i >= blocks - longCount ? 1 : 0));
  const per: number[][] = lens.map(() => []);
  let k = 0;
  for (let i = 0; i < shortData + 1; i++) for (let j = 0; j < blocks; j++) if (i < lens[j]) per[j].push(raw[k++]);
  const data = per.flat();
  // Hata düzeltme sözcükleri her blok için doğru olmalı.
  const eccLen = (total - dc) / blocks;
  const eccStart = dc;
  for (let j = 0; j < blocks; j++) {
    const ec = Array.from({ length: eccLen }, (_, i) => raw[eccStart + i * blocks + j]);
    expect(ec).toEqual(rsRemainder(per[j], eccLen));
  }

  let p = 0;
  const take = (n: number) => {
    let v = 0;
    for (let i = 0; i < n; i++) v = (v << 1) | ((data[(p + i) >> 3] >> (7 - ((p + i) & 7))) & 1);
    p += n;
    return v;
  };
  expect(take(4)).toBe(0b0100);
  const len = take(q.version < 10 ? 8 : 16);
  const bytes = Array.from({ length: len }, () => take(8));
  const text = decodeURIComponent(bytes.map((b) => '%' + b.toString(16).padStart(2, '0')).join(''));
  return { ecc, mask, text };
}

describe('kare kod', () => {
  test('Reed–Solomon: standarttaki HELLO WORLD 1-M örneği', () => {
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    expect(rsRemainder(data, 10)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });

  test('biçim ve sürüm bilgisi bilinen değerlerle aynı', () => {
    expect(formatBits('L', 0).toString(2).padStart(15, '0')).toBe('111011111000100');
    expect(formatBits('M', 0).toString(2).padStart(15, '0')).toBe('101010000010010');
    expect(formatBits('Q', 0).toString(2).padStart(15, '0')).toBe('011010101011111');
    expect(formatBits('H', 0).toString(2).padStart(15, '0')).toBe('001011010001001');
    expect(versionBits(7).toString(2).padStart(18, '0')).toBe('000111110010010100');
    expect(versionBits(40).toString(2).padStart(18, '0')).toBe('101000110001101001');
  });

  test('kapasiteler standart tabloyla aynı', () => {
    expect([byteCapacity(1, 'L'), byteCapacity(1, 'M'), byteCapacity(1, 'Q'), byteCapacity(1, 'H')]).toEqual([17, 14, 11, 7]);
    expect(byteCapacity(5, 'M')).toBe(84);
    expect(byteCapacity(10, 'M')).toBe(213);
    expect(byteCapacity(40, 'L')).toBe(2953);
    expect(byteCapacity(40, 'H')).toBe(1273);
    expect(alignmentPositions(7)).toEqual([6, 22, 38]);
    expect(alignmentPositions(32)).toEqual([6, 34, 60, 86, 112, 138]);
  });

  test('üretilen kod geri okununca aynı metni verir (her maske, farklı uzunluklar)', () => {
    const texts = ['https://fztg2h6ztt-debug.github.io/emlak-crm-mobil/', 'Emlak CRM ğüşiöç', 'x'.repeat(150), 'https://apps.apple.com/tr/app/emlak-crm/id1234567890'];
    for (const t of texts)
      for (let mk = 0; mk < 8; mk++) {
        const q = makeQr(t, 'M', mk);
        const r = readBack(q);
        expect(r).toEqual({ ecc: 'M', mask: mk, text: t });
      }
    const big = makeQr('y'.repeat(400), 'L');
    expect(big.version).toBeGreaterThanOrEqual(7);
    expect(readBack(big).text).toBe('y'.repeat(400));
  });

  test('en küçük uygun sürüm ve bulucu desenleri', () => {
    const q = makeQr(APP_WEB_URL);
    expect(q.version).toBe(4);
    expect(q.size).toBe(33);
    for (const [cx, cy] of [[3, 3], [q.size - 4, 3], [3, q.size - 4]]) {
      expect(q.modules[cy][cx]).toBe(true);
      expect(q.modules[cy][cx + 2]).toBe(false);
      expect(q.modules[cy][cx + 3]).toBe(true);
    }
    expect(qrPath(q).startsWith('M4 4h7')).toBe(true);
  });

  test('yükleme adresi: App Store bağlantısı yokken web sürümü', () => {
    expect(installUrl('')).toBe(APP_WEB_URL);
    expect(installUrl()).toBe('https://apps.apple.com/tr/app/id6846528890');
    expect(installUrl('https://apps.apple.com/tr/app/x/id1')).toBe('https://apps.apple.com/tr/app/x/id1');
  });
});
