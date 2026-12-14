// Fotoğraf üzerine çizim: arsa, daire sınırı, ok ve yazı.
// Bütün koordinatlar fotoğrafa göre 0–1 arasında tutulur; ekranda gösterirken ve
// tam çözünürlükte kaydederken aynı şekiller yalnızca ölçeklenir.

export type Pt = { x: number; y: number };

export type Shape =
  | { kind: 'pen'; color: string; w: number; pts: Pt[] }
  | { kind: 'line'; color: string; w: number; a: Pt; b: Pt; arrow: boolean }
  | { kind: 'area'; color: string; w: number; pts: Pt[]; closed: boolean }
  | { kind: 'text'; color: string; size: number; at: Pt; text: string };

export const SKETCH_COLORS = ['#E8392B', '#FFC93C', '#FFFFFF', '#2EBD6B', '#2F7DE1', '#141210'] as const;
export const COLOR_NAMES: Record<string, string> = {
  '#E8392B': 'Kırmızı', '#FFC93C': 'Sarı', '#FFFFFF': 'Beyaz', '#2EBD6B': 'Yeşil', '#2F7DE1': 'Mavi', '#141210': 'Siyah',
};
/** Çizgi kalınlıkları, fotoğraf genişliğine oranla. */
export const WIDTHS = { ince: 0.004, orta: 0.008, kalin: 0.014 } as const;
export type WidthName = keyof typeof WIDTHS;
/** Yazı boyu, fotoğraf genişliğine oranla. */
export const TEXT_SIZES = { ince: 0.035, orta: 0.05, kalin: 0.07 } as const;

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Ekrandaki dokunuşu fotoğraf koordinatına çevirir. */
export const toUnit = (x: number, y: number, w: number, h: number): Pt => ({ x: clamp01(w ? x / w : 0), y: clamp01(h ? y / h : 0) });

/** Kalem izini sadeleştirir: bir öncekine çok yakın noktalar atılır (dosya küçük, çizgi akıcı kalır). */
export function addPoint(pts: Pt[], p: Pt, minDist = 0.003): Pt[] {
  const last = pts[pts.length - 1];
  if (last && Math.hypot(last.x - p.x, last.y - p.y) < minDist) return pts;
  return [...pts, p];
}

/** Noktaları SVG yoluna çevirir; W×H ölçeğinde. */
export function pathD(pts: Pt[], W: number, H: number, close = false): string {
  if (!pts.length) return '';
  const f = (n: number) => Math.round(n * 10) / 10;
  const [a, ...rest] = pts;
  let d = `M${f(a.x * W)} ${f(a.y * H)}`;
  if (!rest.length) d += ` L${f(a.x * W + 0.1)} ${f(a.y * H)}`;
  for (const p of rest) d += ` L${f(p.x * W)} ${f(p.y * H)}`;
  return close ? `${d} Z` : d;
}

/** Ok ucu için iki kanat noktası (b ucunda). len piksel. */
export function arrowHead(a: Pt, b: Pt, W: number, H: number, len: number): [Pt, Pt] {
  const ang = Math.atan2((b.y - a.y) * H, (b.x - a.x) * W);
  const wing = (s: number): Pt => ({ x: b.x * W - len * Math.cos(ang + s), y: b.y * H - len * Math.sin(ang + s) });
  return [wing(Math.PI / 7), wing(-Math.PI / 7)];
}

/** Sınır çiziminde ilk noktaya yeterince yakın dokunuş alanı kapatır. */
export const nearFirst = (pts: Pt[], p: Pt, tol = 0.035) => pts.length >= 3 && Math.hypot(pts[0].x - p.x, pts[0].y - p.y) < tol;

/** Yarı saydam dolgu rengi (#RRGGBB → rgba). */
export function fillOf(hex: string, alpha = 0.22): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return `rgba(232,57,43,${alpha})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Açık renkli yazının altına koyu, koyu yazının altına açık gölge. */
export const haloOf = (hex: string) => (['#FFFFFF', '#FFC93C'].includes(hex.toUpperCase()) ? 'rgba(0,0,0,0.65)' : 'rgba(255,255,255,0.85)');

/** Ekranda fotoğrafın kutuya sığdırılmış boyutu (en-boy oranı korunur). */
export function fit(natW: number, natH: number, maxW: number, maxH: number): { w: number; h: number } {
  if (!natW || !natH) return { w: maxW, h: Math.round((maxW * 3) / 4) };
  const k = Math.min(maxW / natW, maxH / natH);
  return { w: Math.round(natW * k), h: Math.round(natH * k) };
}

/** Kaydedilen dosyanın boyutu: uzun kenar en çok max piksel (yüklemeyi hızlı tutar). */
export function exportSize(natW: number, natH: number, max = 2048): { w: number; h: number } {
  if (!natW || !natH) return { w: max, h: Math.round((max * 3) / 4) };
  const k = Math.min(1, max / Math.max(natW, natH));
  return { w: Math.round(natW * k), h: Math.round(natH * k) };
}

/** Çizimde gerçekten bir şey var mı (yarım kalmış tek noktalı sınır sayılmaz). */
export const hasInk = (shapes: Shape[]) =>
  shapes.some((s) => (s.kind === 'area' ? s.pts.length >= 2 : s.kind === 'text' ? !!s.text.trim() : true));

/** Canvas'a (web) çizer. ctx tarayıcının 2B bağlamı; W×H piksel. */
export function drawShapes(ctx: CanvasLike, shapes: Shape[], W: number, H: number) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of shapes) {
    if (s.kind === 'text') {
      const px = Math.round(s.size * W);
      ctx.font = `700 ${px}px sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(2, px / 7);
      ctx.strokeStyle = haloOf(s.color);
      ctx.strokeText(s.text, s.at.x * W, s.at.y * H);
      ctx.fillStyle = s.color;
      ctx.fillText(s.text, s.at.x * W, s.at.y * H);
      continue;
    }
    ctx.strokeStyle = s.color;
    ctx.lineWidth = Math.max(1, s.w * W);
    const pts = s.kind === 'line' ? [s.a, s.b] : s.pts;
    if (!pts.length) continue;
    ctx.beginPath();
    ctx.moveTo(pts[0].x * W, pts[0].y * H);
    for (const p of pts.slice(1)) ctx.lineTo(p.x * W, p.y * H);
    if (s.kind === 'area' && s.closed) {
      ctx.closePath();
      ctx.fillStyle = fillOf(s.color);
      ctx.fill();
    }
    ctx.stroke();
    if (s.kind === 'line' && s.arrow) {
      const [l, r] = arrowHead(s.a, s.b, W, H, Math.max(10, s.w * W * 4));
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(s.b.x * W, s.b.y * H);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();
    }
  }
}

/** drawShapes'in kullandığı canvas yöntemleri (test için sahte bağlam verilebilir). */
export interface CanvasLike {
  lineCap: string;
  lineJoin: string;
  lineWidth: number;
  strokeStyle: string;
  fillStyle: string;
  font: string;
  textBaseline: string;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
  fill(): void;
  stroke(): void;
  fillText(t: string, x: number, y: number): void;
  strokeText(t: string, x: number, y: number): void;
}
