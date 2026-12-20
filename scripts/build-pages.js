// Web sürümünü GitHub Pages için docs/ klasörüne derler.
// Kullanım: npm run build:pages  (adres: https://<kullanıcı>.github.io/emlak-crm-mobil/)
// Firmaya özel sürüm: EXPO_PUBLIC_BRAND=mostar npm run build:pages
//   → docs/mostar/ (adres: .../emlak-crm-mobil/mostar/); standart sürüme dokunmaz.
const { execSync } = require('child_process');
const { fillLegalPages } = require('./legal-pages');
const fs = require('fs');
const path = require('path');

const brand = (process.env.EXPO_PUBLIC_BRAND || '').toLowerCase();
const root = process.env.WEB_BASE_URL || '/emlak-crm-mobil';
const base = brand ? `${root}/${brand}` : root;
const docs = path.join(__dirname, '..', 'docs');
const out = brand ? path.join(docs, brand) : docs;
const brandDir = brand ? path.join(__dirname, '..', 'assets', 'brands', brand) : '';
if (brand && !fs.existsSync(brandDir)) throw new Error(`assets/brands/${brand} yok`);

// Standart derleme docs/ içini yeniler ama firma klasörlerini (docs/<firma>/) korur.
// expo export çıktı klasörünü tümüyle sildiği için firma klasörleri derleme süresince kenara alınır.
// fg-hair: kuafor/ klasöründeki ayrı FG Hair Studio randevu uygulaması (kendi derleme betiği var).
const OTHER_APPS = ['fg-hair'];
const keep = brand ? [] : [...(fs.existsSync(path.join(__dirname, '..', 'assets', 'brands')) ? fs.readdirSync(path.join(__dirname, '..', 'assets', 'brands')) : []), ...OTHER_APPS].filter((f) => fs.existsSync(path.join(docs, f)));
const aside = keep.length ? fs.mkdtempSync(path.join(require('os').tmpdir(), 'pages-')) : '';
for (const f of keep) fs.cpSync(path.join(docs, f), path.join(aside, f), { recursive: true });
if (brand) fs.rmSync(out, { recursive: true, force: true });
else if (fs.existsSync(docs)) for (const f of fs.readdirSync(docs)) fs.rmSync(path.join(docs, f), { recursive: true, force: true });
// Taban adres yalnızca bu derleme için app.json'a yazılır, sonra eski haline döner.
// (app.config.js kullanılmıyor: EAS proje kimliğini app.json'a kendisi yazabilsin diye.)
const appJson = path.join(__dirname, '..', 'app.json');
const original = fs.readFileSync(appJson, 'utf8');
const cfg = JSON.parse(original);
cfg.expo.experiments = { ...cfg.expo.experiments, baseUrl: base };
fs.writeFileSync(appJson, JSON.stringify(cfg, null, 2) + '\n');
try {
  execSync(`npx expo export --platform web --output-dir ${path.relative(path.join(__dirname, '..'), out)}`, { stdio: 'inherit' });
} finally {
  fs.writeFileSync(appJson, original);
  for (const f of keep) {
    fs.rmSync(path.join(docs, f), { recursive: true, force: true });
    fs.cpSync(path.join(aside, f), path.join(docs, f), { recursive: true });
  }
  if (aside) fs.rmSync(aside, { recursive: true, force: true });
}

const index = path.join(out, 'index.html');
let html = fs.readFileSync(index, 'utf8').replaceAll('%BASE%', base);

// Tarayıcılar (özellikle Safari) sekme simgesini uzun süre kendi önbelleğinde tutar. Simge adresine sürüm eklenir;
// simge değişince ICON_VERSION artırılır ve tarayıcı yenisini indirir.
const ICON_VERSION = 'valen1';
html = html
  .replace(/(href="[^"]*\/(?:favicon\.ico|apple-touch-icon\.png|manifest\.json))"/g, `$1?v=${ICON_VERSION}"`)
  .replace('<link rel="icon"', `<link rel="icon" type="image/png" sizes="192x192" href="${base}/icon-192.png?v=${ICON_VERSION}" />\n    <link rel="icon"`);

if (brand) {
  // Firma simgeleri, adı ve renkleri: ana ekrana eklenince bu görünsün.
  const theme = require(path.join(brandDir, 'web.json'));
  for (const f of fs.readdirSync(brandDir)) if (/^(icon-\d+\.png|apple-touch-icon\.png|favicon\.ico)$/.test(f)) fs.copyFileSync(path.join(brandDir, f), path.join(out, f));
  const manifest = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8'));
  Object.assign(manifest, { name: theme.name, short_name: theme.shortName, background_color: theme.background, theme_color: theme.themeColor });
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  html = html
    .replace(/<title>[^<]*<\/title>/, `<title>${theme.name}</title>`)
    .replace(/(apple-mobile-web-app-title" content=")[^"]*/, `$1${theme.shortName}`)
    .replace(/background: #E7E4DF/, `background: ${theme.background}`)
    .replace(/(name="theme-color" content=")[^"]*/, `$1${theme.themeColor}`);
}

fs.writeFileSync(index, html);
// Yasal sayfalara veri sorumlusu bilgisi (legal.json) yazılır.
fillLegalPages(out);
// Pages bilinmeyen adreste 404.html verir; uygulama kendi yönlendirmesini yapsın diye aynı sayfa.
// Firma sürümünde kökteki 404.html standart sürüme aittir, ona dokunulmaz.
if (!brand) fs.writeFileSync(path.join(out, '404.html'), html);
// _expo klasörü alt çizgiyle başladığı için Jekyll'i kapat.
fs.writeFileSync(path.join(docs, '.nojekyll'), '');
console.log(`${path.relative(path.join(__dirname, '..'), out)}/ hazır (taban adres ${base}).`);
