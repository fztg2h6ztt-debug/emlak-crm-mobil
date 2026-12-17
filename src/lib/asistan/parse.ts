// Sesli asistan: danışmanın konuşmasını (yazıya dökülmüş hâlini) anlayan çözümleyici.
// İnternete bağlanmaz, ücret çıkarmaz; her şey telefonda çalışır. Yalnız Türkçe anlar.
// Örnek: "Bugün Ahmet Bey ile görüştüm. 9 milyon TL bütçesi var. Başakşehir'de 3+1,
// tercihen site içerisinde daire arıyor. Eşiyle konuşup cuma günü dönüş yapacak."
import { DISTRICTS, ROOMS, type ClientHeat, type ClientKind, type Currency, type NoteKind } from '../../data/types';
import { ILCELER } from '../../data/iller';
import { addDays, ymd } from '../format';

export interface Parsed {
  /** Söylenen ad, unvanıyla: "Ahmet Bey". */
  name?: string;
  /** Kart aramada kullanılan ad parçaları, sadeleştirilmiş: ["ahmet"]. */
  nameTokens: string[];
  budget?: { min?: number; max: number; currency: Currency };
  district?: string;
  rooms?: string;
  type?: string;
  kind?: ClientKind;
  /** Site içi daire istiyor ("tercihen" denmişse de). */
  site: boolean;
  noteKind: NoteKind;
  /** Görüşmenin günü (dün dendiyse dün). */
  noteDate: string;
  followUp?: { date: string; label: string; reason: string; defaulted: boolean };
  heat: { value: ClientHeat; reasons: string[] };
  /** Notun kendisi: söylenen cümleler, temizlenmiş. */
  text: string;
}

