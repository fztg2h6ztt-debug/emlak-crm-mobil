# Sesli emlak asistanı (ilk sürüm)

Panel'in üst sekmelerinde **Asistan**. Danışman görüşmeyi anlatır (ya da yazar); asistan:

1. Müşteri kartını adla bulur. Aynı adda birden çok kart varsa ya da kart yoksa sorar; istenirse yeni kart açar.
2. Görüşme notunu, söylendiği gibi kaydeder (telefon / yüz yüze / WhatsApp seçilebilir).
3. Bütçeyi, ilçeyi, oda sayısını, tipi günceller; "site içi" tercihini karta not eder.
4. Müşteri sıcaklığını (Sıcak / Ilık / Soğuk) nedeniyle birlikte değerlendirir.
5. Söylenen gün için takip görevi açar ("cuma" → bir sonraki cuma; gün yoksa 3 gün sonrası, ekranda yazar).
6. Portföyde uygun ilanları arar; bütçeyi %10'dan fazla aşanları göstermez, site içi olanları öne alır.
7. Eşleşmeleri gösterir; ilana dokununca ilan açılır.

Kaydetmeden önce neyin değişeceği eski → yeni olarak gösterilir. "Onayla ve kaydet" denmeden hiçbir şey yazılmaz.
Asistan silmez, mesaj göndermez, ödeme yapmaz. Veritabanı şeması değişmedi (sıcaklık alanı zaten vardı).

## Nasıl çalışıyor
- Ses → yazı: telefonun kendi tanıması (`expo-speech-recognition`; iPhone'da Apple, Android'de Google, web'de tarayıcı). Ücretsiz, hesap gerekmez.
- Yazı → anlam: `src/lib/asistan/parse.ts`, telefonda çalışan Türkçe çözümleyici. İnternete gitmez, ücretsiz.
- Plan ve eşleşme: `src/lib/asistan/plan.ts` (mevcut eşleşme motorunu kullanır). Testler: `__tests__/asistan.test.ts`.
- Kaydedince kısa bir özet sesli okunur (`expo-speech`), yalnız konuşarak kullanıldıysa.

## Yayına almak için
- Yeni yerel modül olduğu için iPhone ve Android'de **yeni derleme** gerekir (iPhone derleme numarası 6'dan büyük olmalı).
- iPhone ilk kullanımda mikrofon ve konuşma tanıma izni sorar (metinler `app.json`'da).
- Android'de `RECORD_AUDIO` engelli izinlerden çıkarıldı; Play Console veri güvenliği formunda "ses kaydı / mikrofon" belirtilmeli.
- Gizlilik: konuşma, yazıya dökülmek için Apple'a ya da Google'a gidebilir. Gizlilik metnine bir cümle eklenmeli.

## Bulut yapay zekâ seçeneği (yapılmadı, karar Salih'in)
Daha serbest konuşmayı anlamak için çözümleyicinin yerine Claude API kullanılabilir (Supabase Edge Function üzerinden).
Tahmin: komut başına ~2.000 girdi + ~1.000 çıktı token; danışman başına ayda 440 komut (günde 20 × 22 iş günü).
Kur: 1 $ ≈ 51,2 TL (11 Aralık 2026).

| Model | Komut başı | Danışman / ay | 100 ofis (300 danışman) / ay | 1000 ofis (3000 danışman) / ay |
|---|---|---|---|---|
| Şu anki (telefonda) | 0 | 0 | 0 | 0 |
| Claude Haiku 5.5 | ~0,04 TL | ~16 TL | ~4.700 TL | ~47.000 TL |
| Claude Opus 5.5 | ~1,4 TL | ~630 TL | ~189.000 TL | ~1,9 milyon TL |

Gerekenler: Anthropic hesabı ve API anahtarı (ücretli), anahtarın Supabase'e gizli değer olarak girilmesi, gizlilik metnine Anthropic'in eklenmesi.
Anthropic'te veri işleme yeri ABD ya da küresel; AB'de tutma seçeneği yok (KVKK değerlendirmesi gerekir).
