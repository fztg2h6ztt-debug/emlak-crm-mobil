import fs from 'fs';
import path from 'path';

import { adminDate, adminTotals, officeState, parseOverview, sortOffices } from '../src/lib/admin';

const raw = {
  generated_at: '2026-12-17T21:00:00Z',
  offices: [
    { id: '1', name: 'günaydınproperty', created_at: '2026-12-09T10:00:00Z', plan: 'premium', plan_until: null, owner_email: 'ben@x', mine: true, members: 1, listings: 2, clients: 0, last_sign_in: '2026-12-17T08:00:00Z', last_record: null, team: [{ name: 'Salih', email: 'ben@x', role: 'owner' }] },
    { id: '2', name: 'Yarım', created_at: '2026-12-11T10:00:00Z', plan: 'free', owner_email: null, members: 0, listings: 0, clients: 0, team: [] },
    { id: '3', name: 'Deniz Emlak', created_at: '2026-12-15T10:00:00Z', plan: 'premium', plan_until: '2027-01-14T10:00:00Z', owner_email: 'a@x', mine: false, members: '2', listings: 3, clients: 1, last_sign_in: '2026-12-16T09:00:00Z', last_record: '2026-12-16T09:30:00Z', team: [{ name: 'Ali', email: 'a@x', role: 'owner' }, { name: 'Berk', email: 'b@x', role: 'agent' }] },
    { id: '4', name: 'Kara Emlak', created_at: '2026-12-16T10:00:00Z', plan: 'premium', owner_email: 'c@x', members: 1, listings: 0, clients: 0, last_sign_in: '2026-12-17T07:00:00Z', team: [{ name: 'Cem', email: 'c@x', role: 'owner' }] },
  ],
  loose_users: [{ email: 'bos@x', created_at: '2026-12-12T10:00:00Z', last_sign_in: null }],
};

describe('yönetici ekranı', () => {
  it('sunucu boş dönerse (yönetici değil) veri yok', () => {
    expect(parseOverview(null)).toBeNull();
    expect(parseOverview({})).toBeNull();
    expect(parseOverview('x')).toBeNull();
  });

  it('yanıtı okur', () => {
    const d = parseOverview(raw)!;
    expect(d.offices).toHaveLength(4);
    expect(d.offices[2]).toMatchObject({ name: 'Deniz Emlak', members: 2, listings: 3, clients: 1, ownerEmail: 'a@x', mine: false });
    expect(d.offices[2].team.map((m) => m.email)).toEqual(['a@x', 'b@x']);
    expect(d.looseUsers).toEqual([{ email: 'bos@x', createdAt: '2026-12-12T10:00:00Z', lastSignIn: null }]);
  });

  it('ofis durumunu ayırır ve toplamlara kendi ofisini katmaz', () => {
    const d = parseOverview(raw)!;
    expect(d.offices.map(officeState)).toEqual(['aktif', 'yarim', 'aktif', 'bos']);
    expect(adminTotals(d)).toEqual({ offices: 3, active: 1, empty: 1, half: 1, people: 3, listings: 3, clients: 1, loose: 1 });
  });

  it('sıralar', () => {
    const d = parseOverview(raw)!;
    expect(sortOffices(d.offices, 'yeni').map((o) => o.id)).toEqual(['4', '3', '2', '1']);
    expect(sortOffices(d.offices, 'son-giris').map((o) => o.id)).toEqual(['1', '4', '3', '2']);
    expect(sortOffices(d.offices, 'kayit').map((o) => o.id)).toEqual(['3', '1', '4', '2']);
  });

  it('tarihleri Türkiye saatiyle yazar', () => {
    expect(adminDate('2026-12-17T21:05:00Z', true)).toMatch(/18\.12\.2026.*00:05/);
    expect(adminDate('2026-12-09T10:00:00Z')).toBe('09.12.2026');
    expect(adminDate(null)).toBe('—');
  });

  it('sunucu işlevi girişsiz ziyaretçiye kapalı, depoda e-posta yok', () => {
    const sql = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261218_yonetici_ekrani.sql'), 'utf8');
    expect(sql).toMatch(/revoke all on function public\.admin_overview\(\) from public, anon/);
    expect(sql).toMatch(/revoke all on public\.app_admins from public, anon, authenticated/);
    expect(sql).toMatch(/security definer/);
    expect(sql).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
  });
});