const TR: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
/** Küçük harf, Türkçe harfler sadeleşir, kesme işaretleri düşer: "Başakşehir'de" → "basaksehirde". */
export const norm = (s: string) =>
  s
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşüâîû]/g, (c) => TR[c] ?? c)
    .replace(/[’'`´]/g, '')
    .trim();

const words = (s: string) =>
  norm(s)
    .replace(/(\d)\s*-\s*(\d)/g, '$1 ile $2')
    .split(/[^a-z0-9+.,]+/)
    .map((w) => w.replace(/^[.,]+|[.,]+$/g, ''))
    .filter(Boolean);

const TITLES = ['bey', 'hanim', 'beyefendi', 'hanimefendi'];
/** Ad sanılmaması gereken sözcükler. */
const STOP = new Set(
  ('bugun dun yarin az once sabah aksam ogleden sonra simdi demin ben biz musteri musterim musterimiz ile ve da de ki bir bu su o ' +
    'telefonda telefonla yuz yuze ofiste ofise gorustum gorusttum konustum aradim aradi geldi buluştuk bulustuk gosterdim').split(' '),
);
const cap = (w: string) => w.charAt(0).toLocaleUpperCase('tr') + w.slice(1);

/** Unvandan sonra gelen ekleri atar: "Beyle", "Bey'i", "Hanımın" → "Bey", "Hanım". */
function titleOf(token: string): string | null {
  const n = norm(token);
  for (const t of TITLES) if (n === t || (n.startsWith(t) && n.length - t.length <= 4)) return t === 'hanim' || t === 'hanimefendi' ? 'Hanım' : 'Bey';
  return null;
}
/** Ada gelen ekleri atar: "Ahmet'le" → "Ahmet", "Ayşe'yi" → "Ayşe". */
const bareName = (w: string) => w.replace(/[’'`´].*$/, '').replace(/[.,;:!?]+$/, '');

function findName(text: string): { name?: string; tokens: string[] } {
  const raw = text.split(/\s+/).filter(Boolean);
  // 1) "Ahmet Bey", "Ayşe Yılmaz Hanım"
  for (let i = 1; i < raw.length; i++) {
    const title = titleOf(raw[i]);
    if (!title) continue;
    const first = bareName(raw[i - 1]);
    if (!first || STOP.has(norm(first)) || /\d/.test(first)) continue;
    const parts = [first];
    const prev = i >= 2 ? bareName(raw[i - 2]) : '';
    if (prev && !STOP.has(norm(prev)) && /^[A-ZÇĞİÖŞÜ]/.test(prev) && !/[.!?]$/.test(raw[i - 2])) parts.unshift(prev);
    return { name: `${parts.map(cap).join(' ')} ${title}`, tokens: parts.map(norm) };
  }
  // 2) "Ahmet ile görüştüm", "Ayşe'yi aradım", "Mehmet Kaya'yla konuştum"
  const m = text.match(/([A-ZÇĞİÖŞÜ][a-zçğıöşü]+(?:\s+[A-ZÇĞİÖŞÜ][a-zçğıöşü]+)?)(?:[’']?(?:y?la|y?le|yı|yi|yu|yü|ı|i|u|ü)|\s+ile)\s+(?:telefonda\s+|yüz yüze\s+)?(?:görüş|konuş|arad|buluş)/);
  if (m) {
    const parts = m[1].split(/\s+/).filter((w) => !STOP.has(norm(w)));
    if (parts.length) return { name: parts.join(' '), tokens: parts.map(norm) };
  }
  return { tokens: [] };
}

// ——— Sayılar ———
const ONES: Record<string, number> = { bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9 };
const TENS: Record<string, number> = { on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50, altmis: 60, yetmis: 70, seksen: 80, doksan: 90 };

/** "dokuz", "on iki", "iki yüz elli", "9,5", "9.500.000" → sayı. Sözcük sayısıyla birlikte döner. */
function readNumber(ws: string[], i: number): { value: number; used: number } | null {
  const w = ws[i];
  if (w === undefined) return null;
  if (/^\d/.test(w)) {
    // "9.500.000" binlik ayraçlı; "9,5" ya da "9.5" ondalıklı.
    let v: number;
    if (/^\d{1,3}(\.\d{3})+$/.test(w)) v = Number(w.replace(/\./g, ''));
    else v = Number(w.replace(',', '.').replace(/[.,]$/, ''));
    if (!Number.isFinite(v)) return null;
    let used = 1;
    if (ws[i + 1] === 'bucuk') (v += 0.5), used++;
    return { value: v, used };
  }
  let v = 0;
  let used = 0;
  let any = false;
  while (i + used < ws.length) {
    const x = ws[i + used];
    if (x in ONES) v += ONES[x];
    else if (x in TENS) v += TENS[x];
    else if (x === 'yuz') v = (v || 1) * 100;
    else if (x === 'bucuk' && any) v += 0.5;
    else break;
    any = true;
    used++;
  }
  return any ? { value: v, used } : null;
}

const SCALE: Record<string, number> = { milyon: 1e6, milyonluk: 1e6, m: 1e6, bin: 1e3, binlik: 1e3, milyar: 1e9 };
const CURRENCY: [RegExp, Currency][] = [
  [/^(tl|lira|liralik|turk)/, 'TRY'],
  [/^(dolar|usd|\$)/, 'USD'],
  [/^(euro|avro|eur|€)/, 'EUR'],
  [/^(sterlin|pound|gbp|£)/, 'GBP'],
];

interface Amount {
  value: number;
  currency?: Currency;
  at: number;
  end: number;
}

function amounts(ws: string[]): Amount[] {
  const out: Amount[] = [];
  for (let i = 0; i < ws.length; i++) {
    const n = readNumber(ws, i);
    if (!n) continue;
    let j = i + n.used;
    let value = n.value;
    const sc = SCALE[ws[j]];
    if (!sc) continue; // Para sayılması için "milyon" ya da "bin" denmiş olmalı.
    value *= sc;
    j++;
    // "9 milyon 500 bin"
    const rest = readNumber(ws, j);
    if (rest && sc === 1e6 && ws[j + rest.used] === 'bin') {
      value += rest.value * 1e3;
      j += rest.used + 1;
    }
    let currency: Currency | undefined;
    const c = CURRENCY.find(([re]) => re.test(ws[j] ?? ''));
    if (c) (currency = c[1]), j++;
    out.push({ value: Math.round(value), currency, at: i, end: j });
    i = j - 1;
  }
  return out;
}

function findBudget(ws: string[]): Parsed['budget'] {
  const as = amounts(ws);
  if (!as.length) return undefined;
  // Bütçe sözcüğüne en yakın tutar; yoksa ilki.
  const near = (a: Amount) => {
    const k = ws.findIndex((w, idx) => /^(butce|butcesi|butcemiz|kadar|ustu|alti|fiyat|kira|kirasi)/.test(w) && Math.abs(idx - a.at) <= 6);
    return k >= 0 ? 0 : 1;
  };
  const sorted = [...as].sort((a, b) => near(a) - near(b) || a.at - b.at);
  const main = sorted[0];
  // "8 ile 9 milyon arası", "8-9 milyon": küçük sayı ölçeğini büyükten alır.
  let min: number | undefined;
  const before = ws.slice(Math.max(0, main.at - 3), main.at);
  const lo = before.length >= 2 && /^(ile|ila|-)$/.test(before[before.length - 1]) ? readNumber(ws, main.at - 2) : null;
  if (lo && lo.used === 1) {
    const scale = SCALE[ws[main.at + 1]] ?? 1;
    const v = lo.value * scale;
    if (v < main.value) min = v;
  }
  const other = as.find((a) => a !== main && a.end <= main.at + 1 && main.at - a.end <= 2 && /^(ile|ila)$/.test(ws[a.end] ?? ''));
  if (other && other.value < main.value) min = other.value;
  return { ...(min ? { min } : {}), max: main.value, currency: main.currency ?? other?.currency ?? 'TRY' };
}

// ——— Yer, oda, tip ———
const ALL_ILCE: string[] = (() => {
  const set = new Set<string>(DISTRICTS);
  for (const list of Object.values(ILCELER)) for (const d of list) set.add(d);
  return [...set];
})();
const SKIP_ILCE = new Set(['merkez', 'ova', 'yayla', 'pazar', 'sahil']);

function findDistrict(text: string): string | undefined {
  const ws = words(text);
  const hit = (list: readonly string[]) => {
    for (const d of list) {
      const n = norm(d).replace(/\s+/g, '');
      if (n.length < 4 || SKIP_ILCE.has(n)) continue;
      // "basaksehirde", "basaksehir", "basaksehirdeki", "basaksehirden"
      if (ws.some((w) => w === n || (w.startsWith(n) && w.length - n.length <= 5))) return d;
    }
    return undefined;
  };
  return hit(DISTRICTS) ?? hit(ALL_ILCE);
}

function findRooms(text: string): string | undefined {
  const n = norm(text);
  const m = n.match(/(\d)\s*(?:\+|arti)\s*(\d)/);
  if (m) {
    const r = Number(m[1]);
    if (r >= 6) return '6+';
    const v = `${r}+${m[2]}`;
    return (ROOMS as readonly string[]).includes(v) ? v : undefined;
  }
  const w = n.match(/\b(bir|iki|uc|dort|bes|alti)\s+arti\s+(bir|sifir|iki)\b/);
  if (w) {
    const r = ONES[w[1]];
    const s = w[2] === 'sifir' ? 0 : ONES[w[2]];
    if (r >= 6) return '6+';
    const v = `${r}+${s}`;
    return (ROOMS as readonly string[]).includes(v) ? v : undefined;
  }
  if (/\b(studyo|stüdyo)\b/.test(n)) return '1+0';
  return undefined;
}

function findType(n: string): string | undefined {
  if (/\b(villa)/.test(n)) return 'Villa';
  if (/\b(mustakil)/.test(n)) return 'Müstakil ev';
  if (/\b(rezidans)/.test(n)) return 'Rezidans';
  if (/\b(arsa)/.test(n)) return 'Arsa';
  if (/\b(dukkan)/.test(n)) return 'Dükkan';
  if (/\b(isyeri|ofis ariyor)/.test(n)) return 'İşyeri';
  if (/\b(daire|konut)/.test(n) || findRooms(n)) return 'Daire';
  return undefined;
}

function findKind(n: string): ClientKind | undefined {
  if (/\b(kiralik|kiraci|kirada|kira ile|kiraya|kiralamak)/.test(n)) return 'Kiracı';
  if (/\b(satilik|satin al|almak ist|alici|alacak|yatirimlik)/.test(n)) return 'Alıcı';
  return undefined;
}

// ——— Tarih ———
const DAY_NAMES = ['pazar', 'pazartesi', 'sali', 'carsamba', 'persembe', 'cuma', 'cumartesi'];
const MONTH_NAMES = ['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik'];
const NUMWORD: Record<string, number> = { ...ONES, on: 10 };
const LABEL_DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

/** Dönüş, arama ya da ziyaret anlatan cümle. */
const FOLLOW = /(donus|donecek|doner|arayacak|arayacagim|arayalim|arayin|arar\b|haber ver|haberlesecegiz|haberlesiriz|yazacak|bakmaya gel|gormeye gel|gelecek|gorusecegiz|gorusuruz|karar ver|dusunup|konusup|cevap ver|teklif ver|tekrar ara)/;

function weekdayAfter(from: Date, dow: number, nextWeek: boolean): Date {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  let diff = (dow - d.getDay() + 7) % 7;
  if (diff === 0) diff = 7;
  if (nextWeek) {
    // "haftaya cuma": gelecek takvim haftasının (pazartesi başlar) cuması.
    const mondayNext = new Date(d);
    mondayNext.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
    const t = new Date(mondayNext);
    t.setDate(mondayNext.getDate() + ((dow + 6) % 7));
    return t;
  }
  d.setDate(d.getDate() + diff);
  return d;
}

/** Cümledeki tarihi bulur. Yoksa null. */
export function findDate(sentence: string, now: Date): { date: string; label: string } | null {
  const ws = words(sentence);
  const n = ws.join(' ');
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i];
    const dow = DAY_NAMES.findIndex((d) => w === d || (w.startsWith(d) && w.length - d.length <= 4 && !(d === 'pazar' && w.startsWith('pazartesi'))));
    if (dow >= 0) {
      const nextWeek = ws[i - 1] === 'haftaya' || ws[i - 1] === 'gelecek' || ws[i - 1] === 'onumuzdeki';
      const d = weekdayAfter(now, dow, nextWeek);
      return { date: ymd(d), label: `${nextWeek ? 'Haftaya ' : ''}${LABEL_DAYS[dow]}` };
    }
  }
  if (/\b(obur gun|ertesi gun)/.test(n)) return { date: addDays(2, now), label: 'Öbür gün' };
  if (/\byarin/.test(n)) return { date: addDays(1, now), label: 'Yarın' };
  const after = n.match(/\b(\d+|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on)\s+(gun|hafta|ay)\s+(sonra|icinde)/);
  if (after) {
    const k = /^\d+$/.test(after[1]) ? Number(after[1]) : NUMWORD[after[1]];
    const unit = after[2] === 'gun' ? 1 : after[2] === 'hafta' ? 7 : 30;
    return { date: addDays(k * unit, now), label: `${k} ${after[2] === 'gun' ? 'gün' : after[2]} sonra` };
  }
  if (/\b(haftaya|gelecek hafta|onumuzdeki hafta)/.test(n)) return { date: addDays(7, now), label: 'Haftaya' };
  const dm = n.match(/\b(\d{1,2})\s+(ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)/);
  if (dm) {
    const m = MONTH_NAMES.indexOf(dm[2]);
    let d = new Date(now.getFullYear(), m, Number(dm[1]));
    if (ymd(d) < ymd(now)) d = new Date(now.getFullYear() + 1, m, Number(dm[1]));
    return { date: ymd(d), label: `${dm[1]} ${cap(dm[2])}` };
  }
  const ayin = n.match(/\bayin\s+(\d{1,2})/);
  if (ayin) {
    let d = new Date(now.getFullYear(), now.getMonth(), Number(ayin[1]));
    if (ymd(d) < ymd(now)) d = new Date(now.getFullYear(), now.getMonth() + 1, Number(ayin[1]));
    return { date: ymd(d), label: `Ayın ${ayin[1]}'i` };
  }
  return null;
}

const sentences = (t: string) =>
  t
    .split(/(?<=[.!?])\s+|\n+/)
    .map((x) => x.trim())
    .filter(Boolean);

function findFollowUp(text: string, now: Date): Parsed['followUp'] {
  const ss = sentences(text);
  const s = ss.find((x) => FOLLOW.test(norm(x))) ?? ss.find((x) => findDate(x, now) && !/^\s*(bugun|dun)\b/.test(norm(x)));
  if (!s) return undefined;
  const d = findDate(s, now);
  const reason = s.replace(/[.!?]+$/, '');
  if (d) return { ...d, reason, defaulted: false };
  return { date: addDays(3, now), label: '3 gün sonra', reason, defaulted: true };
}

// ——— Sıcaklık ———
const HOT = /(acil|acelesi var|hemen|bu ay icinde|bu hafta|nakit|pesin|kredi onay|kapora|teklif ver|cok begendi|begendi|cok ilgili|gormek istiyor|bakmaya gelecek|gormeye gelecek)/;
const COLD = /(acelesi yok|belki|ileride|seneye|sadece bakiyor|simdilik|vazgecti|ilgilenmiyor|emin degil|fikir edinmek|piyasayi yokluyor|bir sure sonra)/;

function evaluateHeat(p: Omit<Parsed, 'heat' | 'text'>, n: string, now: Date): Parsed['heat'] {
  let score = 0;
  const reasons: string[] = [];
  if (p.budget) (score += 2), reasons.push('bütçesi belli');
  const crit = [p.district && 'bölge', p.rooms && 'oda sayısı', p.type && 'tip'].filter(Boolean);
  if (crit.length) (score += crit.length >= 2 ? 2 : 1), reasons.push(`${crit.join(', ')} belli`);
  if (p.followUp && !p.followUp.defaulted) {
    const days = (Date.parse(p.followUp.date) - Date.parse(ymd(now))) / 864e5;
    if (days <= 7) (score += 2), reasons.push(`${p.followUp.label.toLocaleLowerCase('tr')} dönüş sözü var`);
    else (score += 1), reasons.push('ileri bir tarihte dönecek');
  }
  const hot = n.match(HOT);
  if (hot) (score += 2), reasons.push('istekli olduğunu gösteren bir söz var');
  const cold = n.match(COLD);
  if (cold) (score -= 3), reasons.push('acelesi olmadığını gösteren bir söz var');
  const value: ClientHeat = score >= 5 ? 'Sıcak' : score >= 2 ? 'Ilık' : 'Soğuk';
  return { value, reasons };
}

function findNoteKind(n: string): NoteKind {
  if (/(whatsapp|wp den|mesajlas|mesaj att|yazis)/.test(n)) return 'WhatsApp';
  if (/(yuz yuze|ofise geldi|ofiste|bulustuk|bulustum|gosterdim|yer gosterme|daireyi gezdi|gezdirdim|ziyaret)/.test(n)) return 'Yüz yüze';
  return 'Telefon';
}

/** Konuşmayı çözümler. now: tarihlerin hesaplandığı an (testlerde sabit verilir). */
export function parseSpeech(input: string, now: Date = new Date()): Parsed {
  const text = input.replace(/\s+/g, ' ').trim();
  const n = norm(text);
  const ws = words(text);
  const { name, tokens } = findName(text);
  const rooms = findRooms(text);
  const base = {
    name,
    nameTokens: tokens,
    budget: findBudget(ws),
    district: findDistrict(text),
    rooms,
    type: findType(n),
    kind: findKind(n),
    site: /(site ici|site icinde|site icerisinde|sitede|site icerisi|siteli)/.test(n),
    noteKind: findNoteKind(n),
    noteDate: /\bdun\b/.test(n) && !/\bbugun\b/.test(n) ? addDays(-1, now) : ymd(now),
    followUp: findFollowUp(text, now),
  };
  const cleaned = text.charAt(0).toLocaleUpperCase('tr') + text.slice(1);
  return { ...base, heat: evaluateHeat(base, n, now), text: /[.!?]$/.test(cleaned) ? cleaned : `${cleaned}.` };
}
