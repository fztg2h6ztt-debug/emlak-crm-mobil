// Yunanistan'ın 13 bölgesi (Περιφέρεια) ve 74 bölge birimi (Περιφερειακή ενότητα), Kallikratis düzenine göre.
// Yunanca seçiliyken ilan formundaki "İl" listesi bu bölge birimleridir; ilçe (belediye) serbest yazılır.
export const GR_REGIONS: Record<string, readonly string[]> = {
  'Ανατολική Μακεδονία και Θράκη': ['Δράμα', 'Έβρος', 'Θάσος', 'Καβάλα', 'Ξάνθη', 'Ροδόπη'],
  'Κεντρική Μακεδονία': ['Ημαθία', 'Θεσσαλονίκη', 'Κιλκίς', 'Πέλλα', 'Πιερία', 'Σέρρες', 'Χαλκιδική'],
  'Δυτική Μακεδονία': ['Γρεβενά', 'Καστοριά', 'Κοζάνη', 'Φλώρινα'],
  'Ήπειρος': ['Άρτα', 'Θεσπρωτία', 'Ιωάννινα', 'Πρέβεζα'],
  'Θεσσαλία': ['Καρδίτσα', 'Λάρισα', 'Μαγνησία', 'Σποράδες', 'Τρίκαλα'],
  'Ιόνια Νησιά': ['Ζάκυνθος', 'Ιθάκη', 'Κεφαλληνία', 'Κέρκυρα', 'Λευκάδα'],
  'Δυτική Ελλάδα': ['Αιτωλοακαρνανία', 'Αχαΐα', 'Ηλεία'],
  'Στερεά Ελλάδα': ['Βοιωτία', 'Εύβοια', 'Ευρυτανία', 'Φθιώτιδα', 'Φωκίδα'],
  'Αττική': ['Ανατολική Αττική', 'Βόρειος Τομέας Αθηνών', 'Δυτική Αττική', 'Δυτικός Τομέας Αθηνών', 'Κεντρικός Τομέας Αθηνών', 'Νήσοι', 'Νότιος Τομέας Αθηνών', 'Πειραιάς'],
  'Πελοπόννησος': ['Αργολίδα', 'Αρκαδία', 'Κορινθία', 'Λακωνία', 'Μεσσηνία'],
  'Βόρειο Αιγαίο': ['Ικαρία', 'Λέσβος', 'Λήμνος', 'Σάμος', 'Χίος'],
  'Νότιο Αιγαίο': ['Άνδρος', 'Θήρα', 'Κάλυμνος', 'Κάρπαθος', 'Κέα-Κύθνος', 'Κως', 'Μήλος', 'Μύκονος', 'Νάξος', 'Πάρος', 'Ρόδος', 'Σύρος', 'Τήνος'],
  'Κρήτη': ['Ηράκλειο', 'Λασίθι', 'Ρέθυμνο', 'Χανιά'],
};

/** Tüm bölge birimleri, alfabetik. */
export const GR_UNITS: readonly string[] = Object.values(GR_REGIONS).flat().sort((a, b) => a.localeCompare(b, 'el'));

/** Bölge biriminin bağlı olduğu bölge. */
export const GR_REGION_OF: Record<string, string> = Object.fromEntries(
  Object.entries(GR_REGIONS).flatMap(([r, units]) => units.map((u) => [u, r])),
);

/** Tamamı ya da büyük kısmı ada olan bölge birimleri (Golden Visa'da ada nüfusu kuralı için). */
export const GR_ISLAND_UNITS: readonly string[] = [
  'Θάσος', 'Σποράδες', 'Ζάκυνθος', 'Ιθάκη', 'Κεφαλληνία', 'Κέρκυρα', 'Λευκάδα', 'Εύβοια', 'Νήσοι',
  'Ικαρία', 'Λέσβος', 'Λήμνος', 'Σάμος', 'Χίος',
  'Άνδρος', 'Θήρα', 'Κάλυμνος', 'Κάρπαθος', 'Κέα-Κύθνος', 'Κως', 'Μήλος', 'Μύκονος', 'Νάξος', 'Πάρος', 'Ρόδος', 'Σύρος', 'Τήνος',
  'Ηράκλειο', 'Λασίθι', 'Ρέθυμνο', 'Χανιά',
];

/**
 * Sık yazılan şehir ve ada adlarının bölge birimi karşılığı (Yunanca, Latin harfli ve İngilizce yazımlar).
 * Anahtarlar küçük harfli ve aksansızdır; bkz. grKey.
 */
