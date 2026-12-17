// Geniş ekran düzeni (iPad, Android tablet, bilgisayar tarayıcısı). Uygulama tek sütunlu bir telefon düzenidir;
// geniş ekranda bu sütun ortalanır ve okunur bir genişlikte tutulur. iPhone ve telefonlarda hiçbir şey değişmez.

/** Bu genişlikten itibaren ekran tablet sayılır (en küçük iPad dikeyde 744 nokta; büyük telefonlar 440'ın altında). */
export const TABLET_MIN_WIDTH = 700;
/** Tablette içerik sütununun en çok genişliği. */
export const TABLET_COLUMN = 960;
/** Web'de uygulama telefon genişliğinde ortalanır (önceden olduğu gibi). */
export const WEB_COLUMN = 480;

export const isTablet = (width: number) => width >= TABLET_MIN_WIDTH;

/** Kök çerçevenin en çok genişliği; undefined: ekranın tamamı. */
export function frameMaxWidth(os: string, width: number): number | undefined {
  if (os === 'web') return WEB_COLUMN;
  return isTablet(width) ? TABLET_COLUMN : undefined;
}
