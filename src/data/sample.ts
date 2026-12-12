import { BRAND } from '../brand';
import { addDays, uid } from '../lib/format';
import { mostarSample } from './brands/mostar';
import type { Appointment, Client, CrmState, Listing, Office, Task } from './types';

export const defaultOffice: Office = { name: BRAND.officeName, agent: '', tel: '' };

export function emptyState(office: Office = defaultOffice): CrmState {
  return { office, listings: [], clients: [], appts: [], tasks: [], log: [], sample: false };
}

/** Uygulama ilk açıldığında gösterilen örnek kayıtlar. Tarihler bugüne göre kurulur. */
export function sampleState(now = new Date(), office: Office = defaultOffice): CrmState {
  if (BRAND.id === 'mostar') return mostarSample(now, office);
  const d = (n: number) => addDays(n, now);
  const L = (o: Partial<Listing> & Pick<Listing, 'title' | 'deal' | 'type' | 'price' | 'district'>, ago: number): Listing => ({
    id: uid(), city: 'İstanbul', status: 'Aktif', photo: '', rooms: '', floor: '', heat: '', hood: '', owner: '', ownerTel: '', desc: '',
    created: d(-ago), ...o,
  });
  const listings: Listing[] = [
    L({ title: 'Moda sahile yürüme mesafesinde 3+1', deal: 'Satılık', type: 'Daire', price: 14750000, gross: 145, net: 125, rooms: '3+1', floor: '3', age: 12, heat: 'Kombi', district: 'Kadıköy', hood: 'Caferağa', owner: 'Nurten Aksoy', ownerTel: '0532 555 01 12', desc: 'Asansörlü, otoparklı, balkonlu. Metroya 8 dakika.' }, 2),
    L({ title: 'Ataşehir site içi eşyasız 2+1', deal: 'Kiralık', type: 'Daire', price: 42000, gross: 110, net: 92, rooms: '2+1', floor: '7', age: 6, heat: 'Merkezi, Yerden ısıtma', features: ['Site içinde', '7/24 güvenlik', 'Kapalı otopark', 'Çocuk oyun parkı', 'Açık yüzme havuzu'], district: 'Ataşehir', hood: 'Atatürk', owner: 'Kemal Yılmaz', ownerTel: '0533 555 02 40', desc: 'Havuz, güvenlik, kapalı otopark. Aidat 3.500 ₺.' }, 5),
    L({ title: 'Çekmeköy bahçeli tripleks villa', deal: 'Satılık', type: 'Villa', price: 32500000, gross: 320, net: 270, rooms: '5+1', floor: 'Bahçe', age: 4, heat: 'Yerden ısıtma', district: 'Çekmeköy', hood: 'Taşdelen', owner: 'Selin Ateş', ownerTel: '0535 555 03 77', desc: '500 m² bahçe, havuz, akıllı ev sistemi.', status: 'Opsiyonlu' }, 9),
    L({ title: 'Üsküdar boğaz manzaralı 3+1', deal: 'Satılık', type: 'Daire', price: 21900000, gross: 160, net: 138, rooms: '3+1', floor: '5', age: 18, heat: 'Kombi', district: 'Üsküdar', hood: 'Kuzguncuk', owner: 'Hakan Demir', ownerTel: '0542 555 04 18', desc: 'Tadilatlı, parke zemin, ebeveyn banyolu.' }, 12),
    L({ title: 'Maltepe sahil 1+1 yatırımlık', deal: 'Satılık', type: 'Daire', price: 6250000, gross: 70, net: 58, rooms: '1+1', floor: '2', age: 3, heat: 'Kombi', district: 'Maltepe', hood: 'Cevizli', owner: 'Ayla Kurt', ownerTel: '0505 555 05 63', desc: 'Kiracılı, aylık 24.000 ₺ getiri.' }, 15),
    L({ title: 'Beşiktaş cadde üstü dükkan', deal: 'Kiralık', type: 'Dükkan', price: 95000, gross: 85, net: 80, rooms: '', floor: 'Zemin', age: 25, heat: 'Klima', features: ['Depolu', 'Vitrinli', 'Ana cadde üzerinde', 'Yüksek tavan'], district: 'Beşiktaş', hood: 'Sinanpaşa', owner: 'Orhan Güneş', ownerTel: '0532 555 06 90', desc: 'Yüksek tavan, depo katı.' }, 20),
    L({ title: 'Kadıköy Göztepe 2+1 kiralık', deal: 'Kiralık', type: 'Daire', price: 38000, gross: 100, net: 85, rooms: '2+1', floor: '4', age: 9, heat: 'Kombi', district: 'Kadıköy', hood: 'Göztepe', owner: 'Derya Polat', ownerTel: '0544 555 07 21', desc: 'Eşyalı veya eşyasız verilebilir.', status: 'Kiralandı' }, 26),
    L({ title: 'Beylikdüzü imarlı arsa 600 m²', deal: 'Satılık', type: 'Arsa', price: 9800000, gross: 600, net: 600, district: 'Beylikdüzü', hood: 'Yakuplu', owner: 'Murat Şahin', ownerTel: '0530 555 08 05', desc: 'Konut imarlı, emsal 1,5, köşe parsel.' }, 33),
  ];
  const C = (o: Omit<Client, 'id' | 'created' | 'last'>, ago: number, last: number): Client => ({ id: uid(), created: d(-ago), last: d(-last), ...o });
  const clients: Client[] = [
    C({ name: 'Elif Karaca', tel: '0532 555 11 20', kind: 'Alıcı', budMin: 12000000, budMax: 16000000, rooms: '3+1', type: 'Daire', district: 'Kadıköy', heat: 'Sıcak', note: 'Okul yakını istiyor, otopark şart.' }, 14, 1),
    C({ name: 'Burak Öztürk', tel: '0533 555 12 33', kind: 'Kiracı', budMin: 30000, budMax: 45000, rooms: '2+1', type: 'Daire', district: 'Ataşehir', heat: 'Sıcak', note: 'Ay sonuna kadar taşınmak istiyor.' }, 6, 2),
    C({ name: 'Zeynep Arslan', tel: '0541 555 13 47', kind: 'Alıcı', budMin: 5000000, budMax: 7000000, rooms: '1+1', type: 'Daire', district: 'Maltepe', heat: 'Ilık', note: 'Yatırım amaçlı, kiracılı olabilir.' }, 20, 4),
    C({ name: 'Can Yücel', tel: '0505 555 14 58', kind: 'Alıcı', budMin: 25000000, budMax: 35000000, rooms: '5+1', type: 'Villa', district: 'Çekmeköy', heat: 'Ilık', note: 'Bahçe ve havuz öncelik.' }, 25, 7),
    C({ name: 'Gizem Çelik', tel: '0536 555 15 69', kind: 'Alıcı', budMin: 18000000, budMax: 23000000, rooms: '3+1', type: 'Daire', district: 'Üsküdar', heat: 'Soğuk', note: 'Kredi onayı bekleniyor.' }, 30, 11),
    C({ name: 'Mehmet Koç', tel: '0532 555 16 70', kind: 'Satıcı', rooms: '', type: '', district: 'Sarıyer', heat: 'Ilık', note: "Tarabya'daki 4+1 için değerleme istedi." }, 3, 3),
  ];
  const A = (date: string, time: string, kind: string, c: number, l: number | null, note = ''): Appointment => ({
    id: uid(), date, time, kind, clientId: clients[c].id, listingId: l == null ? '' : listings[l].id, note, done: false,
  });
  const appts: Appointment[] = [
    A(d(0), '10:30', 'Yer gösterme', 0, 0, 'Anahtar kapıcıda.'),
    A(d(0), '14:00', 'Yer gösterme', 1, 1),
    A(d(0), '17:15', 'Telefon', 4, 3, 'Kredi durumunu sor.'),
    A(d(1), '11:00', 'Toplantı', 5, null, 'Değerleme raporu götür.'),
    A(d(2), '15:30', 'Yer gösterme', 3, 2),
    A(d(4), '10:00', 'Tapu', 2, 4, 'Maltepe tapu müdürlüğü.'),
  ];
  const tasks: Task[] = [
    { id: uid(), text: 'Moda 3+1 için yeni fotoğraf çekimi', due: d(-1), done: false },
    { id: uid(), text: 'Villa ilanını portallarda güncelle', due: d(0), done: false },
    { id: uid(), text: "Mehmet Koç'a emsal listesi gönder", due: d(1), done: false },
    { id: uid(), text: 'Kiralık dükkan için yetki belgesi imzalat', due: d(3), done: false },
    { id: uid(), text: 'Göztepe kira sözleşmesini arşivle', due: d(-3), done: true },
  ];
  return { office, listings, clients, appts, tasks, log: [{ id: uid(), t: now.getTime(), text: 'Örnek veriler yüklendi' }], sample: true };
}
