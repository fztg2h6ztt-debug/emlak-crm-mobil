import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LANG_NAMES, LANGS, setLang, tx, useLang } from '../lib/i18n';
import { colors, fonts } from '../theme';
import { st as ui } from './ui';

/** Türkçe / English / Ελληνικά seçimi. Dil adları her zaman kendi dilinde yazılır. */
export function LanguagePicker({ compact }: { compact?: boolean }) {
  const lang = useLang();
  return (
    <View style={compact ? s.compact : ui.field}>
      {compact ? null : <Text style={ui.label}>{tx('Dil')}</Text>}
      <View style={ui.chips}>
        {LANGS.map((l) => {
          const on = l === lang;
          return (
            <Pressable
              key={l}
              onPress={() => setLang(l)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={LANG_NAMES[l]}
              style={({ pressed }) => [ui.chip, on && ui.chipOn, pressed && { opacity: 0.7 }]}
            >
              <Text style={[ui.chipText, on && { color: '#fff', fontFamily: fonts.medium }]}>{LANG_NAMES[l]}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  compact: { alignItems: 'center', marginBottom: 12 },
});
void colors;
