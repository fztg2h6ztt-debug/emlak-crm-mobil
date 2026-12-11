// Sözleşme ve belgeleri tarayıcıda tuvale çizip logolu PDF dosyasına çevirir (yalnız web).
// Sunum PDF'iyle aynı altyapı: her sayfa bir JPEG, lib/pdf.ts ile tek dosyada birleşir.
import type { DocData } from '../lib/contracts';
import { buildPdf, pdfFileName, type PdfPage } from '../lib/pdf';
import { loadImage, wrap } from './presentationPdf';

const W = 1240;
const H = 1754;
const M = 90;
const CW = W - M * 2;
const FOOT = 120;
const FONT = '-apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif';
const INK = '#1b1a18';
const MUTED = '#666666';
const LINE = '#e3e0da';

export async function docPdf(d: DocData): Promise<File> {
  const logo = await loadImage(d.logo);
  const pages: HTMLCanvasElement[] = [];
  let c!: CanvasRenderingContext2D;
  let y = 0;
  const font = (size: number, weight = 400) => {
    c.font = `${weight} ${size}px ${FONT}`;
  };
  const header = () => {
    const contact = [d.agent, d.tel, logo ? d.officeName : ''].filter(Boolean);
    if (logo) {
      const s = Math.min(80 / logo.naturalHeight, 320 / logo.naturalWidth, 1.5);
      c.drawImage(logo, M, y + (80 - logo.naturalHeight * s) / 2, logo.naturalWidth * s, logo.naturalHeight * s);
    } else {
      font(32, 800);
      c.fillStyle = INK;
      c.fillText(d.officeName, M, y + 22, CW * 0.6);
    }
    font(20);
    c.fillStyle = INK;
    c.textAlign = 'right';
    contact.forEach((t, i) => c.fillText(t, W - M, y + 40 - contact.length * 15 + i * 30, CW * 0.45));
    c.textAlign = 'left';
    y += Math.max(80, contact.length * 30) + 14;
    c.fillRect(M, y, CW, 3);
    y += 30;
  };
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
    header();
  };
  const need = (h: number) => {
    if (y + h > H - M - FOOT) newPage();
  };
  newPage();

  font(36, 800);
  c.fillStyle = INK;
  c.textAlign = 'center';
  for (const line of wrap(c, d.title, CW)) {
    c.fillText(line, W / 2, y);
    y += 46;
  }
  if (d.subtitle) {
    font(21);
    c.fillStyle = MUTED;
    c.fillText(d.subtitle, W / 2, y + 2, CW);
    y += 38;
  }
  c.textAlign = 'left';
  y += 14;

  for (const s of d.sections) {
    if (s.heading) {
      need(90);
      font(23, 700);
      c.fillStyle = INK;
      c.fillText(s.heading, M, y);
      y += 38;
    }
    for (const [k, v] of s.rows ?? []) {
      font(20);
      const lines = wrap(c, v, CW * 0.6);
      const h = Math.max(1, lines.length) * 28 + 14;
      need(h);
      c.fillStyle = MUTED;
      c.fillText(k, M + 8, y + 7, CW * 0.37);
      c.fillStyle = INK;
      lines.forEach((t, i) => c.fillText(t, M + CW * 0.39, y + 7 + i * 28));
      y += h;
      c.fillStyle = LINE;
      c.fillRect(M, y - 1, CW, 2);
    }
    if (s.rows?.length) y += 10;
    for (const p of s.paras ?? []) {
      font(20);
      for (const line of wrap(c, p, CW)) {
        need(30);
        c.fillStyle = INK;
        c.fillText(line, M, y);
        y += 30;
      }
      y += 10;
    }
    y += 16;
  }

  // İmza kutuları; sığmazsa yeni sayfaya geçer.
  const n = Math.max(1, d.signs.length);
  const gap = 24;
  const bw = (CW - gap * (n - 1)) / n;
  need(190);
  d.signs.forEach((sg, i) => {
    const x = M + i * (bw + gap);
    c.strokeStyle = LINE;
    c.lineWidth = 2;
    c.strokeRect(x, y, bw, 170);
    font(19, 700);
    c.fillStyle = INK;
    c.fillText(sg.role, x + 14, y + 14, bw - 28);
    font(19);
    c.fillStyle = MUTED;
    c.fillText(sg.name || 'Adı soyadı:', x + 14, y + 44, bw - 28);
    c.fillText('Tarih ve imza', x + 14, y + 140, bw - 28);
  });
  y += 190;

  pages.forEach((cv, i) => {
    const p = cv.getContext('2d')!;
    p.textBaseline = 'top';
    p.fillStyle = LINE;
    p.fillRect(M, H - M - FOOT + 10, CW, 2);
    p.font = `400 16px ${FONT}`;
    p.fillStyle = '#777777';
    p.textAlign = 'left';
    wrap(p, d.notice, CW).slice(0, 3).forEach((t, j) => p.fillText(t, M, H - M - FOOT + 24 + j * 22));
    p.font = `400 18px ${FONT}`;
    p.fillText(d.officeName, M, H - M - 16, CW * 0.6);
    p.textAlign = 'right';
    p.fillText(pages.length > 1 ? `${d.date} · ${i + 1}/${pages.length}` : d.date, W - M, H - M - 16);
  });

  const out: PdfPage[] = [];
  for (const cv of pages) {
    const blob = await new Promise<Blob>((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('jpeg'))), 'image/jpeg', 0.88));
    out.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: W, height: H });
  }
  return new File([buildPdf(out) as BlobPart], pdfFileName(d.fileTitle || d.title), { type: 'application/pdf' });
}
