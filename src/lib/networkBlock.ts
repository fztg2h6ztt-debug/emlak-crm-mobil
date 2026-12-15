// Ofis ağında engelleme ve şikayet (Apple 1.2: kullanıcı içeriği olan uygulamada şikayet ve engelleme şart).
// Engelleme bu cihazda tutulur: engellenen ofisin ilanları, kartı ve talepleri bir daha görünmez.
// Şikayet, geliştiriciye e-postayla gider; ilan ve ofis bilgisi e-postaya hazır yazılır.
import type { NetworkListing, NetworkOffice, NetworkRequest } from './network';

export interface BlockedOffice {
  id: string;
  name: string;
}

export const BLOCK_KEY = 'emlak-crm/network-blocked';

const norm = (s: string) => s.trim().toLocaleLowerCase('tr');

/** Engellenen ofislerin ilanlarını, kartlarını ve taleplerini çıkarır. Talepte ofis kimliği olmadığı için ad ile eşlenir. */
export function withoutBlocked<T extends { listings: NetworkListing[]; offices: NetworkOffice[]; requests: NetworkRequest[] }>(d: T, blocked: BlockedOffice[]): T {
  if (!blocked.length) return d;
  const ids = new Set(blocked.map((b) => b.id));
  const names = new Set(blocked.map((b) => norm(b.name)).filter(Boolean));
  return {
    ...d,
    listings: d.listings.filter((l) => !ids.has(l.officeId) && !names.has(norm(l.officeName))),
    offices: d.offices.filter((o) => !ids.has(o.id) && !names.has(norm(o.name))),
    requests: d.requests.filter((r) => !names.has(norm(r.otherOffice))),
  };
}

export function addBlocked(list: BlockedOffice[], b: BlockedOffice): BlockedOffice[] {
  if (!b.id && !b.name) return list;
  return list.some((x) => (b.id && x.id === b.id) || (b.name && norm(x.name) === norm(b.name))) ? list : [...list, b];
}

export const removeBlocked = (list: BlockedOffice[], id: string) => list.filter((x) => x.id !== id);

/** Şikayet e-postası (mailto) adresi. */
export function reportMailto(to: string, what: { kind: 'ilan' | 'ofis'; officeName: string; title?: string; id: string; reporterOffice?: string }): string {
  const subject = `Emlak CRM şikayet: ${what.kind === 'ilan' ? 'ağdaki ilan' : 'ofis'}`;
  const body = [
    'Şikayet nedeni (lütfen yazın):',
    '',
    '',
    '---',
    what.kind === 'ilan' ? `İlan: ${what.title ?? ''} (${what.id})` : `Ofis kimliği: ${what.id}`,
    `Paylaşan ofis: ${what.officeName}`,
    what.reporterOffice ? `Şikayet eden ofis: ${what.reporterOffice}` : '',
  ].filter((l, i, a) => l || i < 3 || a[i - 1] !== '').join('\n');
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
