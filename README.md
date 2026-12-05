# Emlak CRM (mobil)

Emlak ofisleri için portföy, müşteri, randevu ve görev takibi yapan Expo / React Native uygulaması. Android, iOS ve web'de çalışır.

## Özellikler

- **Panel:** Bugünün randevuları, aktif portföy, sıcak müşteriler, geciken görevler, satılık portföy değeri, önerilen eşleşmeler, son hareketler.
- **Portföy:** Satılık/kiralık ilanlar; arama, tip, ilçe, durum filtresi ve sıralama. Galeriden fotoğraf, mal sahibini arama veya WhatsApp'tan yazma, ilan metnini paylaşma.
- **Müşteriler:** Alıcı, kiracı, satıcı, ev sahibi; bütçe ve aradığı özellikler; sıcak/ılık/soğuk durumu; arama ve WhatsApp kısayolları.
- **Eşleştirme:** Her alıcı ve kiracıya uygun ilanlar, bütçe (40), tip, oda ve ilçe (20'şer) uyumuna göre puanlanır; %50 ve üzeri gösterilir.
- **Takvim:** 30 günlük ajanda; yer gösterme, tapu, toplantı. Tamamlanan randevu müşterinin son görüşme tarihini günceller.
- **Görevler:** Son tarihli yapılacaklar; gecikenler kırmızı.
- **Ayarlar:** Ofis bilgileri (paylaşılan ilan metnine eklenir), yedeği paylaşma ve geri yükleme, örnek verileri yükleme, tümünü silme.

Veriler telefonda (AsyncStorage) saklanır. İlk açılışta örnek kayıtlar gelir.

## Çalıştırma

```bash
npm install
npx expo start          # Expo Go ile QR kodu okutun
npm run web             # tarayıcıda
npm test                # birim testleri
npm run typecheck
```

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
- `src/state/Store.tsx` uygulama durumu ve kayıt.
- `src/lib/match.ts` eşleştirme puanı, `src/lib/share.ts` ilan metni, `src/lib/format.ts` tarih ve para biçimi.
- `src/data/` veri tipleri ve örnek veriler.
