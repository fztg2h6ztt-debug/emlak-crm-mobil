# Ofis içi kullanım (mağazaya koymadan)

| Telefon | Yol | Ücret |
|---|---|---|
| Android | APK dosyası, bağlantıdan kurulur | Ücretsiz |
| iPhone | Web uygulaması: Safari → Paylaş → Ana Ekrana Ekle | Ücretsiz |
| iPhone (gerçek uygulama) | Apple Developer hesabı + EAS ile "internal" dağıtım (en fazla 100 cihaz) | 99 $/yıl |

## Android APK

Uygulama klasöründe:

```
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build -p android --profile preview
```

Anahtar (keystore) sorulursa **Yes**. Derleme bitince verilen bağlantı ekibe gönderilir; telefonda
açıp APK indirilir, "bilinmeyen kaynaklara izin ver" onaylanıp kurulur.

## iPhone, gerçek uygulama (Apple hesabıyla)

```
npx eas-cli@latest device:create
```

Çıkan bağlantıyı her danışman kendi iPhone'unda Safari'de açıp profili yükler. Sonra:

```
npx eas-cli@latest build -p ios --profile preview
```

Bağlantı ekibe gönderilir. Yeni bir telefon eklenince `device:create` ve `build` tekrarlanır.

## Yabancıların hesap açmasını kapatma

Ekip katıldıktan sonra Supabase → Authentication → Sign In / Providers →
**Allow new users to sign up** kapatılabilir. Yeni danışmanı ekleme: Authentication → Users →
Add user (Auto Confirm User işaretli), sonra danışman uygulamada davet koduyla ofise katılır.

## Firmaya özel sürüm (ör. Mostar)

Firma ayarları `src/brand.ts` içinde (ad, logo, renkler, deneme modu); logo ve simgeler `assets/brands/<firma>/`.
Web sürümü standart sürüme dokunmadan `docs/<firma>/` klasörüne derlenir:

```
EXPO_PUBLIC_BRAND=mostar npm run build:pages
```

Adres: `https://<kullanıcı>.github.io/emlak-crm-mobil/mostar/`. Deneme modunda uygulama ortak veritabanına
bağlanmaz, örnek kayıtlarla açılır ve değişiklikler yalnızca o telefonda kalır. Firma gerçekten kullanmaya
başlayınca `demo: false` yapılır; ofisler zaten veritabanında ayrı tutulduğu için başka değişiklik gerekmez.
