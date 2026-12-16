// Sözleşme ve belge şablonları: ilan ve müşteri kayıtlarından doldurulur, logolu PDF olarak kaydedilir ya da gönderilir.
// Dayanak: Taşınmaz Ticareti Hakkında Yönetmelik (yetkilendirme sözleşmesi, taşınmaz gösterme belgesi, hizmet bedeli)
// ve 6098 sayılı Türk Borçlar Kanunu (kira, güvence, kira artışı, kapora). Şablonlar örnektir, hukuki danışmanlık değildir.
// Kimlik numarası gibi bilgiler uygulamada tutulmaz; belgede elle doldurulacak boş satır olarak çıkar.
import type { Client, Listing, Office } from '../data/types';
import { fdate, money, today } from './format';

export type DocKind = 'gosterme' | 'yetki-satis' | 'yetki-kira' | 'kira' | 'kapora' | 'gosterme-el' | 'gosterme-en';
/** Belgenin dili: Türkiye şablonları Türkçe, Yunanistan yer gösterme belgesi Yunanca ya da İngilizce. */
export type DocLang = 'tr' | 'el' | 'en';

/** Ofisin belge bilgileri; telefonda saklanır, veritabanına yazılmaz. */
export interface DocSettings {
  /** Taşınmaz ticareti yetki belgesi numarası */
  yetkiNo: string;
  address: string;
  /** Sorumlu emlak danışmanı */
  consultant: string;
}

export const EMPTY_SETTINGS: DocSettings = { yetkiNo: '', address: '', consultant: '' };

export interface DocCtx {
  office: Office;
  settings: DocSettings;
  listing?: Listing;
  client?: Client;
  /** Gösterme tarihi gibi bir randevudan gelen gün, YYYY-MM-DD */
  day?: string;
  time?: string;
}

export interface DocField {
  key: string;
  label: string;
  hint?: string;
  multiline?: boolean;
  /** Kayıtlardan ilk değer */
  init?: (c: DocCtx) => string;
}

export interface DocSection {
  heading?: string;
  rows?: [string, string][];
  paras?: string[];
}

/** PDF ve ön izleme aynı veriden çizilir. */
export interface DocData {
  title: string;
  subtitle: string;
  sections: DocSection[];
  /** İmza kutularının başlıkları */
  signs: { role: string; name: string }[];
  notice: string;
  officeName: string;
  agent: string;
  tel: string;
  logo: string;
  date: string;
  fileTitle: string;
  lang?: DocLang;
}

export interface DocTemplate {
  kind: DocKind;
  title: string;
  /** Listede görünen kısa açıklama */
  desc: string;
  /** İlan seçimi gerekli mi */
  listing: boolean;
  /** Müşteri seçimi; etiket boşsa sorulmaz */
  clientLabel: string;
  fields: DocField[];
  build: (c: DocCtx, v: Record<string, string>) => Omit<DocData, 'officeName' | 'agent' | 'tel' | 'logo' | 'date' | 'notice'>;
  lang?: DocLang;
}

export const NOTICE =
  'Bu belge Emlak CRM şablonundan hazırlanmıştır ve hukuki danışmanlık değildir. İmzalamadan önce taraflarca kontrol edilmesi, gerekiyorsa bir avukata danışılması önerilir.';
export const BLANK = '............................................';
const blank = (v?: string) => (v && v.trim() ? v.trim() : BLANK);