export const GR_ALIASES: Record<string, string> = {
  'αθηνα': 'Κεντρικός Τομέας Αθηνών', athens: 'Κεντρικός Τομέας Αθηνών', athina: 'Κεντρικός Τομέας Αθηνών', atina: 'Κεντρικός Τομέας Αθηνών',
  'αττικη': 'Κεντρικός Τομέας Αθηνών', attica: 'Κεντρικός Τομέας Αθηνών', attiki: 'Κεντρικός Τομέας Αθηνών',
  'πειραιας': 'Πειραιάς', piraeus: 'Πειραιάς', pire: 'Πειραιάς',
  thessaloniki: 'Θεσσαλονίκη', selanik: 'Θεσσαλονίκη', salonica: 'Θεσσαλονίκη',
  mykonos: 'Μύκονος', mikonos: 'Μύκονος',
  santorini: 'Θήρα', 'σαντορινη': 'Θήρα', thira: 'Θήρα', 'θηρα': 'Θήρα',
  crete: 'Ηράκλειο', girit: 'Ηράκλειο', heraklion: 'Ηράκλειο', iraklio: 'Ηράκλειο', chania: 'Χανιά', hanya: 'Χανιά', rethymno: 'Ρέθυμνο',
  rhodes: 'Ρόδος', rodos: 'Ρόδος', corfu: 'Κέρκυρα', kerkyra: 'Κέρκυρα', kos: 'Κως', istankoy: 'Κως',
  lesbos: 'Λέσβος', midilli: 'Λέσβος', chios: 'Χίος', sakiz: 'Χίος', samos: 'Σάμος', sisam: 'Σάμος',
  kavala: 'Καβάλα', xanthi: 'Ξάνθη', iskece: 'Ξάνθη', komotini: 'Ροδόπη', gumulcine: 'Ροδόπη', alexandroupoli: 'Έβρος', dedeagac: 'Έβρος',
  halkidiki: 'Χαλκιδική', chalkidiki: 'Χαλκιδική', kassandra: 'Χαλκιδική',
  patras: 'Αχαΐα', patra: 'Αχαΐα', 'πατρα': 'Αχαΐα', 'βολοσ': 'Μαγνησία', 'λαρισα': 'Λάρισα', 'ηρακλειο': 'Ηράκλειο', 'κρητη': 'Ηράκλειο', larissa: 'Λάρισα', volos: 'Μαγνησία', ioannina: 'Ιωάννινα', yanya: 'Ιωάννινα',
  naxos: 'Νάξος', paros: 'Πάρος', syros: 'Σύρος', tinos: 'Τήνος', milos: 'Μήλος', zakynthos: 'Ζάκυνθος', lefkada: 'Λευκάδα', kefalonia: 'Κεφαλληνία',
  thasos: 'Θάσος', taşoz: 'Θάσος', tasoz: 'Θάσος', evia: 'Εύβοια', euboea: 'Εύβοια', egriboz: 'Εύβοια', aegina: 'Νήσοι', egina: 'Νήσοι',
  glyfada: 'Νότιος Τομέας Αθηνών', voula: 'Ανατολική Αττική', vouliagmeni: 'Ανατολική Αττική', kifisia: 'Βόρειος Τομέας Αθηνών', marousi: 'Βόρειος Τομέας Αθηνών',
};

/** Karşılaştırma anahtarı: küçük harf, Yunanca vurgular ve Latin aksanları atılır. */
export function grKey(s: string): string {
  return (s || '')
    .trim()
    .toLocaleLowerCase('el')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ς/g, 'σ')
    .replace(/ı/g, 'i')
    .replace(/\s+/g, ' ');
}

const UNIT_BY_KEY: Record<string, string> = Object.fromEntries(GR_UNITS.map((u) => [grKey(u), u]));
const ALIAS_BY_KEY: Record<string, string> = Object.fromEntries(Object.entries(GR_ALIASES).map(([k, v]) => [grKey(k), v]));

/** Yazılan şehir ya da bölge birimini listedeki bölge birimine çevirir; bulunamazsa boş. */
export function grUnit(city: string): string {
  const k = grKey(city);
  if (!k) return '';
  if (UNIT_BY_KEY[k]) return UNIT_BY_KEY[k];
  if (ALIAS_BY_KEY[k]) return ALIAS_BY_KEY[k];
  // Bölge adı yazılmışsa (ör. "Κρήτη") ilk birim değil, bölgenin kendisi bilinir: Attica'nın tamamı aynı eşikte.
  const region = Object.keys(GR_REGIONS).find((r) => grKey(r) === k);
  return region ? GR_REGIONS[region][0] : '';
}
