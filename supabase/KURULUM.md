# Supabase kurulumu

Bir kez yapılır, yaklaşık 10 dakika sürer. Supabase'in ücretsiz planı küçük bir ofis için yeterlidir.

## 1. Proje açın

1. https://supabase.com adresine girin, **Start your project** düğmesine basın ve GitHub hesabınızla ya da e-postanızla kaydolun.
2. **New project** düğmesine basın:
   - **Name:** `emlak-crm`
   - **Database Password:** güçlü bir şifre yazın ve bir yere not edin. Uygulama bu şifreyi kullanmaz; yalnızca veritabanı yöneticisi içindir.
   - **Region:** Türkiye'ye en yakın Avrupa bölgesini seçin (ör. Frankfurt).
3. **Create new project** düğmesine basın. Projenin hazırlanması 1-2 dakika sürer.

## 2. Veritabanı tablolarını kurun

1. Soldaki menüden **SQL Editor**'ü açın.
2. **New query** (veya **+**) düğmesine basın.
3. Bu klasördeki `schema.sql` dosyasının tamamını kopyalayıp boş alana yapıştırın.
   Dosya GitHub'da: `supabase/schema.sql`. Açıp **Raw** düğmesine basarsanız düz metin olarak görürsünüz.
4. Sağ alttaki **Run** düğmesine basın. "Success. No rows returned" yazısı görünmeli.

Dosya birden fazla kez çalıştırılabilir. Var olan kayıtları silmez.

## 3. E-posta onayını kapatın (önerilir)

Supabase, yeni hesap açanlara varsayılan olarak onay e-postası gönderir. Bu ayar açık kalırsa her danışman, hesap açtıktan sonra e-postasındaki bağlantıya tıklamak zorunda kalır.

1. Soldaki menüden **Authentication**'ı açın.
2. **Sign In / Providers** (veya **Providers**) bölümünde **Email**'i açın.
3. **Confirm email** ayarını kapatın ve **Save**'e basın.

## 4. Bağlantı bilgilerini alın

1. Sol alttaki **Project Settings** (dişli simgesi) bölümünü açın.
2. **Data API** veya **API** sayfasından **Project URL**'yi kopyalayın (`https://xxxx.supabase.co`).
3. **API Keys** sayfasından **Publishable key**'i (`sb_publishable_...` ile başlar) kopyalayın. Bu sayfada yalnızca **anon / public** anahtarı görüyorsanız onu kullanın.

Bu iki değer uygulamanın içine konmak için tasarlanmıştır. Veriyi `schema.sql`'deki erişim kuralları korur: her kullanıcı yalnızca kendi ofisinin kayıtlarını görür.
**`service_role` veya `secret` anahtarını hiçbir yere yapıştırmayın.**

## 5. Uygulamaya girin

İki değeri `src/config.ts` dosyasındaki `FALLBACK_URL` ve `FALLBACK_KEY` satırlarına yazın.
Diğer seçenek: proje klasöründe `.env` adlı bir dosya oluşturup içine şunları yazmak:

```
EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
EXPO_PUBLIC_SUPABASE_KEY=sb_publishable_...
```

Sonra `npx expo start` ile uygulamayı açın. İlk ekranda **Hesap aç** ile kaydolun ve **Yeni ofis kur**'u seçin. Danışmanlarınıza **Ayarlar > Ofis ve ekip** bölümündeki davet kodunu verin.

## 6. Yönetici ekranı (isteğe bağlı)

`migrations/20261218_yonetici_ekrani.sql` dosyasını SQL Editor'da çalıştırın. Sonra yalnızca kendi hesabınızı yönetici yapın:

```
insert into public.app_admins (user_id) select id from auth.users where email = 'sizin@adresiniz';
```

Bu hesapla girince **Ayarlar**'ın başında **Yönetici** bölümü çıkar: kayıtlı ofisler, e-postalar, kayıt ve son giriş tarihleri, ilan ve müşteri sayıları. Başka hesaplar bölümü görmez; ekranın adresini açsalar da sunucu onlara hiçbir veri vermez. Apple'ın inceleme hesabını bu tabloya eklemeyin.
Erişim testi: boş veritabanında sırayla `test/stub.sql`, `schema.sql`, `migrations/*.sql` (tarih sırasıyla) ve `test/admin.sql`.
Değişiklik geçmişi testi: aynı sırayla kurup `test/history.sql` (değişiklik geçmişi `migrations/20261219_degisiklik_gecmisi.sql` ile gelir; canlıya uygulanmadan önce sorulur).
