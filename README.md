# Emlak CRM (mobil)

Emlak ofisleri için portföy, müşteri, randevu ve görev takibi yapan Expo / React Native uygulaması. Android, iOS ve web'de çalışır.

## Özellikler

- **Panel:** Bugünün randevuları, aranma zamanı gelen müşteriler (sıcak 3, ılık 7, soğuk 30 günde bir), aktif portföy, sıcak müşteriler, geciken görevler, satılık portföy değeri, önerilen eşleşmeler, son hareketler.
- **Portföy:** Satılık/kiralık ilanlar; arama; tip, ilçe, oda, fiyat aralığı, en az m² ve durum filtresi; sıralama. Şehir ve İstanbul dışı ilçe yazılabilir. İlan başına 15 fotoğrafa kadar, kapak seçimi ve kaydırmalı galeri. Yetki belgesi bitiş tarihi; bitmesine 15 gün kala panelde uyarı. Satıldı ya da Kiralandı olunca kapanış tarihi, bedeli, alıcı, komisyon ve tahsil durumu; panelde bu ayın ve tahsil edilmemiş komisyon özeti. İlana sahibinden.com bağlantısı ekleyip oradan açma; sahibinden ilan formuna kopyalanacak hazır metin. Mal sahibini arama veya WhatsApp'tan yazma, ilan metnini paylaşma.
- **Müşteriler:** Alıcı, kiracı, satıcı, ev sahibi; bütçe ve aradığı özellikler; sıcak/ılık/soğuk durumu; arama ve WhatsApp kısayolları. Aranacaklar listesi, uygun ilanı WhatsApp'tan tek dokunuşla gönderme, gösterilen ilanların geçmişi (tamamlanan yer göstermelerden). Görüşme notu geçmişi: telefon, yüz yüze, WhatsApp ya da düz not; tarih ve yazan danışmanla.
- **Eşleştirme:** Her alıcı ve kiracıya uygun ilanlar, bütçe (40), tip, oda ve ilçe (20'şer) uyumuna göre puanlanır; %50 ve üzeri gösterilir.
- **Takvim:** 30 günlük ajanda; yer gösterme, tapu, toplantı. Tamamlanan randevu müşterinin son görüşme tarihini günceller. Müşteriye WhatsApp'tan randevu hatırlatması.
- **Görevler:** Son tarihli yapılacaklar; gecikenler kırmızı.
- **Ayarlar:** Ofis bilgileri (paylaşılan ilan metnine eklenir), portföy ve müşteri listesini Excel'e (CSV) aktarma, yedeği paylaşma ve geri yükleme, örnek verileri yükleme, tümünü silme.

## Ortak veritabanı (Supabase)

`src/config.ts` dosyasında Supabase adresi ve anahtarı varsa uygulama ortak veritabanıyla çalışır:

- Danışmanlar e-posta ve şifreyle hesap açar. Ofis sahibi ofisi kurar, diğerleri 6 karakterlik davet koduyla katılır.
- Ofisteki herkes aynı portföyü, müşterileri, takvimi ve görevleri görür. Değişiklikler diğer telefonlara anında düşer.
- Son hareketlerde işlemi kimin yaptığı görünür. Ofis sahibi davet kodunu yenileyebilir ve danışmanı ofisten çıkarabilir.
- İlan fotoğrafları Supabase Storage'a yüklenir.
- Telefonda bir kopya tutulur. İnternet yokken de son hal görünür; o sırada yapılan değişiklikler bağlantı gelince gönderilir.
- Önceden telefonda tutulan kayıtlar, ofis kurulurken tek dokunuşla ortak veritabanına aktarılabilir.

Kurulum adımları: [supabase/KURULUM.md](supabase/KURULUM.md). Veritabanı şeması ve erişim kuralları: [supabase/schema.sql](supabase/schema.sql).

Adres ve anahtar boşsa uygulama eskisi gibi çalışır: kayıtlar yalnızca o telefonda (AsyncStorage) tutulur ve ilk açılışta örnek kayıtlar gelir.

## Çalıştırma

```bash
npm install
npx expo start          # Expo Go ile QR kodu okutun
npm run web             # tarayıcıda
npm test                # birim testleri
npm run typecheck
npm run e2e             # sahte Supabase ile iki danışmanlı uçtan uca test (Playwright gerekir)
```

Erişim kurallarının testi (PostgreSQL gerekir): boş bir veritabanında sırayla `supabase/test/stub.sql`, `supabase/schema.sql` ve `supabase/test/rls.sql` dosyalarını çalıştırın.

## Mağaza derlemesi (EAS)

```bash
npx eas-cli@latest login
npx eas-cli@latest build --profile preview --platform android   # test için APK
npx eas-cli@latest build --profile production --platform all    # mağaza paketleri
npx eas-cli@latest submit --platform android|ios
```

`app.json` içindeki `ios.bundleIdentifier` ve `android.package` (`com.emlakcrm.mobil`) yayından önce kendi alan adınıza göre değiştirilmelidir.

## Klasörler

- `src/app/` ekranlar (Expo Router). `(tabs)/` alt sekmeler.
- `src/state/Store.tsx` uygulama durumu; giriş, ofis ve eşitleme akışı.
- `src/state/sync.ts` yerel durum ile sunucu arasındaki farkı bulur; `src/state/cloud.ts` Supabase istekleri.
- `src/lib/rows.ts` uygulama nesneleri ile veritabanı satırları arasında çeviri.
- `src/screens/` giriş ve ofis kurma ekranları.
- `supabase/` şema, erişim kuralları ve testleri.
- `src/lib/match.ts` eşleştirme puanı, `src/lib/office.ts` takip listesi, filtre, gösterilen ilanlar, hatırlatma metni ve Excel'e aktarma, `src/lib/share.ts` ilan metni, `src/lib/format.ts` tarih ve para biçimi.
- `src/data/` veri tipleri ve örnek veriler.

## Telefona Mac'siz kurulum (web sürümü)

`npm run build:pages` web sürümünü `docs/` klasörüne derler. GitHub'da
**Settings → Pages → Branch** olarak bu dalı ve `/docs` klasörünü seçince uygulama
`https://<kullanıcı>.github.io/emlak-crm-mobil/` adresinde açılır. iPhone'da Safari →
Paylaş → **Ana Ekrana Ekle** ile simgesiyle kurulur. Kodda değişiklik yapınca
`npm run build:pages` tekrar çalıştırılıp `docs/` gönderilir.

## Mağazalara yükleme

Adım adım anlatım: [MAGAZA.md](MAGAZA.md). Mağazasız, yalnızca ofis içi kurulum: [OFIS-ICI.md](OFIS-ICI.md).
