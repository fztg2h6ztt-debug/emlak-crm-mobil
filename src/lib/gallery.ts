/** Büyük fotoğraf görünümünde sıra hesabı (döngüsüz: ilk/son fotoğrafta durur). */
export function clampIndex(i: number, count: number): number {
  if (count <= 0 || !Number.isFinite(i)) return 0;
  return Math.min(count - 1, Math.max(0, Math.round(i)));
}

/** Kaydırma konumundan hangi fotoğrafın ortada olduğu. */
export function indexFromOffset(x: number, pageWidth: number, count: number): number {
  if (pageWidth <= 0) return 0;
  return clampIndex(x / pageWidth, count);
}

/** "2 / 5" gibi sayaç; tek fotoğrafta boş. */
export function counterText(i: number, count: number): string {
  return count > 1 ? `${clampIndex(i, count) + 1} / ${count}` : '';
}
