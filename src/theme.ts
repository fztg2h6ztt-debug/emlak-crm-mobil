import { BRAND } from './brand';

// Açık tema: taş zemin, siyah mürekkep, tuğla kırmızısı vurgu. Firmaya özel sürümler (Mostar) bunun üzerine yazar.
const light = {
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
  /** Seçili düğme ve çip zemini; üstünde beyaz yazı durur. */
  solid: '#141210',
  /** Tam ekran tanıtım ve açılış zemini. */
  deep: '#141210',
};

// ValenCRM koyu teması: valencrm.com ile aynı gece mavisi zemin, buz beyazı yazı, mavi vurgu (#2f7bff → camgöbeği #3fe0ff).
// Vurgu mavisi beyaz yazıyla da koyu zeminde de okunur kalsın diye #2a6ff5 (her ikisinde yaklaşık 4,4:1).
const valen: typeof light = {
  background: '#060A14',
  surface: '#0D1424',
  ink: '#EEF3FF',
  muted: '#9AA8C4',
  line: '#1F2B45',
  lineSoft: '#141D33',
  brick: '#2A6FF5',
  brickBg: '#12224A',
  ok: '#18925D',
  okBg: '#0E2A20',
  warn: '#F2B84B',
  warnBg: '#2E230D',
  dark: '#1A2540',
  darkMuted: '#7F8DB0',
  sky: '#14213D',
  grass: '#1D3B34',
  window: '#FFD36B',
  wall: '#2A3656',
  solid: '#2A6FF5',
  deep: '#02040A',
};

/** Koyu tema yalnız standart ValenCRM sürümünde; firmaya özel sürümler açık temada kalır. */
export const isDark = !BRAND.id;
const base = isDark ? valen : light;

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
  // Koyu temada aynı renklerin açık tonları; koyu zeminde görünsün.
  Daire: isDark ? '#3FA9FF' : '#C8371E',
  Villa: isDark ? '#3FD492' : '#1F6B45',
  Rezidans: isDark ? '#8DA6FF' : '#2B4C8C',
  'Müstakil ev': isDark ? '#F2B84B' : '#8A5A00',
  Arsa: isDark ? '#9AA8C4' : '#6B655D',
  İşyeri: isDark ? '#B794FF' : '#5A3F8C',
  Dükkan: isDark ? '#B794FF' : '#5A3F8C',
  ...BRAND.typeHue,
};
