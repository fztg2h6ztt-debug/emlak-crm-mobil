// FG Hair Studio randevu denemesini GitHub Pages için docs/fg-hair/ klasörüne derler.
// Kullanım (kuafor/ içinde): npm run build:pages → adres https://<kullanıcı>.github.io/emlak-crm-mobil/fg-hair/
// Emlak CRM'in docs/ dosyalarına ve docs/mostar'a dokunmaz.
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const app = path.join(__dirname, '..');
const out = path.join(app, '..', 'docs', 'fg-hair');
const base = (process.env.WEB_BASE_URL || '/emlak-crm-mobil') + '/fg-hair';

fs.rmSync(out, { recursive: true, force: true });
const appJson = path.join(app, 'app.json');
const original = fs.readFileSync(appJson, 'utf8');
const cfg = JSON.parse(original);
cfg.expo.experiments = { ...cfg.expo.experiments, baseUrl: base };
fs.writeFileSync(appJson, JSON.stringify(cfg, null, 2) + '\n');
try {
  execSync(`npx expo export --platform web --output-dir ${path.relative(app, out)}`, { cwd: app, stdio: 'inherit' });
} finally {
  fs.writeFileSync(appJson, original);
}

const html = fs.readFileSync(path.join(out, 'index.html'), 'utf8').replaceAll('%BASE%', base);
fs.writeFileSync(path.join(out, 'index.html'), html);
// Pages bilinmeyen adreste kökteki 404.html'i (Emlak CRM) verir. Bu yüzden salon paneli ve
// "Randevularım" için aynı sayfanın kopyası kendi klasörüne konur; yenileyince de açılsınlar.
for (const dir of ['salon', 'randevularim']) {
  fs.mkdirSync(path.join(out, dir), { recursive: true });
  fs.writeFileSync(path.join(out, dir, 'index.html'), html);
}
fs.copyFileSync(path.join(app, 'assets', 'favicon.ico'), path.join(out, 'favicon.ico'));
console.log(`docs/fg-hair/ hazır (taban adres ${base}).`);
