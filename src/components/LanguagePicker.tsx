import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LANG_NAMES, LANGS, setLang, tx, useLang } from '../lib/i18n';
import { colors, fonts } from '../theme';
import { st as ui } from './ui';

/** Türkçe / English / Ελληνικά seçimi. Dil adları her zaman kendi dilinde yazılır. */
export function LanguagePicker({ compact, dark }: { compact?: boolean; dark?: boolean }) {
  const lang = useLang();
  return (
    <View style={compact ? s.compact : ui.field}>
      {compact ? null : <Text style={ui.label}>{tx('Dil')}</Text>}
      <View style={compact ? s.row : ui.chips}>
        {LANGS.map((l) => {
          const on = l === lang;
          return (
            <Pressable
              key={l}
              onPress={() => setLang(l)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={LANG_NAMES[l]}
              hitSlop={compact ? 6 : undefined}
              style={({ pressed }) => [ui.chip, compact && s.small, on && ui.chipOn, on && dark && { backgroundColor: colors.brick, borderColor: colors.brick }, pressed && { opacity: 0.7 }]}
            >
              <Text numberOfLines={1} style={[ui.chipText, compact && s.smallText, on && { color: '#fff', fontFamily: fonts.medium }]}>{LANG_NAMES[l]}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  // Giriş ekranının en altında: tek satır, yan yana, ortalı küçük düğmeler; yazılar kırılmaz.
  compact: { alignSelf: 'stretch', marginTop: 28 },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  small: { minHeight: 32, paddingHorizontal: 12, flexShrink: 0 },
  smallText: { fontSize: 13 },
});
void colors;
