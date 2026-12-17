// Sesli asistan: çözümlenen konuşmadan "ne değişecek" planını çıkarır.
// Plan kaydedilmeden önce danışmana gösterilir; onay verilmeden hiçbir şey yazılmaz.
// Asistan silmez, mesaj göndermez, ödeme yapmaz: yalnız kart günceller, not ve görev ekler.
import type { Client, ClientNote, Listing } from '../../data/types';
import { budget, money, uid } from '../format';
import { matchesForClient, type Match } from '../match';
import { norm, type Parsed } from './parse';

export const SITE_FEATURE = 'Site içinde';
const SITE_NOTE = 'Site içinde daire tercih ediyor.';

export interface Change {
  label: string;
  from: string;
  to: string;
}

export interface AssistantMatch extends Match {
  /** İlan site içinde ve müşteri site istiyor. */
  site: boolean;
}

export type Plan =
  | {
      status: 'pick';
      /** none: kart bulunamadı; many: aynı adda birden çok kart; noname: konuşmada ad yok. */
      reason: 'none' | 'many' | 'noname';
      candidates: Client[];
      parsed: Parsed;
    }
  | {
      status: 'ready';
      isNew: boolean;
      client: Client;
      changes: Change[];
      note: ClientNote;
      task?: { text: string; due: string; label: string; defaulted: boolean };
      matches: AssistantMatch[];
      parsed: Parsed;
    };

/** Konuşmadaki adla eşleşen kartlar. "Ahmet" → adında "Ahmet" geçen bütün müşteriler. */
export function findClients(tokens: string[], clients: Client[]): Client[] {
  if (!tokens.length) return [];
  const hits = clients.filter((c) => {
    const parts = norm(c.name).split(/\s+/);
    return tokens.every((t) => parts.includes(t));
  });
  if (hits.length) return hits;
  // Söyleyiş farkı: "Ahmed" ile "Ahmet" gibi tek harf farkı ya da baş harfleri tutan kısaltma.
  return clients.filter((c) => {
    const parts = norm(c.name).split(/\s+/);
    return tokens.every((t) => parts.some((p) => t.length >= 4 && p.length >= 4 && (p.startsWith(t.slice(0, -1)) || t.startsWith(p.slice(0, -1)))));
  });
}

const show = (v: string | undefined) => v || 'boş';
const fmtBudget = (min?: number, max?: number, cur?: string) => (min && max ? budget(min, max, cur) : max ? `en çok ${money(max, cur)}` : 'boş');

/** Planı kurar. clientId verilirse o kart, createNew verilirse yeni kart kullanılır. */
export function buildPlan(
  parsed: Parsed,
  clients: Client[],
  listings: Listing[],
  today: string,
  opts: { clientId?: string; createNew?: boolean } = {},
): Plan {
  let base: Client | undefined;
  let isNew = false;
  if (opts.clientId) base = clients.find((c) => c.id === opts.clientId);
  else if (!opts.createNew) {
    const found = findClients(parsed.nameTokens, clients);
    if (found.length !== 1) {
      const reason = !parsed.nameTokens.length ? 'noname' : found.length ? 'many' : 'none';
      return { status: 'pick', reason, candidates: found, parsed };
    }
    base = found[0];
  }
  if (!base) {
    isNew = true;
    base = {
      id: uid(),
      name: parsed.name ?? 'Yeni müşteri',
      tel: '',
      kind: parsed.kind ?? 'Alıcı',
      heat: 'Ilık',
      type: '',
      rooms: '',
      district: '',
      note: '',
      created: today,
      last: '',
    };
  }

  const next: Client = { ...base };
  const changes: Change[] = [];
  const set = <K extends keyof Client>(key: K, value: Client[K] | undefined, label: string, fmt: (v: Client[K]) => string = (v) => show(v as string)) => {
    if (value === undefined || value === base![key]) return;
    if (!isNew) changes.push({ label, from: fmt(base![key]), to: fmt(value) });
    else changes.push({ label, from: '', to: fmt(value) });
    next[key] = value as Client[K];
  };

  if (parsed.kind && parsed.kind !== base.kind && (isNew || base.kind === 'Alıcı' || base.kind === 'Kiracı')) set('kind', parsed.kind, 'Müşteri tipi');
  if (parsed.budget) {
    const b = parsed.budget;
    const min = b.min ?? (base.budMin && base.budMin < b.max && (base.currency || 'TRY') === b.currency ? base.budMin : undefined);
    const before = fmtBudget(base.budMin, base.budMax, base.currency);
    const after = fmtBudget(min, b.max, b.currency);
    if (b.max !== base.budMax || min !== base.budMin || b.currency !== (base.currency || 'TRY')) {
      changes.push({ label: 'Bütçe', from: isNew ? '' : before, to: after });
      next.budMax = b.max;
      next.budMin = min;
      next.currency = b.currency;
    }
  }
  set('district', parsed.district, 'İlçe');
  set('rooms', parsed.rooms, 'Oda');
  set('type', parsed.type, 'Tip');
  set('heat', parsed.heat.value, 'Sıcaklık');
  if (parsed.site && !norm(base.note).includes('site icinde')) {
    const note = base.note ? `${base.note.trim()} ${SITE_NOTE}` : SITE_NOTE;
    changes.push({ label: 'Kart notu', from: isNew ? '' : show(base.note), to: note });
    next.note = note;
  }

  const note: ClientNote = { id: uid(), date: parsed.noteDate, kind: parsed.noteKind, text: parsed.text };
  if (note.kind !== 'Not' && note.date > (next.last || '')) next.last = note.date;

  const who = next.name;
  const task = parsed.followUp
    ? {
        text: `${who} takibi: ${parsed.followUp.reason.charAt(0).toLocaleLowerCase('tr')}${parsed.followUp.reason.slice(1)}`,
        due: parsed.followUp.date,
        label: parsed.followUp.label,
        defaulted: parsed.followUp.defaulted,
      }
    : undefined;

  const wantsSite = parsed.site || norm(next.note).includes('site icinde');
  // Bütçeyi %10'dan fazla aşan ilan, puanı yetse de gösterilmez.
  const cur = next.currency || 'TRY';
  const affordable = (l: Listing) => !next.budMax || (l.currency || 'TRY') !== cur || l.price <= next.budMax * 1.1;
  const matches = matchesForClient(next, listings)
    .filter((m) => affordable(m.listing))
    .map((m) => ({ ...m, site: wantsSite && (m.listing.features ?? []).includes(SITE_FEATURE) }))
    .sort((a, b) => b.score + (b.site ? 10 : 0) - (a.score + (a.site ? 10 : 0)));

  return { status: 'ready', isNew, client: next, changes, note, task, matches, parsed };
}

/** Kısa, sesli okunacak özet. */
export function summary(p: Extract<Plan, { status: 'ready' }>): string {
  const parts = [`${p.client.name} ${p.isNew ? 'için yeni kart açıldı' : 'kartı güncellendi'}`, 'görüşme notu kaydedildi'];
  if (p.task) parts.push(`${p.task.label.toLocaleLowerCase('tr')} için takip görevi eklendi`);
  parts.push(p.matches.length ? `${p.matches.length} uygun ilan buldum` : 'uygun ilan bulamadım');
  return parts.join(', ') + '.';
}
