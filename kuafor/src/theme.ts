// FG Hair Studio renkleri logodan: gece laciverti zemin, beyaz yazı.
// Anahtarlar Emlak CRM'deki theme.ts ile aynı, böylece ortak bileşenler değişmeden çalışır.
export const colors = {
  background: '#EFF0F4',
  surface: '#FFFFFF',
  ink: '#0B0E1A',
  muted: '#5C6173',
  line: '#D8DAE2',
  lineSoft: '#ECEDF2',
  brick: '#151B30', // ana düğme ve vurgu: koyu lacivert
  brickBg: '#E4E7F1',
  red: '#B3261E',
  redBg: '#F8E1DF',
  ok: '#1F6B45',
  okBg: '#DCEFE4',
  warn: '#8A5A00',
  warnBg: '#F6EAD0',
  dark: '#070912',
  darkMuted: '#9AA0B4',
};

export const fonts = {
  regular: 'SchibstedGrotesk_400Regular',
  medium: 'SchibstedGrotesk_500Medium',
  bold: 'SchibstedGrotesk_700Bold',
  heavy: 'SchibstedGrotesk_800ExtraBold',
} as const;

export const radius = { sm: 8, md: 12, lg: 16 } as const;

export const statusTone: Record<string, { bg: string; fg: string }> = {
  'Onay bekliyor': { bg: colors.warnBg, fg: colors.warn },
  Onaylandı: { bg: colors.brickBg, fg: colors.brick },
  Hatırlatıldı: { bg: colors.brickBg, fg: colors.brick },
  Geliyor: { bg: colors.okBg, fg: colors.ok },
  'Müşteri iptal etti': { bg: colors.redBg, fg: colors.red },
  Reddedildi: { bg: colors.lineSoft, fg: colors.muted },
  Geldi: { bg: colors.okBg, fg: colors.ok },
  Gelmedi: { bg: colors.redBg, fg: colors.red },
};
