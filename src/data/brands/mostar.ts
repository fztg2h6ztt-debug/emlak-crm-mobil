// Mostar deneme sürümünün örnek kayıtları. Proje adları ve semtler gerçek, geri kalan her şey uydurma:
// fiyatlar, kişiler ve telefonlar örnektir (555'li numaralar kimseye ait değildir).
import { addDays, uid } from '../../lib/format';
import type { Appointment, Client, CrmState, Listing, Office, Task } from '../types';

const NOTE = 'Örnek kayıt: fiyat ve bilgiler gerçek değildir.';

export function mostarSample(now: Date, office: Office): CrmState {
  const d = (n: number) => addDays(n, now);
  const L = (o: Partial<Listing> & Pick<Listing, 'title' | 'deal' | 'type' | 'price' | 'district' | 'hood'>, ago: number): Listing => ({
    id: uid(), city: 'İstanbul', status: 'Aktif', photo: '', rooms: '', floor: '', heat: '', owner: 'Mostar Projeleri', ownerTel: '', desc: NOTE,
    created: d(-ago), ...o,
  });
  const listings: Listing[] = [
    L({ title: 'Mostar Mahal 3+1 bahçe katı', deal: 'Satılık', type: 'Daire', price: 13500000, gross: 155, net: 128, rooms: '3+1', floor: 'Bahçe', age: 0, heat: 'Yerden ısıtma', district: 'Başakşehir', hood: 'Mostar Mahal' }, 1),
    L({ title: 'Mostar Mahal 4+1 dubleks', deal: 'Satılık', type: 'Daire', price: 19000000, gross: 210, net: 172, rooms: '4+1', floor: '5-6', age: 0, heat: 'Yerden ısıtma', district: 'Başakşehir', hood: 'Mostar Mahal', status: 'Opsiyonlu' }, 4),
    L({ title: 'Mostar Mahal 3+1 ara kat', deal: 'Satılık', type: 'Daire', price: 12750000, gross: 150, net: 124, rooms: '3+1', floor: '3', age: 0, heat: 'Yerden ısıtma', district: 'Başakşehir', hood: 'Mostar Mahal', status: 'Satıldı' }, 18),
    L({ title: 'Mostar Atakent 2+1 park cepheli', deal: 'Satılık', type: 'Daire', price: 8900000, gross: 112, net: 90, rooms: '2+1', floor: '4', age: 0, heat: 'Kombi', district: 'Küçükçekmece', hood: 'Mostar Atakent' }, 3),
    L({ title: 'Mostar Atakent 3+1 köşe daire', deal: 'Satılık', type: 'Daire', price: 11750000, gross: 140, net: 115, rooms: '3+1', floor: '7', age: 0, heat: 'Kombi', district: 'Küçükçekmece', hood: 'Mostar Atakent' }, 7),
    L({ title: 'Mostar Atakent 2+1 kiralık', deal: 'Kiralık', type: 'Daire', price: 35000, gross: 110, net: 88, rooms: '2+1', floor: '2', age: 2, heat: 'Kombi', district: 'Küçükçekmece', hood: 'Mostar Atakent' }, 10),
    L({ title: 'Mostar İş Aydınlı cadde üstü dükkan', deal: 'Satılık', type: 'Dükkan', price: 7400000, gross: 95, net: 88, floor: 'Zemin', age: 0, district: 'Tuzla', hood: 'Mostar İş Aydınlı' }, 6),
    L({ title: 'Mostar İş İkitelli işyeri', deal: 'Satılık', type: 'İşyeri', price: 12800000, gross: 240, net: 220, floor: '1', age: 0, district: 'Başakşehir', hood: 'Mostar İş İkitelli' }, 12),
  ];
  const C = (o: Omit<Client, 'id' | 'created' | 'last'>, ago: number, last: number): Client => ({ id: uid(), created: d(-ago), last: d(-last), ...o });
  const clients: Client[] = [
    C({ name: 'Ayşe Demirtaş', tel: '0532 555 21 10', kind: 'Alıcı', budMin: 12000000, budMax: 14500000, rooms: '3+1', type: 'Daire', district: 'Başakşehir', heat: 'Sıcak', note: 'Bahçe katı istiyor, iki çocuk var. (Örnek müşteri)' }, 9, 1),
    C({ name: 'Emre Kılınç', tel: '0533 555 22 31', kind: 'Alıcı', budMin: 8000000, budMax: 9500000, rooms: '2+1', type: 'Daire', district: 'Küçükçekmece', heat: 'Sıcak', note: 'Krediyle alacak, peşinatı hazır. (Örnek müşteri)' }, 5, 2),
    C({ name: 'Serkan Aydoğan', tel: '0541 555 23 42', kind: 'Alıcı', budMin: 6500000, budMax: 8000000, rooms: '', type: 'Dükkan', district: 'Tuzla', heat: 'Ilık', note: 'Yatırım için dükkan bakıyor. (Örnek müşteri)' }, 14, 5),
    C({ name: 'Fatma ve Ali Toprak', tel: '0505 555 24 53', kind: 'Alıcı', budMin: 17000000, budMax: 20000000, rooms: '4+1', type: 'Daire', district: 'Başakşehir', heat: 'Ilık', note: 'Dubleks için ikinci ziyaret planlanacak. (Örnek müşteri)' }, 20, 6),
    C({ name: 'Hasan Ercan', tel: '0536 555 25 64', kind: 'Alıcı', budMin: 10500000, budMax: 12000000, rooms: '3+1', type: 'Daire', district: 'Küçükçekmece', heat: 'Soğuk', note: 'Mevcut evini satınca dönecek. (Örnek müşteri)' }, 28, 12),
    C({ name: 'Deniz Yalçın', tel: '0542 555 26 75', kind: 'Kiracı', budMin: 30000, budMax: 38000, rooms: '2+1', type: 'Daire', district: 'Küçükçekmece', heat: 'Ilık', note: 'Ay başında taşınmak istiyor. (Örnek müşteri)' }, 4, 3),
  ];
  const A = (date: string, time: string, kind: string, c: number, l: number | null, note = ''): Appointment => ({
    id: uid(), date, time, kind, clientId: clients[c].id, listingId: l == null ? '' : listings[l].id, note, done: false,
  });
  const appts: Appointment[] = [
    A(d(0), '11:00', 'Yer gösterme', 0, 0, 'Örnek daire gezisi, satış ofisinde buluşma.'),
    A(d(0), '15:30', 'Yer gösterme', 1, 3),
    A(d(0), '17:00', 'Telefon', 4, 4, 'Ödeme planı seçeneklerini sor.'),
    A(d(1), '10:30', 'Toplantı', 3, 1, 'Dubleks için kat planını getir.'),
    A(d(2), '14:00', 'Yer gösterme', 2, 6),
    A(d(5), '11:00', 'Sözleşme', 0, 0, 'Satış ofisinde.'),
  ];
  const tasks: Task[] = [
    { id: uid(), text: 'Mostar Mahal 4+1 kat planını Toprak ailesine gönder', due: d(0), done: false },
    { id: uid(), text: 'Atakent 2+1 için kredi ön onay evraklarını iste', due: d(1), done: false },
    { id: uid(), text: 'Aydınlı dükkan broşürünü güncelle', due: d(-1), done: false },
    { id: uid(), text: 'Haftalık satış raporunu hazırla', due: d(3), done: false },
    { id: uid(), text: 'Mahal 3+1 ara kat satış dosyasını arşivle', due: d(-4), done: true },
  ];
  return { office, listings, clients, appts, tasks, log: [{ id: uid(), t: now.getTime(), text: 'Örnek veriler yüklendi' }], sample: true };
}
