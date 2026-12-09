// Web sürümünü GitHub Pages için docs/ klasörüne derler.
// Kullanım: npm run build:pages  (adres: https://<kullanıcı>.github.io/emlak-crm-mobil/)
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const base = process.env.WEB_BASE_URL || '/emlak-crm-mobil';
const out = path.join(__dirname, '..', 'docs');
fs.rmSync(out, { recursive: true, force: true });
// Taban adres yalnızca bu derleme için app.json'a yazılır, sonra eski haline döner.
// (app.config.js kullanılmıyor: EAS proje kimliğini app.json'a kendisi yazabilsin diye.)
const appJson = path.join(__dirname, '..', 'app.json');
const original = fs.readFileSync(appJson, 'utf8');
const cfg = JSON.parse(original);
cfg.expo.experiments = { ...cfg.expo.experiments, baseUrl: base };
fs.writeFileSync(appJson, JSON.stringify(cfg, null, 2) + '\n');
try {
  execSync(`npx expo export --platform web --output-dir docs`, { stdio: 'inherit' });
} finally {
  fs.writeFileSync(appJson, original);
}

const index = path.join(out, 'index.html');
const html = fs.readFileSync(index, 'utf8').replaceAll('%BASE%', base);
fs.writeFileSync(index, html);
// Pages bilinmeyen adreste 404.html verir; uygulama kendi yönlendirmesini yapsın diye aynı sayfa.
fs.writeFileSync(path.join(out, '404.html'), html);
// _expo klasörü alt çizgiyle başladığı için Jekyll'i kapat.
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log(`docs/ hazır (taban adres ${base}).`);
