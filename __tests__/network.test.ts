/// <reference types="jest" />
import type { Client } from '../src/data/types';
import {
  asListing, clientsForNetworkListing, messageLeaks, networkMatchesForClient, parseShare,
  rowToNetworkListing, rowToNetworkOffice, rowToNetworkRequest,
} from '../src/lib/network';

const client = (o: Partial<Client> = {}): Client => ({
  id: 'c1', name: 'Ayşe Demirtaş', tel: '0555 999 88 77', kind: 'Alıcı', heat: 'Sıcak', type: 'Daire', rooms: '3+1', district: 'Kadıköy', budMin: 8_000_000, budMax: 12_000_000,
  note: '', created: '2026-01-01', last: '2026-01-01', ...o,
});
const row = (o: Record<string, unknown> = {}) => ({
  id: 'n1', office_id: 'o2', office_name: 'Kara Emlak', office_tel: '0555 000 00 33', title: 'Moda 3+1', deal: 'Satılık', type: 'Daire', price: '10000000',
  currency: 'TRY', gross: 120, net: 100, rooms: '3+1', floor: '2', age: 5, heat: 'Kombi', city: 'İstanbul', district: 'Kadıköy', hood: 'Moda',
  status: 'Aktif', photos: ['https://x.supabase.co/a.jpg', 'http://kotu.example/b.jpg'], created: '2026-12-01', ...o,
});

describe('ofisler arası ağ', () => {
  it('sunucu satırları okunur, güvensiz fotoğraf atılır, mal sahibi alanı boş', () => {
    const n = rowToNetworkListing(row());
    expect(n.price).toBe(10_000_000);
    expect(n.photos).toEqual(['https://x.supabase.co/a.jpg']);
    const l = asListing(n);
    expect(l.owner).toBe('');
    expect(l.ownerTel).toBe('');
    expect(l.desc).toBe('');
    expect(rowToNetworkOffice({ id: 'o2', name: 'Kara', tel: '1', since: null, shared: '3' }).shared).toBe(3);
    const r = rowToNetworkRequest({ id: 'r', listing_id: 'n1', listing_title: 'Moda', incoming: true, other_office: 'Deniz', other_tel: '', other_agent: 'Ece', share_pct: '40.5', message: '', reply: '', status: 'Bekliyor', created_at: '2026-12-11T10:00:00Z', answered_at: null });
    expect(r.sharePct).toBe(40.5);
    expect(r.answeredAt).toBeUndefined();
  });

  it('kendi müşterilerimizle telefonda eşleşir', () => {
    const list = [rowToNetworkListing(row()), rowToNetworkListing(row({ id: 'n2', district: 'Şişli', rooms: '1+1', type: 'Villa' })), rowToNetworkListing(row({ id: 'n3', deal: 'Kiralık', price: 40000 }))];
    expect(networkMatchesForClient(client(), list).map((m) => m.listing.id)).toEqual(['n1']);
    expect(clientsForNetworkListing(list[0], [client(), client({ id: 'c2', kind: 'Kiracı' })]).map((m) => m.client.id)).toEqual(['c1']);
  });

  it('talep mesajında müşteri bilgisi uyarısı', () => {
    const cs = [client()];
    expect(messageLeaks('3+1 arayan alıcım var', cs)).toBe('');
    expect(messageLeaks('Müşterim Ayşe Demirtaş ile gelelim', cs)).toContain('adı');
    expect(messageLeaks('Numarası 0555 999 88 77', cs)).toContain('telefon');
    expect(messageLeaks('5559998877 ara', cs)).toContain('telefon');
  });

  it('komisyon payı', () => {
    expect(parseShare('50')).toBe(50);
    expect(parseShare('%33,5')).toBe(33.5);
    expect(parseShare('0')).toBeNull();
    expect(parseShare('150')).toBeNull();
    expect(parseShare('')).toBeNull();
  });
});