const isRent = (l?: Listing) => l?.deal === 'Kiralık';
const priceText = (l?: Listing) => (l && l.price ? `${money(l.price, l.currency)}${isRent(l) ? ' /ay' : ''}` : '');
const address = (l?: Listing) => (l ? [l.hood && `${l.hood} Mah.`, l.district, l.city].filter(Boolean).join(', ') : '');
const tapu = (l?: Listing) => {
  if (!l) return '';
  const t = [l.ada ? `${l.ada} ada` : '', l.parsel ? `${l.parsel} parsel` : ''].filter(Boolean).join(' ');
  return t;
};
const size = (l?: Listing) => (l ? [l.gross ? `${l.gross} m² brüt` : '', l.net ? `${l.net} m² net` : ''].filter(Boolean).join(', ') : '');
const longDate = (d: string) => (d ? `${fdate(d)} ${d.slice(0, 4)}` : '');
/** Gün sonra bir tarih, YYYY-MM-DD. */
const plusMonths = (d: string, m: number) => {
  const [y, mo, da] = d.split('-').map(Number);
  const x = new Date(y, mo - 1 + m, da);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

/** Kayıtlı ilanın belgede kullanılan özeti. */
const propertyRows = (c: DocCtx, v: Record<string, string>): [string, string][] => {
  const l = c.listing;
  return [
    ['Taşınmaz', blank(l ? [l.title, l.type, l.rooms].filter(Boolean).join(' · ') : '')],
    ['Adres', blank(v.adres)],
    ['Tapu (il/ilçe/mahalle, ada/parsel)', blank(v.tapu)],
    ['Yüzölçümü', blank(size(l))],
    ['Bina yaşı / kat', blank(l ? [l.age != null ? `${l.age} yaş` : '', l.floor ? `${l.floor}. kat` : ''].filter(Boolean).join(', ') : '')],
  ];
};

const officeRows = (c: DocCtx): [string, string][] => [
  ['İşletme', blank(c.office.name)],
  ['Yetki belgesi no', blank(c.settings.yetkiNo)],
  ['Adres', blank(c.settings.address)],
  ['Telefon', blank(c.office.tel)],
  ['Sorumlu emlak danışmanı', blank(c.settings.consultant || c.office.agent)],
];

const partyRows = (name?: string, tel?: string): [string, string][] => [
  ['Adı soyadı', blank(name)],
  ['T.C. kimlik no', BLANK],
  ['Telefon', blank(tel)],
  ['Tebligat adresi', BLANK],
];

const common: DocField[] = [
  { key: 'adres', label: 'Taşınmazın açık adresi', init: (c) => address(c.listing) },
  { key: 'tapu', label: 'Tapu bilgisi', hint: 'İl / ilçe / mahalle, ada, parsel, bağımsız bölüm no', init: (c) => tapu(c.listing) },
];

export const TEMPLATES: DocTemplate[] = [
  {
    kind: 'gosterme',
    title: 'Yer gösterme belgesi',
    desc: 'Satılık ya da kiralık mülkü gösterdikten sonra müşteriye imzalatılır (taşınmaz gösterme belgesi).',
    listing: true,
    clientLabel: 'Mülk gösterilen müşteri',
    fields: [
      ...common,
      { key: 'gun', label: 'Gösterim tarihi', hint: 'GG.AA.YYYY', init: (c) => longDate(c.day || today()) },
      { key: 'saat', label: 'Saat', init: (c) => c.time || '' },
      { key: 'fiyat', label: 'İlan fiyatı', init: (c) => priceText(c.listing) },
      { key: 'bedel', label: 'Hizmet bedeli', init: (c) => (isRent(c.listing) ? 'Bir aylık kira bedeli + KDV' : 'Satış bedelinin %2\'si + KDV') },
      { key: 'not', label: 'Not', multiline: true, init: () => '' },
    ],
    build: (c, v) => ({
      title: 'TAŞINMAZ (YER) GÖSTERME BELGESİ',
      subtitle: isRent(c.listing) ? 'Kiralık taşınmaz' : 'Satılık taşınmaz',
      fileTitle: `Yer gosterme ${c.client?.name || ''}`,
      sections: [
        { heading: 'Emlak işletmesi', rows: officeRows(c) },
        { heading: isRent(c.listing) ? 'Kiracı adayı' : 'Alıcı adayı', rows: partyRows(c.client?.name, c.client?.tel) },
        { heading: 'Gösterilen taşınmaz', rows: [...propertyRows(c, v), ['İlan fiyatı', blank(v.fiyat)], ['Gösterim tarihi ve saati', blank([v.gun, v.saat].filter(Boolean).join(' '))]] },
        {
          paras: [
            `Yukarıda bilgileri yazılı taşınmaz, ${blank(v.gun)} tarihinde ${blank(c.office.name)} tarafından ${isRent(c.listing) ? 'kiralamak' : 'satın almak'} amacıyla tarafıma gösterilmiştir. Gösterim için tarafımdan herhangi bir ücret alınmamıştır.`,
            `Bu taşınmazı doğrudan malikinden ya da başka bir kişi veya işletme aracılığıyla ${isRent(c.listing) ? 'kiralamam' : 'satın almam'} hâlinde, Taşınmaz Ticareti Hakkında Yönetmelik uyarınca ${blank(v.bedel)} tutarındaki hizmet bedelini ${blank(c.office.name)} işletmesine ödemeyi kabul ederim.`,
            ...(v.not?.trim() ? [v.not.trim()] : []),
          ],
        },
      ],
      signs: [
        { role: isRent(c.listing) ? 'Kiracı adayı' : 'Alıcı adayı', name: c.client?.name || '' },
        { role: 'Emlak danışmanı', name: c.settings.consultant || c.office.agent || '' },
      ],
    }),
  },
  {
    kind: 'yetki-satis',
    title: 'Satış yetki sözleşmesi',
    desc: 'Mal sahibiyle satışa aracılık için yazılı yetkilendirme sözleşmesi.',
    listing: true,
    clientLabel: '',
    fields: [
      { key: 'malik', label: 'Mal sahibi', init: (c) => c.listing?.owner || '' },
      { key: 'malikTel', label: 'Mal sahibi telefonu', init: (c) => c.listing?.ownerTel || '' },
      ...common,
      { key: 'fiyat', label: 'Satış fiyatı', init: (c) => priceText(c.listing) },
      { key: 'bedel', label: 'Hizmet bedeli (satıcıdan)', init: () => 'Satış bedelinin %2\'si + KDV' },
      { key: 'baslangic', label: 'Başlangıç', init: () => longDate(today()) },
      { key: 'bitis', label: 'Bitiş', init: (c) => longDate(c.listing?.authUntil || plusMonths(today(), 3)) },
      { key: 'tek', label: 'Yetki türü', hint: 'Tek yetkili ya da tek yetkili değil', init: () => 'Tek yetkili' },
      { key: 'imar', label: 'İmar durumu', init: () => '' },
      { key: 'serh', label: 'İpotek, haciz, şerh', hint: 'Yoksa "Yok" yazın', init: () => '' },
      { key: 'cayma', label: 'Cayma bedeli ve cezai şart', multiline: true, init: () => 'Mal sahibi süre dolmadan sözleşmeden cayarsa, kararlaştırılan hizmet bedeli kadar cayma bedeli öder.' },
    ],
    build: (c, v) => ({
      title: 'SATIŞ YETKİLENDİRME SÖZLEŞMESİ',
      subtitle: 'Taşınmaz satışına aracılık',
      fileTitle: `Satis yetki ${v.malik || c.listing?.title || ''}`,
      sections: [
        { heading: 'Emlak işletmesi', rows: officeRows(c) },
        { heading: 'Mal sahibi (müşteri)', rows: partyRows(v.malik, v.malikTel) },
        { heading: 'Taşınmaz', rows: [...propertyRows(c, v), ['İmar durumu', blank(v.imar)], ['İpotek, haciz, şerh', blank(v.serh)]] },
        { heading: 'Şartlar', rows: [['Satış fiyatı', blank(v.fiyat)], ['Hizmet bedeli', blank(v.bedel)], ['Süre', `${blank(v.baslangic)} – ${blank(v.bitis)}`], ['Yetki türü', blank(v.tek)]] },
        {
          heading: 'Hizmetler, hak ve yükümlülükler',
          paras: [
            '1. İşletme taşınmazı ilan eder, alıcı adaylarına gösterir, her gösterim için taşınmaz gösterme belgesi düzenler ve satış sürecinde tarafları bilgilendirir.',
            '2. Mal sahibi taşınmazla ilgili bilgilerin doğru olduğunu, tapu ve imar belgelerini gerektiğinde işletmeye vereceğini kabul eder.',
            '3. Hizmet bedeline, sözleşmeye konu hizmetin verilmesiyle hak kazanılır. Sözleşme süresi içinde işletmenin gösterdiği alıcıya doğrudan satış yapılması hâlinde de hizmet bedeli ödenir.',
            '4. Satış, sözleşmenin sona ermesi ya da yetkinin geri alınması hâlinde işletme ilanları üç gün içinde yayından kaldırır.',
            `5. Cayma bedeli ve cezai şart: ${blank(v.cayma)}`,
            '6. Taraflar, sözleşmede yazılı adreslerin tebligat adresi olduğunu kabul eder.',
          ],
        },
      ],
      signs: [
        { role: 'Mal sahibi', name: v.malik || '' },
        { role: 'Sorumlu emlak danışmanı', name: c.settings.consultant || c.office.agent || '' },
      ],
    }),
  },
  {
    kind: 'yetki-kira',
    title: 'Kiralama yetki sözleşmesi',
    desc: 'Ev sahibiyle kiralamaya aracılık için yazılı yetkilendirme sözleşmesi.',
    listing: true,
    clientLabel: '',
    fields: [
      { key: 'malik', label: 'Ev sahibi', init: (c) => c.listing?.owner || '' },
      { key: 'malikTel', label: 'Ev sahibi telefonu', init: (c) => c.listing?.ownerTel || '' },
      ...common,
      { key: 'kira', label: 'Aylık kira', init: (c) => priceText(c.listing) },
      { key: 'bedel', label: 'Hizmet bedeli', init: () => 'Bir aylık kira bedeli + KDV' },
      { key: 'baslangic', label: 'Başlangıç', init: () => longDate(today()) },
      { key: 'bitis', label: 'Bitiş', init: (c) => longDate(c.listing?.authUntil || plusMonths(today(), 3)) },
      { key: 'tek', label: 'Yetki türü', init: () => 'Tek yetkili' },
      { key: 'serh', label: 'İpotek, haciz, şerh', init: () => '' },
      { key: 'cayma', label: 'Cayma bedeli ve cezai şart', multiline: true, init: () => 'Ev sahibi süre dolmadan sözleşmeden cayarsa, kararlaştırılan hizmet bedeli kadar cayma bedeli öder.' },
    ],
    build: (c, v) => ({
      title: 'KİRALAMA YETKİLENDİRME SÖZLEŞMESİ',
      subtitle: 'Taşınmaz kiralamasına aracılık',
      fileTitle: `Kiralama yetki ${v.malik || c.listing?.title || ''}`,
      sections: [
        { heading: 'Emlak işletmesi', rows: officeRows(c) },
        { heading: 'Ev sahibi (müşteri)', rows: partyRows(v.malik, v.malikTel) },
        { heading: 'Taşınmaz', rows: [...propertyRows(c, v), ['İpotek, haciz, şerh', blank(v.serh)]] },
        { heading: 'Şartlar', rows: [['Aylık kira', blank(v.kira)], ['Hizmet bedeli', blank(v.bedel)], ['Süre', `${blank(v.baslangic)} – ${blank(v.bitis)}`], ['Yetki türü', blank(v.tek)]] },
        {
          heading: 'Hizmetler, hak ve yükümlülükler',
          paras: [
            '1. İşletme taşınmazı ilan eder, kiracı adaylarına gösterir, her gösterim için taşınmaz gösterme belgesi düzenler ve kira sözleşmesinin hazırlanmasına yardımcı olur.',
            '2. Ev sahibi taşınmazla ilgili bilgilerin doğru olduğunu kabul eder.',
            '3. Hizmet bedeline, sözleşmeye konu hizmetin verilmesiyle hak kazanılır. Sözleşme süresi içinde işletmenin gösterdiği kiracıyla doğrudan sözleşme yapılması hâlinde de hizmet bedeli ödenir.',
            '4. Kiralama, sözleşmenin sona ermesi ya da yetkinin geri alınması hâlinde işletme ilanları üç gün içinde yayından kaldırır.',
            `5. Cayma bedeli ve cezai şart: ${blank(v.cayma)}`,
            '6. Taraflar, sözleşmede yazılı adreslerin tebligat adresi olduğunu kabul eder.',
          ],
        },
      ],
      signs: [
        { role: 'Ev sahibi', name: v.malik || '' },
        { role: 'Sorumlu emlak danışmanı', name: c.settings.consultant || c.office.agent || '' },
      ],
    }),
  },
  {
    kind: 'kira',
    title: 'Konut kira sözleşmesi',
    desc: 'Ev sahibi ile kiracı arasında, Türk Borçlar Kanunu\'na göre konut kira sözleşmesi.',
    listing: true,
    clientLabel: 'Kiracı',
    fields: [
      { key: 'malik', label: 'Kiraya veren', init: (c) => c.listing?.owner || '' },
      { key: 'malikTel', label: 'Kiraya veren telefonu', init: (c) => c.listing?.ownerTel || '' },
      ...common,
      { key: 'kira', label: 'Aylık kira', init: (c) => priceText(c.listing) },
      { key: 'odeme', label: 'Ödeme günü ve şekli', init: () => 'Her ayın 5\'ine kadar, kiraya verenin banka hesabına' },
      { key: 'depozito', label: 'Güvence (depozito)', hint: 'En çok üç aylık kira', init: (c) => (c.listing?.price ? money(c.listing.price, c.listing.currency) : '') },
      { key: 'baslangic', label: 'Başlangıç', init: () => longDate(today()) },
      { key: 'sure', label: 'Süre', init: () => '1 yıl' },
      { key: 'artis', label: 'Kira artışı', init: () => 'Her kira yılında, bir önceki kira yılının TÜFE on iki aylık ortalaması oranında' },
      { key: 'demirbas', label: 'Demirbaşlar', multiline: true, init: () => '' },
      { key: 'ozel', label: 'Özel şartlar', multiline: true, init: () => '' },
    ],
    build: (c, v) => ({
      title: 'KONUT KİRA SÖZLEŞMESİ',
      subtitle: '6098 sayılı Türk Borçlar Kanunu',
      fileTitle: `Kira sozlesmesi ${c.client?.name || ''}`,
      sections: [
        { heading: 'Kiraya veren', rows: partyRows(v.malik, v.malikTel) },
        { heading: 'Kiracı', rows: partyRows(c.client?.name, c.client?.tel) },
        { heading: 'Kiralanan', rows: [...propertyRows(c, v), ['Kullanım amacı', 'Mesken']] },
        {
          heading: 'Kira şartları',
          rows: [['Aylık kira', blank(v.kira)], ['Ödeme', blank(v.odeme)], ['Güvence (depozito)', blank(v.depozito)], ['Başlangıç', blank(v.baslangic)], ['Süre', blank(v.sure)], ['Kira artışı', blank(v.artis)]],
        },
        {
          heading: 'Genel şartlar',
          paras: [
            '1. Kiracı kiralananı özenle kullanmak, komşulara saygı göstermek ve kira ile yan giderleri (elektrik, su, doğalgaz, aidat) zamanında ödemekle yükümlüdür.',
            '2. Güvence üç aylık kira bedelini aşamaz; para olarak verilirse kiraya verenin onayı olmadan çekilemeyecek biçimde vadeli bir tasarruf hesabına yatırılır (TBK m. 342).',
            '3. Yenilenen kira dönemlerinde kira artışı, bir önceki kira yılının tüketici fiyat endeksindeki on iki aylık ortalama değişimini geçemez (TBK m. 344).',
            '4. Kiracı, belirli süreli sözleşmenin bitiminden en az on beş gün önce bildirimde bulunmadıkça sözleşme aynı koşullarla bir yıl uzamış sayılır (TBK m. 347).',
            '5. Kiracı, kiraya verenin yazılı izni olmadan kiralananı başkasına kiralayamaz, devredemez ve kiralananda esaslı değişiklik yapamaz.',
            '6. Kiralanan, sözleşme sonunda teslim alındığı durumda, olağan kullanımdan doğan yıpranma dışında hasarsız teslim edilir.',
            '7. Kira ilişkisinden doğan uyuşmazlıklarda dava açılmadan önce arabulucuya başvurulur; görevli mahkeme sulh hukuk mahkemesidir.',
            ...(v.demirbas?.trim() ? [`Demirbaşlar: ${v.demirbas.trim()}`] : []),
            ...(v.ozel?.trim() ? [`Özel şartlar: ${v.ozel.trim()}`] : []),
          ],
        },
      ],
      signs: [
        { role: 'Kiraya veren', name: v.malik || '' },
        { role: 'Kiracı', name: c.client?.name || '' },
        { role: 'Aracı emlak işletmesi', name: c.office.name || '' },
      ],
    }),
  },
  {
    kind: 'kapora',
    title: 'Kapora ve ön protokol',
    desc: 'Alıcı ile satıcı arasında kapora (bağlanma parası) ve tapu devri ön protokolü.',
    listing: true,
    clientLabel: 'Alıcı',
    fields: [
      { key: 'malik', label: 'Satıcı', init: (c) => c.listing?.owner || '' },
      { key: 'malikTel', label: 'Satıcı telefonu', init: (c) => c.listing?.ownerTel || '' },
      ...common,
      { key: 'fiyat', label: 'Anlaşılan satış bedeli', init: (c) => priceText(c.listing) },
      { key: 'kapora', label: 'Kapora tutarı', init: () => '' },
      { key: 'devir', label: 'Tapu devri için son gün', init: () => longDate(plusMonths(today(), 1)) },
      { key: 'odemeSekli', label: 'Kalan bedelin ödenmesi', init: () => 'Tapu devri sırasında' },
      { key: 'ozel', label: 'Özel şartlar', multiline: true, init: () => '' },
    ],
    build: (c, v) => ({
      title: 'KAPORA VE ÖN PROTOKOL',
      subtitle: 'Taşınmaz satışı öncesi',
      fileTitle: `Kapora protokolu ${c.client?.name || ''}`,
      sections: [
        { heading: 'Satıcı', rows: partyRows(v.malik, v.malikTel) },
        { heading: 'Alıcı', rows: partyRows(c.client?.name, c.client?.tel) },
        { heading: 'Taşınmaz', rows: propertyRows(c, v) },
        { heading: 'Şartlar', rows: [['Satış bedeli', blank(v.fiyat)], ['Kapora', blank(v.kapora)], ['Tapu devri son günü', blank(v.devir)], ['Kalan bedel', blank(v.odemeSekli)]] },
        {
          heading: 'Hükümler',
          paras: [
            '1. Alıcı, yukarıdaki taşınmazı yazılı bedelle satın almak üzere satıcıya kaporayı ödemiştir. Kapora, satış gerçekleşirse satış bedelinden düşülür (TBK m. 177).',
            '2. Satış alıcının kusuruyla tapu devri son gününe kadar gerçekleşmezse kapora satıcıda kalır; satıcının kusuruyla gerçekleşmezse satıcı kaporayı iki katı olarak iade eder.',
            '3. Taraflar, taşınmaz satışının ancak tapu müdürlüğünde resmî senetle yapılabileceğini ve bu protokolün noterde düzenlenmiş bir satış vaadi sözleşmesi yerine geçmediğini bilir.',
            '4. Satış bedelinin ödenmesinde, Taşınmaz Ticareti Hakkında Yönetmelik\'te öngörülen ödeme sistemine ilişkin kurallara uyulur.',
            ...(v.ozel?.trim() ? [`Özel şartlar: ${v.ozel.trim()}`] : []),
          ],
        },
      ],
      signs: [
        { role: 'Satıcı', name: v.malik || '' },
        { role: 'Alıcı', name: c.client?.name || '' },
        { role: 'Aracı emlak işletmesi', name: c.office.name || '' },
      ],
    }),
  },
];

export const templateOf = (k: string | undefined) => [...TEMPLATES, ...GR_TEMPLATES].find((t) => t.kind === k);

/** Alanların kayıtlardan gelen ilk değerleri. */
export function initValues(t: DocTemplate, c: DocCtx): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of t.fields) out[f.key] = (f.init ? f.init(c) : '') || '';
  return out;
}

