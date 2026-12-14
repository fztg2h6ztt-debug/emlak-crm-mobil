# iPhone Premium aboneliği: kurulum sırası

Kod hazır (dal claude/surum-1.0.1). Aşağıdakiler yapılmadan derleme gönderilmez.

## Salih'in App Store Connect'te yapacakları
1. Business > Agreements: Paid Apps sözleşmesini kabul et; banka hesabı ve vergi formlarını doldur (durum "Active" olmalı).
2. Emlak CRM > Monetization > Subscriptions: grup oluştur, adı "Emlak CRM Premium".
3. Gruba iki otomatik yenilenen abonelik ekle:
   - Ürün kimliği `emlakcrm_premium_aylik`, süre 1 ay, fiyat 149 TL
   - Ürün kimliği `emlakcrm_premium_yillik`, süre 1 yıl, fiyat 1.490 TL
   Her birine Türkçe görünen ad ve açıklama, inceleme için Premium ekranının ekran görüntüsü ekle. Ülke: yalnızca Türkiye.
4. App Information > App Store Server Notifications: Production ve Sandbox adresi
   `https://wbqhewfysavzhswcodmn.supabase.co/functions/v1/premium-bildirim` (Version 2).
5. 1.0.1 sürüm sayfasında "In-App Purchases and Subscriptions" bölümünden iki aboneliği bu sürüme ekle; ilk abonelikler sürümle birlikte incelenir.
6. Uygulama açıklamasına (ya da EULA alanına) kullanım koşulları bağlantısı: Apple'ın standart EULA'sı kullanılıyor.

## Sunucu (Salih'in onayıyla)
- `premium-dogrula` (JWT doğrulamalı) ve `premium-bildirim` (verify_jwt=false) fonksiyonlarını yayınla.
- Gizli değerler: `APPLE_BUNDLE_ID=com.emlakcrm.mobil`, `APPLE_PRODUCT_IDS=emlakcrm_premium_aylik,emlakcrm_premium_yillik`.
  `ALLOW_SANDBOX` varsayılan açık (inceleme ve TestFlight deneme ortamında satın alır; deneme abonelikleri dakikalar içinde biter).
- Veritabanı değişikliği yok: mevcut `offices.plan` ve `offices.plan_until` kullanılır.

## Uygulama
- `npm install` ile expo-iap eklenir (package.json'da, kilit dosyası güncellenmeli), sonra `npx testflight` / EAS derlemesi.
- Satın alma yalnızca ofis sahibine açık; danışmanlar Premium'u ofisten alır.
- Elle verilmiş süresiz Premium (ör. günaydınproperty) abonelikten etkilenmez.
