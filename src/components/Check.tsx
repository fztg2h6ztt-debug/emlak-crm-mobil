import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '../theme';

/** İşaret kutusu: kutu ve yazı birlikte dokunulur. */
export function Check({ on, onPress, label, a11y }: { on: boolean; onPress: () => void; label: ReactNode; a11y?: string }) {
  return (
    <Pressable onPress={onPress} style={s.check} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={a11y ?? (typeof label === 'string' ? label : undefined)} hitSlop={6}>
      <View style={[s.box, on && s.boxOn]}>{on ? <Text style={s.tick}>✓</Text> : null}</View>
      <Text style={s.checkText}>{label}</Text>
    </Pressable>
  );
}

export const checkLink = { fontFamily: fonts.bold, fontSize: 15, color: colors.brick, textDecorationLine: 'underline' } as const;

const s = StyleSheet.create({
  check: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, flexShrink: 1 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  boxOn: { backgroundColor: colors.brick, borderColor: colors.brick },
  tick: { color: '#fff', fontFamily: fonts.heavy, fontSize: 15, lineHeight: 18 },
  checkText: { fontFamily: fonts.medium, fontSize: 15, color: colors.ink, flexShrink: 1, lineHeight: 21 },
});
