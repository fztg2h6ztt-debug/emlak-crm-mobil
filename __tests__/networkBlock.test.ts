import { addBlocked, removeBlocked, reportMailto, withoutBlocked } from '../src/lib/networkBlock';

const L = (id: string, officeId: string, officeName: string) => ({ id, officeId, officeName, title: 'İlan ' + id }) as any;
const O = (id: string, name: string) => ({ id, name, tel: '', shared: 1 }) as any;
const R = (id: string, otherOffice: string) => ({ id, otherOffice }) as any;

describe('ofis ağı engelleme', () => {
  const d = {
    listings: [L('1', 'a', 'Ada Emlak'), L('2', 'b', 'Bora Gayrimenkul')],
    offices: [O('a', 'Ada Emlak'), O('b', 'Bora Gayrimenkul')],
    requests: [R('r1', 'ADA EMLAK'), R('r2', 'Bora Gayrimenkul')],
  };

  it('engellenen ofisin ilanını, kartını ve talebini gizler', () => {
    const out = withoutBlocked(d, [{ id: 'a', name: 'Ada Emlak' }]);
    expect(out.listings.map((x) => x.id)).toEqual(['2']);
    expect(out.offices.map((x) => x.id)).toEqual(['b']);
    expect(out.requests.map((x) => x.id)).toEqual(['r2']);
  });

  it('engel yoksa veriyi aynen bırakır', () => {
    expect(withoutBlocked(d, [])).toBe(d);
  });

  it('aynı ofisi iki kez eklemez, kaldırınca listeden çıkar', () => {
    const one = addBlocked([], { id: 'a', name: 'Ada Emlak' });
    expect(addBlocked(one, { id: 'a', name: 'Ada Emlak' })).toHaveLength(1);
    expect(removeBlocked(one, 'a')).toEqual([]);
  });

  it('şikayet e-postasına ilan ve ofis bilgisini yazar', () => {
    const url = reportMailto('destek@ornek.com', { kind: 'ilan', officeName: 'Ada Emlak', title: '3+1 Daire', id: '1' });
    expect(url.startsWith('mailto:destek@ornek.com?subject=')).toBe(true);
    const body = decodeURIComponent(url.split('&body=')[1]);
    expect(body).toContain('3+1 Daire');
    expect(body).toContain('Ada Emlak');
  });
});
