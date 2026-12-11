import { BRAND } from './brand';

// Taş zemin, siyah mürekkep, tuğla kırmızısı vurgu: web sürümüyle aynı renkler.
// Firmaya özel sürümde BRAND.colors bunların üzerine yazılır.
const base = {
  background: '#E7E4DF',
  surface: '#FFFFFF',
  ink: '#141210',
  muted: '#6B655D',
  line: '#D4CFC7',
  lineSoft: '#ECE8E2',
  brick: '#C8371E',
  brickBg: '#F8E3DD',
  ok: '#1F6B45',
  okBg: '#DCEFE4',
  warn: '#8A5A00',
  warnBg: '#F6EAD0',
  dark: '#141210',
  darkMuted: '#A49D93',
  sky: '#E4ECEF',
  grass: '#B9C9A5',
  window: '#FFE6A8',
  wall: '#F3EEE6',
};

export const colors: typeof base = { ...base, ...BRAND.colors };

export const fonts = {
  regular: 'SchibstedGrotesk_400Regular',
  medium: 'SchibstedGrotesk_500Medium',
  bold: 'SchibstedGrotesk_700Bold',
  heavy: 'SchibstedGrotesk_800ExtraBold',
} as const;

export const radius = { sm: 8, md: 12, lg: 16 } as const;

export const statusTone: Record<string, { bg: string; fg: string }> = {
  Aktif: { bg: colors.brickBg, fg: colors.brick },
  Sıcak: { bg: colors.brickBg, fg: colors.brick },
  Opsiyonlu: { bg: colors.warnBg, fg: colors.warn },
  Ilık: { bg: colors.warnBg, fg: colors.warn },
  Satıldı: { bg: colors.okBg, fg: colors.ok },
  Kiralandı: { bg: colors.okBg, fg: colors.ok },
  Pasif: { bg: colors.lineSoft, fg: colors.muted },
  Soğuk: { bg: colors.lineSoft, fg: colors.muted },
};

export const typeHue: Record<string, string> = {
  Daire: '#C8371E',
  Villa: '#1F6B45',
  Rezidans: '#2B4C8C',
  'Müstakil ev': '#8A5A00',
  Arsa: '#6B655D',
  İşyeri: '#5A3F8C',
  Dükkan: '#5A3F8C',
  ...BRAND.typeHue,
};
