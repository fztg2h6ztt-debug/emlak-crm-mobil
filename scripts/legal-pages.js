// Yasal sayfalardaki (kvkk.html, gizlilik.html, kosullar.html) veri sorumlusu bilgilerini legal.json'dan doldurur.
// {{alan}} değerle değişir; <!--if:alan-->...<!--/if:alan--> bloğu alan boşsa tümüyle silinir.
// Değerler HTML'e güvenli yazılır. build-pages.js derlemeden sonra çağırır.
const fs = require('fs');
const path = require('path');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function fillLegal(html, legal) {
  const val = (k) => (typeof legal[k] === 'string' ? legal[k].trim() : '');
  let out = html.replace(/<!--if:(\w+)-->([\s\S]*?)<!--\/if:\1-->/g, (_, k, inner) => (val(k) ? inner : ''));
  out = out.replace(/\{\{(\w+)\}\}/g, (_, k) => esc(val(k)));
  return out;
}

const LEGAL_PAGES = ['kvkk.html', 'gizlilik.html', 'kosullar.html'];

function fillLegalPages(dir, legal = require(path.join(__dirname, '..', 'legal.json'))) {
  for (const f of LEGAL_PAGES) {
    const p = path.join(dir, f);
    if (fs.existsSync(p)) fs.writeFileSync(p, fillLegal(fs.readFileSync(p, 'utf8'), legal));
  }
}

module.exports = { fillLegal, fillLegalPages, LEGAL_PAGES };
