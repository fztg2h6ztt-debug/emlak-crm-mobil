# FG Hair Studio randevu (deneme)

Emlak CRM'den uyarlanmış ayrı bir Expo uygulaması. Paketleri depo kökündeki `node_modules`'tan kullanır.

- Müşteri sayfası (`/`): hizmet, gün, boş saat seçer, randevu talebi gönderir. `?r=<id>` bağlantısı hatırlatma mesajından açılır: Geliyorum / Gelemiyorum. Gelemiyorum saati yeniden boşaltır.
- Randevularım (`/randevularim`): müşteri numarasıyla kendi randevularını görür.
- Salon paneli (`/salon`): talepleri onaylar/reddeder, başlamasına 1 saat kalan randevulara WhatsApp hatırlatması (wa.me, hazır metin), takvimde saat kapatma, çalışma saatleri, hizmetler.

Deneme sürümü: veritabanı yok, örnek verilerle açılır, kayıtlar yalnızca o telefonda (AsyncStorage `fg-hair/state/v1`).

Derleme: `cd kuafor && npm run build:pages` → `docs/fg-hair/`. Kökteki Emlak CRM derlemesi bu klasörü korur.
