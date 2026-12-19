// Logolu portföy sunumu: uygulama içinde gösterilip yazdırılarak PDF olarak kaydedilen tek sayfa.
import type { Listing, Office } from '../data/types';
import { fdate, money, today } from './format';
import { listingPhotos } from './rows';
import { BALCONY, dealLabel, FLAGS, KITCHEN, oneOf } from './features';

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Yalnızca https ve uygulamanın kendi data: görselleri; başka adresler sunuma girmez. */
const safeImg = (u?: string) => (u && (/^https:\/\//i.test(u) || /^data:image\/(png|jpe?g|webp);base64,/i.test(u)) ? u : '');

/** Sunumda yer alan bilgiler; ekrandaki görünüm de PDF dosyası da bundan çizilir. */
export type PresentationData = {
  title: string;
  heading: string;
  place: string;
  price: string;
  officeName: string;
  agent: string;
  tel: string;
  logo: string;
  photos: string[];
  specs: [string, string][];
  desc: string;
  date: string;
};

export function presentationData(l: Listing, o: Office, logo?: string): PresentationData {
  const rows: [string, string | number | undefined][] = [
    ['İşlem', dealLabel(l)],
    ['Tip', l.type],
    ['Oda', l.rooms],
    ['Brüt m²', l.gross],
    ['Net m²', l.net],
    ['Kat', l.floor],
    ['Kat sayısı', l.floors],
    ['Mutfak', oneOf(l.features, KITCHEN).replace(' mutfak', '')],
    ['Balkon', oneOf(l.features, BALCONY)],
    ['Bina yaşı', l.age],
    ['Isıtma', l.heat],
    ['Özellikler', l.features?.filter((x) => !FLAGS.includes(x)).join(', ')],
  ];
  return {
    title: `${l.title} · ${o.name}`,
    heading: l.title || '',
    place: [l.district, l.hood, l.city && l.city !== 'İstanbul' ? l.city : ''].filter(Boolean).join(' / '),
    price: `${money(l.price, l.currency)}${l.deal === 'Kiralık' ? ' /ay' : ''}`,
    officeName: o.name || '',
    agent: o.agent || '',
    tel: o.tel || '',
    logo: safeImg(logo),
    photos: listingPhotos(l).map(safeImg).filter(Boolean).slice(0, 7),
    specs: rows.filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)]),
    desc: l.desc || '',
    date: fdate(today()),
  };
}

/** Sunumun stil ve gövdesi; uygulama içindeki sunum ekranı bunları sayfaya yerleştirip yazdırır. */
export function presentationParts(l: Listing, o: Office, logo?: string): { title: string; css: string; html: string } {
  const d = presentationData(l, o, logo);
  const spec = d.specs.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
  const logoImg = d.logo;
  const head = logoImg ? `<img class="logo" src="${esc(logoImg)}" alt="">` : `<div class="office">${esc(d.officeName)}</div>`;
  const [cover, ...rest] = d.photos;
  const css = `@page{size:A4;margin:14mm}
.pres,.pres *{box-sizing:border-box}
.pres{font-family:-apple-system,Helvetica,Arial,sans-serif;color:#1b1a18;padding:18px;max-width:820px;margin:0 auto;background:#fff}
.pres header{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #1b1a18;padding-bottom:10px;margin-bottom:16px}
.pres .logo{max-height:56px;max-width:220px}.pres .office{font-weight:800;font-size:22px}
.pres .contact{text-align:right;font-size:13px;line-height:1.5}
.pres h1{font-size:24px;margin:0 0 4px}.pres .place{color:#666;margin:0 0 12px}
.pres .price{font-size:28px;font-weight:800;margin:6px 0 14px}
.pres .cover{width:100%;max-height:380px;object-fit:cover;border-radius:8px}
.pres .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:6px}.pres .grid img{width:100%;height:120px;object-fit:cover;border-radius:6px}
.pres table{border-collapse:collapse;width:100%;margin:14px 0}.pres th,.pres td{text-align:left;padding:7px 8px;border-bottom:1px solid #e3e0da;font-size:14px}.pres th{color:#666;font-weight:500;width:40%}
.pres .desc{white-space:pre-wrap;font-size:14px;line-height:1.55}
.pres footer{margin-top:18px;padding-top:8px;border-top:1px solid #e3e0da;font-size:12px;color:#777;display:flex;justify-content:space-between}
@media print{.pres{padding:0;max-width:none}}`;
  const html = `<div class="pres">
<header>${head}<div class="contact">${esc(d.agent)}${d.agent ? '<br>' : ''}${esc(d.tel)}${logoImg ? `<br>${esc(d.officeName)}` : ''}</div></header>
<h1>${esc(d.heading)}</h1><p class="place">${esc(d.place)}</p>
<div class="price">${esc(d.price)}</div>
${cover ? `<img class="cover" src="${esc(cover)}" alt="">` : ''}
${rest.length ? `<div class="grid">${rest.map((p) => `<img src="${esc(p)}" alt="">`).join('')}</div>` : ''}
<table>${spec}</table>
${d.desc ? `<div class="desc">${esc(d.desc)}</div>` : ''}
<footer><span>${esc(d.officeName)}</span><span>${esc(d.date)}</span></footer>
</div>`;
  return { title: d.title, css, html };
}

/** Tek başına açılabilen tam sayfa (dışa aktarma ve testler için). */
export function presentationHtml(l: Listing, o: Office, logo?: string): string {
  const p = presentationParts(l, o, logo);
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.title)}</title><style>body{margin:0}${p.css}</style></head><body>${p.html}</body></html>`;
}
