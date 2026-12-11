// Logolu portföy sunumu: yazdırılıp PDF olarak kaydedilen tek sayfalık HTML.
import type { Listing, Office } from '../data/types';
import { fdate, money, today } from './format';
import { listingPhotos } from './rows';

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Yalnızca https ve uygulamanın kendi data: görselleri; başka adresler sunuma girmez. */
const safeImg = (u?: string) => (u && (/^https:\/\//i.test(u) || /^data:image\/(png|jpe?g|webp);base64,/i.test(u)) ? u : '');

export function presentationHtml(l: Listing, o: Office, logo?: string): string {
  const photos = listingPhotos(l).map(safeImg).filter(Boolean).slice(0, 7);
  const place = [l.district, l.hood, l.city && l.city !== 'İstanbul' ? l.city : ''].filter(Boolean).join(' / ');
  const rows: [string, string | number | undefined][] = [
    ['İşlem', l.deal],
    ['Tip', l.type],
    ['Oda', l.rooms],
    ['Brüt m²', l.gross],
    ['Net m²', l.net],
    ['Kat', l.floor],
    ['Bina yaşı', l.age],
    ['Isıtma', l.heat],
  ];
  const spec = rows
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`)
    .join('');
  const logoImg = safeImg(logo);
  const head = logoImg ? `<img class="logo" src="${esc(logoImg)}" alt="">` : `<div class="office">${esc(o.name)}</div>`;
  const [cover, ...rest] = photos;
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(l.title)} · ${esc(o.name)}</title>
<style>
@page{size:A4;margin:14mm}
*{box-sizing:border-box}body{font-family:-apple-system,Helvetica,Arial,sans-serif;color:#1b1a18;margin:0;padding:18px;max-width:820px;margin:auto}
header{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #1b1a18;padding-bottom:10px;margin-bottom:16px}
.logo{max-height:56px;max-width:220px}.office{font-weight:800;font-size:22px}
.contact{text-align:right;font-size:13px;line-height:1.5}
h1{font-size:24px;margin:0 0 4px}.place{color:#666;margin:0 0 12px}
.price{font-size:28px;font-weight:800;margin:6px 0 14px}
.cover{width:100%;max-height:380px;object-fit:cover;border-radius:8px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:6px}.grid img{width:100%;height:120px;object-fit:cover;border-radius:6px}
table{border-collapse:collapse;width:100%;margin:14px 0}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid #e3e0da;font-size:14px}th{color:#666;font-weight:500;width:40%}
.desc{white-space:pre-wrap;font-size:14px;line-height:1.55}
footer{margin-top:18px;padding-top:8px;border-top:1px solid #e3e0da;font-size:12px;color:#777;display:flex;justify-content:space-between}
.print{position:fixed;right:16px;bottom:16px;background:#1b1a18;color:#fff;border:0;border-radius:8px;padding:12px 16px;font-size:15px}
@media print{.print{display:none}body{padding:0}}
</style></head><body>
<header>${head}<div class="contact">${esc(o.agent)}${o.agent ? '<br>' : ''}${esc(o.tel)}${logoImg ? `<br>${esc(o.name)}` : ''}</div></header>
<h1>${esc(l.title)}</h1><p class="place">${esc(place)}</p>
<div class="price">${esc(money(l.price, l.currency))}${l.deal === 'Kiralık' ? ' /ay' : ''}</div>
${cover ? `<img class="cover" src="${esc(cover)}" alt="">` : ''}
${rest.length ? `<div class="grid">${rest.map((p) => `<img src="${esc(p)}" alt="">`).join('')}</div>` : ''}
<table>${spec}</table>
${l.desc ? `<div class="desc">${esc(l.desc)}</div>` : ''}
<footer><span>${esc(o.name)}</span><span>${esc(fdate(today()))}</span></footer>
<button class="print" onclick="window.print()">PDF olarak kaydet</button>
</body></html>`;
}
