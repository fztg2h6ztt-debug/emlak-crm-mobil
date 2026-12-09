// Çalıştırma: npm run e2e (Playwright gerekir: npm i -D playwright && npx playwright install chromium).
// Uçtan uca: iki danışman, bir ofis. Hesap aç, ofis kur, davet koduyla katıl, kayıt ekle, ikinci telefonda gör.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { db } = require('./mock-supabase');

const root = path.join(__dirname, 'dist-cloud');
const web = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html');
  r.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : f.endsWith('.ttf') ? 'font/ttf' : 'text/html');
  fs.createReadStream(f).pipe(r);
}).listen(8767);

const results = [];
const ok = (c, msg) => { results.push(`${c ? 'ok  ' : 'FAIL'} ${msg}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const b = await chromium.launch();
  const errs = [];
  const phone = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('dialog', (d) => d.accept());
    return p;
  };
  const shot = (p, n) => p.screenshot({ path: path.join(__dirname, n + '.png') });

  // --- A: hesap aç, ofis kur
  const A = await phone();
  await A.goto('http://localhost:8767/');
  await A.getByText('Hesap aç', { exact: true }).first().click();
  await A.getByLabel?.('Adınız soyadınız');
  const fill = async (p, label, v) => p.locator(`xpath=//*[text()="${label}"]/following-sibling::*[1]`).fill(v);
  await fill(A, 'Adınız soyadınız', 'Ali Deniz');
  await fill(A, 'E-posta', 'ali@ofis.com');
  await fill(A, 'Şifre', '123');
  await A.getByText('Hesap aç', { exact: true }).last().click();
  await wait(300);
  ok(await A.getByText('Şifre en az 6 karakter olmalı.').count() === 1, 'kısa şifre uyarısı');
  await fill(A, 'Şifre', 'gizli123');
  await A.getByText('Hesap aç', { exact: true }).last().click();
  await A.getByText('Ofisinizi bağlayın').waitFor({ timeout: 10000 });
  await shot(A, 'e1-ofis');
  ok(await A.locator('input').first().inputValue() === 'Ali Deniz', 'ad, hesap bilgisinden dolar');
  await fill(A, 'Ofis adı', 'Deniz Gayrimenkul');
  await A.getByText('Ofisi kur', { exact: true }).click();
  await A.getByText('Bugün sakin bir gün').waitFor({ timeout: 10000 });
  ok(db.offices.length === 1 && db.members[0].role === 'owner' && db.members[0].name === 'Ali Deniz', 'ofis kuruldu, A sahip');
  await shot(A, 'e2-panel-bos');

  // --- A: ilan ve müşteri ekle
  await A.goto('http://localhost:8767/ilan-formu');
  await A.getByPlaceholder("Örn. Moda'da deniz manzaralı 3+1").fill('Moda deniz manzaralı 3+1');
  await A.getByPlaceholder('0').first().fill('14750000');
  await A.getByText('3+1', { exact: true }).click();
  await A.getByText('Kaydet', { exact: true }).click();
  ok(await A.getByText('İlçe seçin.', { exact: true }).isVisible(), 'ilçesiz ilan kaydedilmiyor');
  await A.getByText('İlçe seçin', { exact: true }).click();
  ok(await A.getByText('Zeytinburnu', { exact: true }).count() === 1 && await A.getByText('Adalar', { exact: true }).count() === 1, 'listede 39 ilçenin başı ve sonu var');
  await A.getByPlaceholder('Ara…').fill('kadı');
  ok(await A.getByText('Zeytinburnu', { exact: true }).count() === 0, 'ilçe aramada süzülüyor');
  await shot(A, 'ilce-secici');
  await A.getByText('Kadıköy', { exact: true }).click();
  await A.getByText('Euro €', { exact: true }).click();
  ok(await A.getByText('14.750.000 €', { exact: true }).isVisible(), 'fiyat euro ile gösteriliyor');
  await shot(A, 'para-birimi');
  await A.getByText('Kaydet', { exact: true }).click();
  await wait(1500);
  const L = db.listings[0];
  ok(L && L.title === 'Moda deniz manzaralı 3+1' && L.price === 14750000 && L.rooms === '3+1' && L.office_id === db.offices[0].id && L.district === 'Kadıköy' && L.currency === 'EUR' && 'descr' in L && 'owner_tel' in L, 'ilan sunucuya doğru sütunlarla yazıldı');
  ok(db.activity.some((x) => x.text.startsWith('Yeni portföy')), 'hareket kaydı sunucuda');

  await A.goto('http://localhost:8767/musteri-formu');
  await fill(A, 'Ad soyad', 'Elif Karaca');
  await A.getByText('Kaydet', { exact: true }).click();
  await wait(1500);
  ok(db.clients.length === 1 && db.clients[0].last === db.clients[0].created, 'müşteri sunucuda');

  // Randevu: müşteriyle birlikte
  const cid = db.clients[0].id;
  await A.goto(`http://localhost:8767/randevu?clientId=${cid}`);
  await A.getByText('Kaydet', { exact: true }).click();
  await wait(1500);
  ok(db.appts.length === 1 && db.appts[0].client_id === cid, 'randevu müşteriye bağlı yazıldı');

  // Davet kodu ayarlarda
  await A.goto('http://localhost:8767/ayarlar');
  const code = db.offices[0].join_code;
  await A.getByText(code, { exact: true }).waitFor({ timeout: 5000 });
  ok(true, 'davet kodu ayarlarda görünüyor');
  await shot(A, 'e3-ayarlar');

  // --- B: hesap aç, kodla katıl, A'nın kayıtlarını gör
  const B = await phone();
  await B.goto('http://localhost:8767/');
  await B.getByText('Hesap aç', { exact: true }).first().click();
  await fill(B, 'Adınız soyadınız', 'Berk Yıldız');
  await fill(B, 'E-posta', 'berk@ofis.com');
  await fill(B, 'Şifre', 'gizli456');
  await B.getByText('Hesap aç', { exact: true }).last().click();
  await B.getByText('Davet koduyla katıl').click();
  await fill(B, 'Davet kodu', 'ZZZZZZ');
  await B.getByText('Ofise katıl', { exact: true }).click();
  await B.getByText(/Davet kodu bulunamadı/).waitFor({ timeout: 5000 });
  ok(true, 'yanlış kod uyarısı');
  await fill(B, 'Davet kodu', code.toLowerCase());
  await B.getByText('Ofise katıl', { exact: true }).click();
  await B.getByText(/Bugün 1 randevu/).waitFor({ timeout: 10000 });
  ok(true, 'B katıldı ve A\'nın randevusunu görüyor');
  await shot(B, 'e4-B-panel');
  await B.goto('http://localhost:8767/portfoy');
  ok(await B.getByText('Moda deniz manzaralı 3+1').first().waitFor({ timeout: 8000 }).then(() => true, () => false), 'B, A\'nın ilanını görüyor');

  // B görev ekler, A sayfayı yenileyince görür ve hareketi B adıyla görür
  await B.goto('http://localhost:8767/gorevler');
  await B.getByPlaceholder('Örn. Villa için yetki belgesi al').fill('Moda için anahtar al');
  await B.getByText('Görevi ekle').click();
  await wait(1500);
  ok(db.tasks.length === 1, 'B\'nin görevi sunucuda');
  await A.goto('http://localhost:8767/');
  await A.getByText('Moda için anahtar al').first().waitFor({ timeout: 10000 });
  ok(await A.getByText(/Berk Yıldız ·/).count() >= 1, 'A, hareketi B\'nin adıyla görüyor');
  await shot(A, 'e5-A-panel');

  // A müşteriyi siler: randevu kalır, bağlantı boşalır
  await A.goto(`http://localhost:8767/musteri-formu?id=${cid}`);
  await A.getByText('Sil', { exact: true }).click();
  await wait(1500);
  ok(db.clients.length === 0 && db.appts.length === 1 && db.appts[0].client_id === null, 'müşteri silindi, randevu kaldı');

  // İnternetsiz açılış: telefondaki kopya ve uyarı; bağlantısız eklenen görev bağlantı gelince gider
  await A.goto('http://localhost:8767/gorevler');
  await A.getByPlaceholder('Örn. Villa için yetki belgesi al').waitFor();
  await A.route('http://localhost:54321/**', (r) => r.abort('internetdisconnected'));
  await A.reload();
  await A.getByPlaceholder('Örn. Villa için yetki belgesi al').waitFor({ timeout: 10000 });
  ok(await A.getByText('Moda için anahtar al').count() >= 1, 'internetsiz açılışta son kopya görünüyor');
  await A.getByPlaceholder('Örn. Villa için yetki belgesi al').fill('Bağlantısızken eklenen');
  await A.getByText('Görevi ekle').click();
  await wait(1500);
  await A.getByText('Panel', { exact: true }).last().click();
  await A.getByText(/İnternet bağlantısı yok/).first().waitFor({ timeout: 8000 }).catch(() => {});
  ok(await A.getByText(/İnternet bağlantısı yok/).count() >= 1, 'bağlantı yokken uyarı gösteriliyor');
  await shot(A, 'e6-baglantisiz');
  ok(!db.tasks.some((t) => t.text === 'Bağlantısızken eklenen'), 'bağlantısızken sunucuya gitmedi');
  await A.unroute('http://localhost:54321/**');
  await A.getByText('Tekrar dene').first().click();
  await wait(2500);
  ok(db.tasks.some((t) => t.text === 'Bağlantısızken eklenen'), 'bağlantı gelince görev sunucuya yazıldı');
  ok(await A.getByText(/İnternet bağlantısı yok/).count() === 0, 'uyarı kalktı');

  // A ilanı detay ekranındaki çöp kutusuyla siler
  await A.goto(`http://localhost:8767/portfoy/${db.listings[0].id}`);
  await A.getByLabel('Sil', { exact: true }).click();
  await wait(1500);
  ok(db.listings.length === 0, 'ilan detay ekranından silindi');
  ok(await A.getByText('Moda deniz manzaralı 3+1').count() === 0, 'silinen ilan listede yok');

  // Çıkış
  await B.goto('http://localhost:8767/ayarlar');
  await B.getByText('Çıkış yap', { exact: true }).click();
  await B.getByText('Ofisinizin portföyü, müşterileri ve randevuları tek yerde.').waitFor({ timeout: 5000 });
  ok(true, 'çıkış yapınca giriş ekranı');
  // Yanlış şifre
  await fill(B, 'E-posta', 'berk@ofis.com');
  await fill(B, 'Şifre', 'yanlis99');
  await B.getByText('Giriş yap', { exact: true }).last().click();
  await B.getByText('E-posta veya şifre hatalı.').waitFor({ timeout: 5000 });
  ok(true, 'yanlış şifre uyarısı Türkçe');
  await shot(B, 'e7-giris');

  // A hesabını siler: sahiplik B'ye geçer, ofis kalır, A artık giremez
  await A.goto('http://localhost:8767/ayarlar');
  await A.getByText('Hesabımı sil', { exact: true }).click();
  await wait(2000);
  ok(!db.users.some((u) => u.email === 'ali@ofis.com'), 'hesap silindi');
  ok(db.members.length === 1 && db.members[0].role === 'owner' && db.offices.length === 1, 'sahiplik ekipteki danışmana geçti, ofis kaldı');
  ok(await A.getByText('Hesap aç', { exact: true }).count() >= 1, 'silince giriş ekranına dönüldü');
  ok(await A.getByText('Gizlilik politikası').count() === 0, 'giriş ekranında ayar yok');

  ok(errs.length === 0, `sayfa hatası yok ${errs.slice(0, 3).join(' | ')}`);
  console.log(results.join('\n'));
  await b.close();
  web.close();
  process.exit(0);
})().catch((e) => {
  console.log(results.join('\n'));
  console.error('HATA', e.message.split('\n')[0]);
  process.exit(1);
});
