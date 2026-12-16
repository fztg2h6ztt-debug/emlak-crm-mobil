import { CURRENCIES, DEALS, LISTING_STATUS, LISTING_TYPES, type Currency, type Listing } from '../data/types';
import { lower, today, uid } from './format';
import { toCsv } from './office';
import { canonIl, ilceler } from './region';
import { homeCurrency } from './market';

/**
 * Excel'den toplu ilan yükleme. Kullanıcı Excel'deki satırları kopyalayıp yapıştırır (sekmeyle ayrılır)
 * ya da CSV dosyası seçer (noktalı virgül ya da virgül). İlk satır sütun başlıklarıdır; sütun sırası serbesttir.
 */

/** Şablondaki sütunlar; dışa aktarılan portföy dosyasıyla aynı adlar. */
export const IMPORT_COLUMNS = ['Başlık', 'İşlem', 'Tip', 'Fiyat', 'Para birimi', 'Oda', 'Brüt m²', 'Net m²', 'Kat', 'Bina yaşı', 'Isıtma', 'Şehir', 'İlçe', 'Mahalle', 'Mal sahibi', 'Mal sahibi tel', 'Durum', 'Ada', 'Parsel', 'Açıklama'] as const;
type Col = (typeof IMPORT_COLUMNS)[number];

/** Başlık satırındaki farklı yazımlar (Türkçe, İngilizce, Yunanca). */
const ALIASES: Record<string, Col> = {
  'başlık': 'Başlık', 'ilan başlığı': 'Başlık', title: 'Başlık', 'τίτλος': 'Başlık',
  'işlem': 'İşlem', 'işlem tipi': 'İşlem', deal: 'İşlem', 'satılık/kiralık': 'İşlem',
  'tip': 'Tip', 'emlak tipi': 'Tip', 'tür': 'Tip', type: 'Tip', 'τύπος': 'Tip',
  'fiyat': 'Fiyat', price: 'Fiyat', 'τιμή': 'Fiyat',
  'para birimi': 'Para birimi', currency: 'Para birimi', 'döviz': 'Para birimi',
  'oda': 'Oda', 'oda sayısı': 'Oda', rooms: 'Oda',
  'brüt m²': 'Brüt m²', 'brüt m2': 'Brüt m²', 'brüt': 'Brüt m²', 'gross m²': 'Brüt m²', 'gross m2': 'Brüt m²',
  'net m²': 'Net m²', 'net m2': 'Net m²', 'net': 'Net m²',
  'kat': 'Kat', 'bulunduğu kat': 'Kat', floor: 'Kat',
  'bina yaşı': 'Bina yaşı', 'yaş': 'Bina yaşı', age: 'Bina yaşı',
  'ısıtma': 'Isıtma', heating: 'Isıtma',
  'şehir': 'Şehir', 'il': 'Şehir', city: 'Şehir', province: 'Şehir',
  'ilçe': 'İlçe', district: 'İlçe',
  'mahalle': 'Mahalle', neighbourhood: 'Mahalle', neighborhood: 'Mahalle',
  'mal sahibi': 'Mal sahibi', owner: 'Mal sahibi',
  'mal sahibi tel': 'Mal sahibi tel', 'mal sahibi telefonu': 'Mal sahibi tel', 'owner phone': 'Mal sahibi tel',
  'durum': 'Durum', status: 'Durum',
  'ada': 'Ada', 'parsel': 'Parsel',
  'açıklama': 'Açıklama', description: 'Açıklama', 'not': 'Açıklama',
};

/** Bir satırı hücrelere böler; tırnak içindeki ayraçlar ve satır sonları korunur. */
export function parseTable(text: string): string[][] {
  const src = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const firstLine = src.split('\n').find((l) => l.trim()) ?? '';
  const count = (c: string) => firstLine.split(c).length - 1;
  const sep = count('\t') ? '\t' : count(';') >= count(',') && count(';') ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (q) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"' && !cell) q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
}

/** "4.250.000 TL", "4,250,000", "₺4250000" → 4250000; "85,5" → 85.5. */
export function parseNumber(s: string): number | undefined {
  const t = (s || '').replace(/[^\d.,-]/g, '');
  if (!t) return undefined;
  let n: string;
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) n = t.replace(/[.,]/g, '');
  else if (/^\d+,\d{1,2}$/.test(t)) n = t.replace(',', '.');
  else n = t.replace(/,/g, '');
  const v = Number(n);
  return Number.isFinite(v) && v > 0 ? v : undefined;
}

const pick = <T extends string>(list: readonly T[], v: string): T | undefined => list.find((x) => lower(x) === lower(v.trim()));

