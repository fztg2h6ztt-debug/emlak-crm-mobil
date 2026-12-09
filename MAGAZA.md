# App Store ve Google Play'e yükleme

Uygulama Expo'nun bulut derleme hizmeti **EAS** ile derlenir: Xcode veya Android Studio gerekmez,
komutlar Mac'teki Terminal'de uygulama klasöründe çalıştırılır.

## Hazırlık (bir kez)

| | Apple App Store | Google Play |
|---|---|---|
| Hesap | Apple Developer Program, yıllık 99 $ (developer.apple.com/programs/enroll) | Play Console, tek sefer 25 $ (play.google.com/console) |
| Onay süresi | 1–2 gün | Kimlik doğrulama birkaç gün |
| Not | Bireysel hesap yeterli | **Yeni bireysel hesaplarda** üretime çıkmadan önce en az 12 test kullanıcısıyla 14 gün kapalı test zorunlu. Şirket hesabında (D-U-N-S numarası) bu kural yok. |

Paket adı `com.emlakcrm.mobil` (app.json). İlk yüklemeden sonra değiştirilemez; başka bir ad
isteniyorsa ilk derlemeden önce değiştirin.

Supabase'de `supabase/schema.sql` en son haliyle çalıştırılmış olmalı (hesap silme işlevi için).

## 1. EAS'e bağlanma

```
npx eas-cli@latest login
npx eas-cli@latest init
```

## 2. Önce test

- **Android telefonda hemen deneme:** `npx eas-cli@latest build -p android --profile preview`
  Bitince verilen bağlantıyı Android telefonda açıp APK'yı kurun.
- **iPhone'da TestFlight:** aşağıdaki iOS derlemesi App Store Connect'e yüklenince TestFlight
  uygulamasından ekibinizi davet edin.

## 3. iOS

```
npx eas-cli@latest build -p ios --profile production
npx eas-cli@latest submit -p ios --latest
```

EAS, Apple hesabınızla giriş isteyip sertifikaları kendisi oluşturur. Sonra App Store Connect'te:

- Ekran görüntüleri (6,9 inç iPhone, en az 3 tane), açıklama, anahtar kelimeler, kategori: **İş**
- Gizlilik politikası adresi: `https://fztg2h6ztt-debug.github.io/emlak-crm-mobil/gizlilik.html`
- **App Privacy:** Ad, e-posta, telefon numaraları, fotoğraflar, diğer kullanıcı içeriği toplanır;
  hepsi "uygulama işlevi" için ve kullanıcıya bağlı; **izleme yok**.
- **İnceleme için deneme hesabı:** içinde örnek kayıtlar olan bir ofise üye bir e-posta ve şifre
  yazın. Apple giriş gerektiren uygulamalarda bunu ister.
- Hesap silme: Ayarlar → Ofis ve ekip → Hesabımı sil (inceleme notuna yazın).

## 4. Android

```
npx eas-cli@latest build -p android --profile production
```

Çıkan `.aab` dosyasını **ilk sefer** Play Console'da elle yükleyin (Test → Dahili test → Yeni sürüm).
Sonraki sürümler `npx eas-cli@latest submit -p android --latest` ile gönderilebilir.

Play Console'da doldurulacaklar:

- Gizlilik politikası: yukarıdaki adres
- **Hesap silme bağlantısı:** `https://fztg2h6ztt-debug.github.io/emlak-crm-mobil/gizlilik.html#hesap-silme`
- **Veri güvenliği:** ad, e-posta, telefon, fotoğraflar, diğer içerik; aktarım şifreli; kullanıcı
  silebilir; üçüncü taraflarla paylaşılmaz.
- Uygulama erişimi: deneme hesabı bilgileri. Hedef kitle: 18+. İçerik derecelendirmesi anketi.
- Ekran görüntüleri (en az 2) ve 1024×500 tanıtım görseli.

## Güncelleme yayınlama

Kodda değişiklikten sonra aynı `build` ve `submit` komutları. Sürüm numaraları EAS tarafından
otomatik artırılır (`eas.json` → `autoIncrement`).
