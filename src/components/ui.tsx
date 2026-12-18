import { router } from 'expo-router';
import { createContext, type ComponentRef, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DAYS_SHORT, addDays, lower, parseDay } from '../lib/format';
import { colors, fonts, radius, statusTone } from '../theme';
import { Icon, type IconName } from './Icon';
import { tx } from '../lib/i18n';
import { revealDistance, revealWebElement, useWebKeyboardOverlap } from '../lib/keyboard';

/** Harita gibi parmakla sürüklenen parçalar, sürüklerken sayfanın kaymasını bununla durdurur (iPhone'da sayfa sürüklemeyi elinden alıyordu). */
export const ScrollLock = createContext<(locked: boolean) => void>(() => {});

/** Odaklanan yazı alanını klavyenin üstüne getirir; Field bunu kendiliğinden çağırır. */
export const KeyboardReveal = createContext<(node: unknown) => void>(() => {});

/** Başlıklı, kaydırılabilir ekran. back verilirse sol üstte geri düğmesi çıkar. */
export function Screen({ title, subtitle, back, right, children, footer, scroll = true }: {
  title: string; subtitle?: string; back?: boolean; right?: ReactNode; children: ReactNode; footer?: ReactNode; scroll?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const [locked, setLocked] = useState(false);
  const head = (
    <View style={[st.head, { paddingTop: insets.top + 10 }]}>
      {back && (
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={st.back} accessibilityRole="button" accessibilityLabel={tx('Geri')} hitSlop={8}>
          <Icon name="back" size={24} />
        </Pressable>
      )}
      <View style={{ flex: 1 }}>
        <Text style={back ? st.titleSm : st.title} numberOfLines={back ? 2 : undefined} accessibilityRole="header">{title}</Text>
        {subtitle ? <Text style={st.subtitle}>{subtitle}</Text> : null}
      </View>
      {right ? <View style={st.right}>{right}</View> : null}
    </View>
  );
  const ios = Platform.OS === 'ios';
  const web = Platform.OS === 'web';
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const webKeyboard = useWebKeyboardOverlap();

  // iPhone: klavye ilk açılışta kaydırılan ekran kendisi boşluk bırakıp alanı yukarı taşır (automaticallyAdjustKeyboardInsets).
  // Klavye zaten açıkken başka bir alana geçilince bu tetiklenmez; o alan klavyenin altındaysa burada kaydırılır.
  const reveal = useCallback((node: unknown) => {
    if (web) {
      setTimeout(() => revealWebElement(node), 60);
      return;
    }
    if (!ios || !scroll) return;
    const target = node as { measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null;
    setTimeout(() => {
      const kb = Keyboard.metrics();
      if (!kb || !Keyboard.isVisible() || !target?.measureInWindow) return;
      target.measureInWindow((_x, y, _w, h) => {
        const d = revealDistance(y + h, kb.screenY);
        if (d > 0) scrollRef.current?.scrollTo({ y: offset.current + d, animated: true });
      });
    }, 350);
  }, [ios, web, scroll]);

  // Web: klavye açılınca (ya da açıkken başka alana geçince) odaklanan alanı görünen yere getir.
  useEffect(() => {
    if (!web || !webKeyboard || typeof document === 'undefined') return;
    const t = setTimeout(() => revealWebElement(document.activeElement), 60);
    const onFocus = (e: FocusEvent) => setTimeout(() => revealWebElement(e.target), 60);
    document.addEventListener('focusin', onFocus);
    return () => {
      clearTimeout(t);
      document.removeEventListener('focusin', onFocus);
    };
  }, [web, webKeyboard]);

  // Android uygulamaları kenardan kenara açılır; klavye pencereyi küçültmez, alttaki alanlar klavyenin altında kalmasın diye.
  // iPhone'da kaydırılmayan ekranlar (ör. çizim) da klavye kadar küçülür ki alttaki yazı kutusu görünsün.
  const avoid = Platform.OS === 'android' || (ios && !scroll);
  const Root = avoid ? KeyboardAvoidingView : View;
  return (
    <Root style={[st.screen, web && webKeyboard ? { paddingBottom: webKeyboard } : null]} {...(avoid ? { behavior: 'padding' as const } : {})}>
      {head}
      {scroll ? (
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[st.body, { paddingBottom: footer ? 24 : 32 }]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={ios}
          keyboardDismissMode={ios ? 'interactive' : 'none'}
          onScroll={(e) => { offset.current = e.nativeEvent.contentOffset.y; }}
          scrollEventThrottle={32}
          scrollEnabled={!locked}
        >
          <KeyboardReveal.Provider value={reveal}>
            <ScrollLock.Provider value={setLocked}>{children}</ScrollLock.Provider>
          </KeyboardReveal.Provider>
        </ScrollView>
      ) : (
        <View style={[st.body, { flex: 1 }]}>
          <KeyboardReveal.Provider value={reveal}>{children}</KeyboardReveal.Provider>
        </View>
      )}
      {footer && !(web && webKeyboard) ? <View style={[st.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>{footer}</View> : null}
    </Root>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [st.card, style, pressed && st.pressed]}>
        {children}
      </Pressable>
    );
  return <View style={[st.card, style]}>{children}</View>;
}

export function Button({ label, onPress, kind = 'default', icon, small, style, disabled }: {
  label: string; onPress: () => void; kind?: 'default' | 'primary' | 'danger'; icon?: IconName; small?: boolean; style?: StyleProp<ViewStyle>; disabled?: boolean;
}) {
  const primary = kind === 'primary';
  const fg = primary ? '#fff' : kind === 'danger' ? colors.brick : colors.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [st.btn, small && st.btnSm, primary && st.btnP, pressed && st.pressed, disabled && { opacity: 0.5 }, style]}
    >
      {icon ? (
        <View style={{ flexShrink: 0 }}>
          <Icon name={icon} size={small ? 16 : 18} color={fg} />
        </View>
      ) : null}
      <Text style={[st.btnText, small && { fontSize: 14 }, { color: fg }, { flexShrink: 1 }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({ name, onPress, label, color = colors.muted }: { name: IconName; onPress: () => void; label: string; color?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} style={({ pressed }) => [st.iconBtn, pressed && st.pressed]}>
      <Icon name={name} size={20} color={color} />
    </Pressable>
  );
}

export function Pill({ label, style }: { label: string; style?: StyleProp<ViewStyle> }) {
  const t = statusTone[label] ?? { bg: colors.lineSoft, fg: colors.ink };
  return (
    <View style={[st.pill, { backgroundColor: t.bg }, style]}>
      <Text style={[st.pillText, { color: t.fg }]}>{tx(label)}</Text>
    </View>
  );
}

export function Section({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ marginTop: 22 }}>
      <View style={st.sectionHead}>
        <Text style={st.h2}>{title}</Text>
        {right}
      </View>
      {children}
    </View>
  );
}

export const Empty = ({ text }: { text: string }) => <Text style={st.empty}>{text}</Text>;

export function Field({ label, ...p }: { label: string } & TextInputProps) {
  const reveal = useContext(KeyboardReveal);
  return (
    <View style={st.field}>
      <Text style={st.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.darkMuted}
        {...p}
        onFocus={(e) => {
          p.onFocus?.(e);
          reveal(e.currentTarget);
        }}
        style={[st.input, p.multiline && { minHeight: 96, textAlignVertical: 'top' }, p.style]} />
    </View>
  );
}

/** Seçeneklerden birini seçmek için çip sırası. allowEmpty ile seçim kaldırılabilir. */
export function Chips<T extends string>({ label, options, value, onChange, allowEmpty, labels }: {
  label?: string; options: readonly T[]; value: T | ''; onChange: (v: T | '') => void; allowEmpty?: boolean; labels?: Record<string, string>;
}) {
  return (
    <View style={st.field}>
      {label ? <Text style={st.label}>{label}</Text> : null}
      <View style={st.chips}>
        {options.map((o) => {
          const on = o === value;
          return (
            <Pressable
              key={o}
              onPress={() => onChange(on && allowEmpty ? '' : o)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [st.chip, on && st.chipOn, pressed && st.pressed]}
            >
              <Text style={[st.chipText, on && { color: '#fff' }]}>{tx(labels?.[o] ?? o)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Birden çok seçilebilen çipler (ör. ısıtma tipleri, site özellikleri). */
export function MultiChips({ label, hint, options, value, onChange }: {
  label?: string; hint?: string; options: readonly string[]; value: readonly string[]; onChange: (v: string[]) => void;
}) {
  return (
    <View style={st.field}>
      {label ? <Text style={st.label}>{label}{value.length ? ` (${value.length})` : ''}</Text> : null}
      {hint ? <Text style={[st.meta, { marginTop: -4, marginBottom: 8 }]}>{hint}</Text> : null}
      <View style={st.chips}>
        {options.map((o) => {
          const on = value.includes(o);
          return (
            <Pressable
              key={o}
              onPress={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              style={({ pressed }) => [st.chip, on && st.chipOn, pressed && st.pressed]}
            >
              <Text style={[st.chipText, on && { color: '#fff' }]}>{on ? '✓ ' : ''}{tx(o)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Uzun seçenek listesi için açılır, aranabilir seçici (ör. 39 ilçe). */
export function SearchSelect({ label, options, value, onChange, allowEmpty, allowCustom, placeholder = 'Seçin' }: {
  label: string; options: readonly string[]; value: string; onChange: (v: string) => void; allowEmpty?: boolean; placeholder?: string;
  /** Listede olmayan bir değer yazılınca onu da seçilebilir kılar (ör. İstanbul dışı ilçe). */
  allowCustom?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const k = lower(q.trim());
  const shown = k ? options.filter((o) => lower(o).includes(k) || lower(tx(o)).includes(k)) : options;
  const pick = (v: string) => { onChange(v); setOpen(false); setQ(''); };
  const custom = allowCustom && q.trim() && !options.some((o) => lower(o) === k) ? q.trim() : '';
  return (
    <View style={st.field}>
      <Text style={st.label}>{label}</Text>
      <Pressable onPress={() => setOpen((o) => !o)} style={[st.select, open && { borderColor: colors.ink }]} accessibilityRole="button" accessibilityLabel={`${label}: ${value || placeholder}`}>
        <Text style={[st.selectText, !value && { color: colors.muted }]} numberOfLines={1}>{value ? tx(value) : placeholder}</Text>
        <Text style={st.selectHint}>{open ? tx('Kapat') : tx('Değiştir')}</Text>
      </Pressable>
      {open && (
        <View style={st.selectList}>
          <TextInput value={q} onChangeText={setQ} placeholder={allowCustom ? tx('Ara ya da yaz…') : tx('Ara…')} placeholderTextColor={colors.muted} style={st.selectSearch} autoCorrect={false} accessibilityLabel={tx('{0} ara', { 0: label })} />
          {allowEmpty && value ? (
            <Pressable onPress={() => pick('')} style={st.selectItem}>
              <Text style={[st.chipText, { color: colors.brick }]}>{tx('Seçimi kaldır')}</Text>
            </Pressable>
          ) : null}
          {custom ? (
            <Pressable onPress={() => pick(custom)} style={st.selectItem} accessibilityRole="button">
              <Text style={[st.chipText, { fontFamily: fonts.medium }]}>"{custom}{tx('" olarak yaz')}</Text>
            </Pressable>
          ) : null}
          <ScrollView style={{ maxHeight: 280 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {shown.map((o) => (
              <Pressable key={o} onPress={() => pick(o)} accessibilityRole="radio" accessibilityState={{ selected: o === value }} style={({ pressed }) => [st.selectItem, o === value && { backgroundColor: colors.lineSoft }, pressed && st.pressed]}>
                <Text style={[st.chipText, o === value && { fontFamily: fonts.medium }]}>{tx(o)}</Text>
              </Pressable>
            ))}
            {shown.length === 0 && !custom && <Text style={[st.chipText, { padding: 12, color: colors.muted }]}>{tx('Sonuç yok')}</Text>}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

/** Yatay kaydırılan gün seçici: dünden itibaren 45 gün; seçili gün listede yoksa başa eklenir. */
export function DayPicker({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const days = Array.from({ length: 46 }, (_, i) => addDays(i - 1));
  if (value && !days.includes(value)) days.unshift(value);
  return (
    <View style={st.field}>
      <Text style={st.label}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {days.map((d) => {
          const dt = parseDay(d);
          const on = d === value;
          return (
            <Pressable key={d} onPress={() => onChange(d)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[st.day, on && st.chipOn]}>
              <Text style={[st.dayW, on && { color: '#fff' }]}>{d === addDays(0) ? tx('Bugün') : tx(DAYS_SHORT[dt.getDay()])}</Text>
              <Text style={[st.dayN, on && { color: '#fff' }]}>{dt.getDate()}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function ScoreBar({ score }: { score: number }) {
  return (
    <View style={{ width: 84, alignItems: 'flex-end' }}>
      <Text style={st.score}>%{score}</Text>
      <View style={st.bar}>
        <View style={[st.barFill, { width: `${score}%` }]} />
      </View>
    </View>
  );
}

/** Silme gibi geri alınamayan işlemler için onay. Web'de Alert düğmeleri çalışmadığından confirm kullanılır. */
export function confirmDelete(message: string, onYes: () => void, yesLabel = 'Sil') {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(message)) onYes();
    return;
  }
  Alert.alert(tx('Emin misiniz?'), message, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: yesLabel, style: 'destructive', onPress: onYes },
  ]);
}

export const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 18, paddingBottom: 10 },
  back: { width: 40, height: 40, marginLeft: -8, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.heavy, fontSize: 30, lineHeight: 34, letterSpacing: -0.6, color: colors.ink },
  titleSm: { fontFamily: fonts.heavy, fontSize: 22, lineHeight: 27, letterSpacing: -0.4, color: colors.ink, marginTop: 6 },
  subtitle: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted, marginTop: 2 },
  right: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingTop: 2 },
  body: { paddingHorizontal: 18, paddingTop: 4 },
  footer: { flexDirection: 'row', gap: 8, paddingHorizontal: 18, paddingTop: 12, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 14 },
  pressed: { opacity: 0.7 },
  btn: { minHeight: 46, paddingHorizontal: 16, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  btnSm: { minHeight: 38, paddingHorizontal: 12 },
  btnP: { backgroundColor: colors.brick, borderColor: colors.brick },
  btnText: { fontFamily: fonts.bold, fontSize: 15 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  pillText: { fontFamily: fonts.bold, fontSize: 12 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  h2: { fontFamily: fonts.bold, fontSize: 19, letterSpacing: -0.2, color: colors.ink },
  empty: { fontFamily: fonts.regular, color: colors.muted, textAlign: 'center', paddingVertical: 18, fontSize: 15 },
  field: { marginBottom: 14 },
  label: { fontFamily: fonts.medium, fontSize: 14, color: colors.ink, marginBottom: 6 },
  input: { fontFamily: fonts.regular, fontSize: 16, color: colors.ink, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 11, minHeight: 46 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  select: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 8, backgroundColor: colors.surface },
  selectText: { flex: 1, fontFamily: fonts.regular, fontSize: 16, color: colors.ink },
  selectHint: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  selectList: { marginTop: 6, borderWidth: 1, borderColor: colors.line, borderRadius: 8, backgroundColor: colors.surface, overflow: 'hidden' },
  selectSearch: { minHeight: 44, paddingHorizontal: 12, fontFamily: fonts.regular, fontSize: 16, color: colors.ink, borderBottomWidth: 1, borderBottomColor: colors.line },
  selectItem: { paddingHorizontal: 12, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  chip: { paddingHorizontal: 12, minHeight: 38, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontFamily: fonts.medium, fontSize: 14, color: colors.ink },
  day: { width: 58, paddingVertical: 8, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center' },
  dayW: { fontFamily: fonts.medium, fontSize: 12, color: colors.muted },
  dayN: { fontFamily: fonts.heavy, fontSize: 20, color: colors.ink },
  score: { fontFamily: fonts.heavy, fontSize: 18, color: colors.ink, fontVariant: ['tabular-nums'] },
  bar: { height: 7, width: '100%', backgroundColor: colors.lineSoft, borderRadius: 4, overflow: 'hidden', marginTop: 4 },
  barFill: { height: '100%', backgroundColor: colors.brick },
  meta: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  body16: { fontFamily: fonts.regular, fontSize: 16, color: colors.ink, lineHeight: 23 },
  bold: { fontFamily: fonts.bold, color: colors.ink },
  sep: { height: 1, backgroundColor: colors.line },
});