function deal(v: string): Listing['deal'] | undefined {
  const k = lower(v.trim());
  if (/sat|sale|sell|πώλ/.test(k)) return 'Satılık';
  if (/kira|rent|ενοικ/.test(k)) return 'Kiralık';
  return pick(DEALS, v);
}

function currency(v: string): Currency | undefined {
  const k = v.trim().toUpperCase();
  if (!k) return undefined;
  if (['TL', '₺', 'TRL'].includes(k)) return 'TRY';
  if (['$', 'DOLAR'].includes(k)) return 'USD';
  if (['€', 'EURO', 'AVRO'].includes(k)) return 'EUR';
  if (['£', 'STERLİN', 'STERLIN'].includes(k)) return 'GBP';
  return pick(CURRENCIES, k);
}

export interface ImportRow { line: number; listing: Listing }
export interface ImportError { line: number; reason: string }
export interface ImportResult { rows: ImportRow[]; errors: ImportError[]; duplicates: number; unknownColumns: string[] }

/**
 * Tabloyu ilanlara çevirir. Hatalı satırlar ayrı döner (satır numarası Excel'deki gibi, başlık 1. satır).
 * Aynı başlık, ilçe ve fiyatla zaten kayıtlı olan ilanlar tekrar eklenmez.
 * Hata metinleri Türkçe anahtardır; ekranda tx ile çevrilir.
 */
export function parseListings(text: string, existing: Listing[], homeIl: string): ImportResult {
  const table = parseTable(text);
  const res: ImportResult = { rows: [], errors: [], duplicates: 0, unknownColumns: [] };
  if (table.length < 2) return res;
  const head = table[0].map((h) => ALIASES[lower(h.replace(/\s+/g, ' ').trim())]);
  res.unknownColumns = table[0].filter((h, i) => h && !head[i]);
  const key = (l: Pick<Listing, 'title' | 'district' | 'price'>) => [lower(l.title.trim()), lower(l.district.trim()), l.price].join('|');
  const seen = new Set(existing.map(key));
  const day = today();
  table.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const get = (c: Col) => {
      const j = head.indexOf(c);
      return j < 0 ? '' : (cells[j] ?? '').trim();
    };
    const d = deal(get('İşlem'));
    const price = parseNumber(get('Fiyat'));
    const type = pick(LISTING_TYPES, get('Tip')) ?? (get('Tip') || 'Daire');
    const district = get('İlçe');
    const rooms = get('Oda').replace(/\s/g, '');
    const title = get('Başlık') || [district, rooms, type].filter(Boolean).join(' ');
    if (!title) return res.errors.push({ line, reason: 'İlan başlığı gerekli.' });
    if (!d) return res.errors.push({ line, reason: 'İşlem Satılık ya da Kiralık olmalı.' });
    if (!price) return res.errors.push({ line, reason: 'Fiyat gerekli.' });
    if (!district) return res.errors.push({ line, reason: 'İlçe seçin ya da yazın.' });
    const age = parseNumber(get('Bina yaşı'));
    const listing: Listing = {
      id: uid(),
      title,
      deal: d,
      type,
      price,
      currency: currency(get('Para birimi')) ?? homeCurrency(),
      gross: parseNumber(get('Brüt m²')),
      net: parseNumber(get('Net m²')),
      rooms,
      floor: get('Kat'),
      age: age != null ? Math.round(age) : undefined,
      heat: get('Isıtma'),
      city: canonIl(get('Şehir')) || homeIl,
      district,
      hood: get('Mahalle'),
      owner: get('Mal sahibi'),
      ownerTel: get('Mal sahibi tel'),
      status: pick(LISTING_STATUS, get('Durum')) ?? 'Aktif',
      desc: get('Açıklama'),
      photo: '',
      created: day,
      ...(get('Ada') ? { ada: get('Ada') } : {}),
      ...(get('Parsel') ? { parsel: get('Parsel') } : {}),
    };
    if (seen.has(key(listing))) { res.duplicates++; return; }
    seen.add(key(listing));
    res.rows.push({ line, listing });
  });
  return res;
}

/** Boş şablon: başlık satırı ve bir örnek satır. */
export const importTemplateCsv = (homeIl: string) =>
  toCsv([...IMPORT_COLUMNS], [['Örnek 3+1 daire', 'Satılık', 'Daire', 8_500_000, 'TRY', '3+1', 140, 120, '3', 10, 'Kombi', homeIl, ilceler(homeIl)[0] ?? '', '', '', '', 'Aktif', '', '', '']]);