/** Belgenin tamamı; ofis bilgileri, logo ve uyarı eklenir. */
export function buildDoc(t: DocTemplate, c: DocCtx, v: Record<string, string>, logo = ''): DocData {
  const b = t.build(c, v);
  const lang = t.lang ?? 'tr';
  return {
    ...b, lang, officeName: c.office.name || '', agent: c.settings.consultant || c.office.agent || '', tel: c.office.tel || '', logo: safeLogo(logo),
    date: lang === 'tr' ? longDate(today()) : dotDate(today()), notice: lang === 'tr' ? NOTICE : DOC_WORDS[lang].notice,
  };
}

/** Logo yalnızca https ya da gömülü resim olabilir; başka adresler belgeye konmaz. */
const safeLogo = (u?: string) => (u && (/^https:\/\//i.test(u) || /^data:image\/(png|jpe?g|webp);base64,/i.test(u)) ? u : '');

const esc = (t: string) => t.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

/** Ekrandaki ön izleme; PDF ile aynı içerik. */
export function docHtml(d: DocData): string {
  const head = d.logo
    ? `<img src="${esc(d.logo)}" alt="" style="max-height:56px;max-width:220px">`
    : `<b style="font-size:20px">${esc(d.officeName)}</b>`;
  const contact = [d.agent, d.tel, d.logo ? d.officeName : ''].filter(Boolean).map(esc).join('<br>');
  const sec = d.sections
    .map((s) => {
      const rows = (s.rows ?? []).map(([k, v]) => `<tr><td class="k">${esc(k)}</td><td>${esc(v)}</td></tr>`).join('');
      const paras = (s.paras ?? []).map((p) => `<p>${esc(p)}</p>`).join('');
      return `${s.heading ? `<h3>${esc(s.heading)}</h3>` : ''}${rows ? `<table>${rows}</table>` : ''}${paras}`;
    })
    .join('');
  const w = DOC_WORDS[d.lang ?? 'tr'];
  const signs = d.signs.map((x) => `<div class="sg"><b>${esc(x.role)}</b><div>${esc(x.name || w.name)}</div><small>${esc(w.dateSign)}</small></div>`).join('');
  return `<!doctype html><html lang="${d.lang ?? 'tr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.title)}</title>
<style>body{margin:0;font:15px/1.45 -apple-system,Helvetica,Arial,sans-serif;color:#1b1a18;background:#fff}.p{max-width:760px;margin:0 auto;padding:20px}
.hd{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #1b1a18;padding-bottom:10px;margin-bottom:16px}.hd div{text-align:right;font-size:13px}
h1{font-size:21px;text-align:center;margin:6px 0 2px}.sub{text-align:center;color:#666;margin:0 0 14px}h3{font-size:16px;margin:16px 0 6px}
table{width:100%;border-collapse:collapse}td{padding:6px 4px;border-bottom:1px solid #e3e0da;vertical-align:top}td.k{color:#666;width:38%}p{margin:6px 0}
.sgs{display:flex;gap:10px;margin-top:18px}.sg{flex:1;border:1px solid #e3e0da;min-height:110px;padding:8px;display:flex;flex-direction:column;gap:4px}.sg small{margin-top:auto;color:#666}
.n{color:#777;font-size:12px;border-top:1px solid #e3e0da;margin-top:18px;padding-top:8px}</style></head>
<body><div class="p"><div class="hd">${head}<div>${contact}</div></div><h1>${esc(d.title)}</h1><p class="sub">${esc(d.subtitle)}</p>${sec}<div class="sgs">${signs}</div>
<p class="n">${esc(d.notice)}<br>${esc(d.officeName)} · ${esc(d.date)}</p></div></body></html>`;
}

/** Telefonda PDF yokken paylaşılacak düz metin. */
export function docText(d: DocData): string {
  const out: string[] = [d.title, d.subtitle, ''];
  for (const s of d.sections) {
    if (s.heading) out.push(s.heading.toUpperCase());
    for (const [k, val] of s.rows ?? []) out.push(`${k}: ${val}`);
    for (const p of s.paras ?? []) out.push(p);
    out.push('');
  }
  const w = DOC_WORDS[d.lang ?? 'tr'];
  out.push(...d.signs.map((x) => `${x.role}: ${x.name || BLANK}  ${w.sign} ${BLANK}`));
  out.push('', `${d.officeName} · ${d.date}`, d.notice);
  return out.join('\n');
}

/** İmza kutusu ve uyarı metinleri, belgenin diline göre. */
export const DOC_WORDS: Record<DocLang, { name: string; dateSign: string; sign: string; notice: string }> = {
  tr: { name: 'Adı soyadı:', dateSign: 'Tarih ve imza', sign: 'İmza:', notice: NOTICE },
  el: {
    name: 'Ονοματεπώνυμο:', dateSign: 'Ημερομηνία και υπογραφή', sign: 'Υπογραφή:',
    notice: 'Το έγγραφο συντάχθηκε από υπόδειγμα του Emlak CRM και δεν αποτελεί νομική συμβουλή. Ελέγξτε το πριν από την υπογραφή και, αν χρειάζεται, συμβουλευτείτε δικηγόρο.',
  },
  en: {
    name: 'Full name:', dateSign: 'Date and signature', sign: 'Signature:',
    notice: 'This document was prepared from an Emlak CRM template and is not legal advice. Check it before signing and consult a lawyer if needed.',
  },
};

/** GG.AA.YYYY */
const dotDate = (d: string) => (d ? d.split('-').reverse().join('.') : '');

// ---- Yunanistan: yer gösterme belgesi (Δελτίο υπόδειξης ακινήτου), Yunanca ve İngilizce ----
// Yunanistan'da emlakçı, alıcıya gösterdiği mülkü yazılı belgeyle kaydeder; komisyon, sözleşme bu aracılıkla
// yapılırsa doğar. Şablon örnektir; oranlar ve süre ofisin yazılı sözleşmesine göre düzeltilmelidir.

const grWords = {
  el: {
    title: 'ΔΕΛΤΙΟ ΥΠΟΔΕΙΞΗΣ ΑΚΙΝΗΤΟΥ',
    sale: 'Ακίνητο προς πώληση', rent: 'Ακίνητο προς μίσθωση',
    office: 'Μεσιτικό γραφείο', company: 'Επωνυμία', gemi: 'Αρ. ΓΕΜΗ / μητρώου μεσιτών', address: 'Διεύθυνση', phone: 'Τηλέφωνο', agent: 'Υπεύθυνος μεσίτης',
    buyer: 'Ενδιαφερόμενος αγοραστής', tenant: 'Ενδιαφερόμενος μισθωτής', fullName: 'Ονοματεπώνυμο', id: 'Αρ. ταυτότητας ή διαβατηρίου', afm: 'ΑΦΜ',
    shown: 'Ακίνητο που υποδείχθηκε', property: 'Ακίνητο', kaek: 'ΚΑΕΚ (κωδικός κτηματολογίου)', area: 'Εμβαδόν', price: 'Ζητούμενη τιμή', when: 'Ημερομηνία και ώρα υπόδειξης',
    gross: 'μικτά', net: 'καθαρά', perMonth: ' /μήνα',
    p1: (day: string, office: string, rent: boolean) => `Βεβαιώνω ότι στις ${day} το ανωτέρω ακίνητο μού υποδείχθηκε από το μεσιτικό γραφείο ${office} με σκοπό την ${rent ? 'μίσθωσή' : 'αγορά'} του. Για την υπόδειξη δεν κατέβαλα καμία αμοιβή.`,
    p2: (months: string, fee: string, office: string, rent: boolean) => `Σε περίπτωση που ${rent ? 'μισθώσω' : 'αγοράσω'} το ακίνητο, απευθείας από τον ιδιοκτήτη ή μέσω τρίτου, εντός ${months} μηνών από σήμερα, αναλαμβάνω να καταβάλω στο γραφείο ${office} αμοιβή ${fee}.`,
    feeSale: '2% επί του τιμήματος πλέον ΦΠΑ 24%', feeRent: 'ενός μηνιαίου μισθώματος πλέον ΦΠΑ 24%',
    signBuyer: 'Ο ενδιαφερόμενος', signAgent: 'Ο μεσίτης', file: 'Deltio ypodeixis',
  },
  en: {
    title: 'PROPERTY VIEWING RECORD',
    sale: 'Property for sale', rent: 'Property for rent',
    office: 'Estate agency', company: 'Company name', gemi: 'GEMI / agent register no.', address: 'Address', phone: 'Phone', agent: 'Responsible agent',
    buyer: 'Prospective buyer', tenant: 'Prospective tenant', fullName: 'Full name', id: 'ID card or passport no.', afm: 'Greek tax no. (AFM)',
    shown: 'Property shown', property: 'Property', kaek: 'KAEK (cadastral code)', area: 'Floor area', price: 'Asking price', when: 'Viewing date and time',
    gross: 'gross', net: 'net', perMonth: ' /month',
    p1: (day: string, office: string, rent: boolean) => `I confirm that on ${day} the property described above was shown to me by the estate agency ${office} for the purpose of ${rent ? 'renting' : 'buying'} it. I paid no fee for the viewing.`,
    p2: (months: string, fee: string, office: string, rent: boolean) => `If I ${rent ? 'rent' : 'buy'} this property within ${months} months from today, directly from the owner or through a third party, I agree to pay ${office} a fee of ${fee}.`,
    feeSale: '2% of the purchase price plus 24% VAT', feeRent: 'one month\'s rent plus 24% VAT',
    signBuyer: 'Prospective client', signAgent: 'Estate agent', file: 'Viewing record',
  },
} as const;

function greekShowing(lang: 'el' | 'en'): DocTemplate {
  const w = grWords[lang];
  return {
    kind: lang === 'el' ? 'gosterme-el' : 'gosterme-en',
    lang,
    title: lang === 'el' ? 'Yer gösterme belgesi (Yunanca)' : 'Yer gösterme belgesi (İngilizce)',
    desc: lang === 'el' ? 'Δελτίο υπόδειξης ακινήτου: mülkü gösterdikten sonra müşteriye Yunanca imzalatılır.' : 'Property viewing record: yabancı alıcıya İngilizce imzalatılır.',
    listing: true,
    clientLabel: 'Mülk gösterilen müşteri',
    fields: [
      { key: 'adres', label: 'Taşınmazın açık adresi', init: (c) => (c.listing ? [c.listing.hood, c.listing.district, c.listing.city].filter(Boolean).join(', ') : '') },
      { key: 'kaek', label: 'KAEK (Kadastro kodu)', init: (c) => c.listing?.ada || '' },
      { key: 'gun', label: 'Gösterim tarihi', hint: 'GG.AA.YYYY', init: (c) => dotDate(c.day || today()) },
      { key: 'saat', label: 'Saat', init: (c) => c.time || '' },
      { key: 'fiyat', label: 'İlan fiyatı', init: (c) => (c.listing && c.listing.price ? `${money(c.listing.price, c.listing.currency)}${isRent(c.listing) ? w.perMonth : ''}` : '') },
      { key: 'sure', label: 'Komisyon geçerlilik süresi (ay)', init: () => '12' },
      { key: 'bedel', label: 'Hizmet bedeli', init: (c) => (isRent(c.listing) ? w.feeRent : w.feeSale) },
      { key: 'not', label: 'Not', multiline: true, init: () => '' },
    ],
    build: (c, v) => {
      const rent = isRent(c.listing);
      const l = c.listing;
      const area = l ? [l.gross ? `${l.gross} m² ${w.gross}` : '', l.net ? `${l.net} m² ${w.net}` : ''].filter(Boolean).join(', ') : '';
      return {
        title: w.title,
        subtitle: rent ? w.rent : w.sale,
        fileTitle: `${w.file} ${c.client?.name || ''}`,
        sections: [
          { heading: w.office, rows: [[w.company, blank(c.office.name)], [w.gemi, blank(c.settings.yetkiNo)], [w.address, blank(c.settings.address)], [w.phone, blank(c.office.tel)], [w.agent, blank(c.settings.consultant || c.office.agent)]] },
          { heading: rent ? w.tenant : w.buyer, rows: [[w.fullName, blank(c.client?.name)], [w.id, BLANK], [w.afm, BLANK], [w.phone, blank(c.client?.tel)], [w.address, BLANK]] },
          { heading: w.shown, rows: [[w.property, blank(l ? [l.title, l.rooms].filter(Boolean).join(' · ') : '')], [w.address, blank(v.adres)], [w.kaek, blank(v.kaek)], [w.area, blank(area)], [w.price, blank(v.fiyat)], [w.when, blank([v.gun, v.saat].filter(Boolean).join(' '))]] },
          { paras: [w.p1(blank(v.gun), blank(c.office.name), rent), w.p2(blank(v.sure), blank(v.bedel), blank(c.office.name), rent), ...(v.not?.trim() ? [v.not.trim()] : [])] },
        ],
        signs: [{ role: w.signBuyer, name: c.client?.name || '' }, { role: w.signAgent, name: c.settings.consultant || c.office.agent || '' }],
      };
    },
  };
}

/** Yunanca seçiliyken Sözleşmeler sekmesindeki şablonlar. */
export const GR_TEMPLATES: DocTemplate[] = [greekShowing('el'), greekShowing('en')];
