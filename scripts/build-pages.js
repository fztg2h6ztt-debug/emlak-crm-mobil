// Web sürümünü GitHub Pages için docs/ klasörüne derler.
// Kullanım: npm run build:pages  (adres: https://<kullanıcı>.github.io/emlak-crm-mobil/)
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const base = process.env.WEB_BASE_URL || '/emlak-crm-mobil';
const out = path.join(__dirname, '..', 'docs');
fs.rmSync(out, { recursive: true, force: true });
execSync(`npx expo export --platform web --output-dir docs`, { stdio: 'inherit', env: { ...process.env, WEB_BASE_URL: base } });

const index = path.join(out, 'index.html');
const html = fs.readFileSync(index, 'utf8').replaceAll('%BASE%', base);
fs.writeFileSync(index, html);
// Pages bilinmeyen adreste 404.html verir; uygulama kendi yönlendirmesini yapsın diye aynı sayfa.
fs.writeFileSync(path.join(out, '404.html'), html);
// _expo klasörü alt çizgiyle başladığı için Jekyll'i kapat.
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log(`docs/ hazır (taban adres ${base}).`);
