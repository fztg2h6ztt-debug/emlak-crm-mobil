// Logolu sunumu tarayıcıda tuvale çizip PDF dosyasına çevirir (yalnız web).
// Yazdırma penceresine gerek kalmaz: dosya doğrudan kaydedilir ya da paylaş menüsüyle gönderilir.
import { buildPdf, pdfFileName, type PdfPage } from '../lib/pdf';
import type { PresentationData } from '../lib/presentation';

const W = 1240; // A4, yaklaşık 150 dpi
const H = 1754;
const M = 90; // kenar boşluğu
const CW = W - M * 2;
const FONT = '-apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif';
const INK = '#1b1a18';
const MUTED = '#666666';
const LINE = '#e3e0da';

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const t = setTimeout(() => resolve(null), 10000);
    img.onload = () => {
      clearTimeout(t);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(t);
      resolve(null);
    };
    img.src = src;
  });
}

/** Resmi kutuyu dolduracak biçimde, taşan kısmı keserek çizer. */
function drawCover(c: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, r = 12) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / s;
  const sh = h / s;
  c.save();
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h); // eski Safari
  c.clip();
  c.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
  c.restore();
}

export function wrap(c: CanvasRenderingContext2D, text: string, width: number): string[] {
  const out: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push('');
      continue;
    }
    let line = '';
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (c.measureText(next).width <= width || !line) line = next;
      else {
        out.push(line);
        line = w;
      }
    }
    out.push(line);
  }
  return out;
}

/** Sunumu A4 sayfalara çizer ve PDF dosyası döndürür. Yüklenemeyen fotoğraflar atlanır. */
export async function presentationPdf(d: PresentationData): Promise<File> {
  const [logo, ...photos] = await Promise.all([loadImage(d.logo), ...d.photos.map(loadImage)]);
  const imgs = photos.filter((x): x is HTMLImageElement => !!x);

  const pages: HTMLCanvasElement[] = [];
  let c!: CanvasRenderingContext2D;
  let y = 0;
  const newPage = () => {
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    c = cv.getContext('2d')!;
    c.fillStyle = '#fff';
    c.fillRect(0, 0, W, H);
    c.textBaseline = 'top';
    pages.push(cv);
    y = M;
  };
  const need = (h: number) => {
    if (y + h > H - M - 50) newPage();
  };
  const font = (size: number, weight = 400) => {
    c.font = `${weight} ${size}px ${FONT}`;
  };
  newPage();

  // Üst bilgi: logo ya da ofis adı solda, iletişim sağda.
  const contact = [d.agent, d.tel, logo ? d.officeName : ''].filter(Boolean);
  let headH = 88;
  if (logo) {
    const s = Math.min(88 / logo.naturalHeight, 340 / logo.naturalWidth, 1.5);
    const lw = logo.naturalWidth * s;
    const lh = logo.naturalHeight * s;
    c.drawImage(logo, M, y + (88 - lh) / 2, lw, lh);
  } else {
    font(36, 800);
    c.fillStyle = INK;
    c.fillText(d.officeName, M, y + 22, CW * 0.6);
  }
  font(21);
  c.fillStyle = INK;
  c.textAlign = 'right';
  contact.forEach((t, i) => c.fillText(t, W - M, y + 44 - contact.length * 16 + i * 32, CW * 0.45));
  c.textAlign = 'left';
  headH = Math.max(headH, contact.length * 32);
  y += headH + 16;
  c.fillStyle = INK;
  c.fillRect(M, y, CW, 3);
  y += 30;

  font(38, 700);
  for (const line of wrap(c, d.heading, CW)) {
    need(48);
    c.fillStyle = INK;
    c.fillText(line, M, y);
    y += 48;
  }
  if (d.place) {
    font(23);
    c.fillStyle = MUTED;
    c.fillText(d.place, M, y + 4, CW);
    y += 44;
  }
  font(44, 800);
  c.fillStyle = INK;
  c.fillText(d.price, M, y + 8, CW);
  y += 78;

  const [cover, ...rest] = imgs;
  if (cover) {
    const ch = Math.round(CW * 0.56);
    need(ch);
    drawCover(c, cover, M, y, CW, ch);
    y += ch + 12;
  }
  const gap = 12;
  const gw = (CW - gap * 2) / 3;
  const gh = 190;
  for (let i = 0; i < rest.length; i += 3) {
    need(gh);
    rest.slice(i, i + 3).forEach((img, j) => drawCover(c, img, M + j * (gw + gap), y, gw, gh, 9));
    y += gh + gap;
  }
  y += 16;

  font(22);
  for (const [k, v] of d.specs) {
    need(52);
    c.fillStyle = MUTED;
    c.fillText(k, M + 12, y + 14, CW * 0.38);
    c.fillStyle = INK;
    c.fillText(v, M + CW * 0.4, y + 14, CW * 0.58);
    y += 52;
    c.fillStyle = LINE;
    c.fillRect(M, y - 1, CW, 2);
  }
  y += 24;

  if (d.desc) {
    font(22);
    for (const line of wrap(c, d.desc, CW)) {
      need(34);
      c.fillStyle = INK;
      c.fillText(line, M, y);
      y += 34;
    }
  }

  // Her sayfanın altında ofis adı, tarih ve sayfa numarası.
  pages.forEach((cv, i) => {
    const p = cv.getContext('2d')!;
    p.fillStyle = LINE;
    p.fillRect(M, H - M - 30, CW, 2);
    p.font = `400 19px ${FONT}`;
    p.fillStyle = '#777777';
    p.textBaseline = 'top';
    p.textAlign = 'left';
    p.fillText(d.officeName, M, H - M - 16, CW * 0.6);
    p.textAlign = 'right';
    p.fillText(pages.length > 1 ? `${d.date} · ${i + 1}/${pages.length}` : d.date, W - M, H - M - 16);
  });

  const out: PdfPage[] = [];
  for (const cv of pages) {
    const blob = await new Promise<Blob>((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('jpeg'))), 'image/jpeg', 0.86));
    out.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: W, height: H });
  }
  const bytes = buildPdf(out);
  return new File([bytes as BlobPart], pdfFileName(d.heading || d.officeName), { type: 'application/pdf' });
}

/** iPhone ve iPad'de indirme bağlantısı uygulamadan çıkarır; orada paylaş menüsü kullanılır. */
export const isIOS = () =>
  typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

export const canShareFile = (f: File) => {
  try {
    return typeof navigator !== 'undefined' && !!navigator.canShare && navigator.canShare({ files: [f] });
  } catch {
    return false;
  }
};

/** Dosyayı bilgisayara indirir; sayfadan ayrılmaz. */
export function downloadFile(f: File) {
  const url = URL.createObjectURL(f);
  const a = document.createElement('a');
  a.href = url;
  a.download = f.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
