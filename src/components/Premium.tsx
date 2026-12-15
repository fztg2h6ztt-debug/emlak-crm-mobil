import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '../theme';
import { Icon } from './Icon';
import { Card, st as ui } from './ui';
import { SHOW_PAID } from '../lib/storeRules';
import { tx } from '../lib/i18n';

/**
 * Kilitli özellik kartı: ne kazandıracağını söyler, dokununca Premium ekranı açılır.
 * Telefon uygulamasında fiyat ve yükseltme gösterilmez: nativeText verilmişse yalnızca bilgi kartı, yoksa hiçbir şey.
 */
export function PremiumLock({ title, text, compact, nativeText }: { title: string; text?: string; compact?: boolean; nativeText?: string }) {
  if (!SHOW_PAID)
    return nativeText ? (
      <Card style={compact ? { paddingVertical: 10 } : undefined}>
        <Text style={[ui.bold, { fontSize: 15 }]}>{title}</Text>
        <Text style={[ui.meta, { marginTop: 2 }]}>{nativeText}</Text>
      </Card>
    ) : null;
  return (
    <Card onPress={() => router.push('/premium')} style={[s.card, compact && { paddingVertical: 10 }]}>
      <View style={s.row}>
        <View style={s.badge}>
          <Icon name="star" size={14} color="#fff" strokeWidth={2.4} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[ui.bold, { fontSize: 15 }]}>{title}</Text>
          {text ? <Text style={[ui.meta, { marginTop: 2 }]}>{text}</Text> : null}
        </View>
        <Text style={s.cta}>{tx('Premium')}</Text>
      </View>
    </Card>
  );
}

/** Başlık yanında küçük "Premium" etiketi. */
export function PremiumTag({ onPress }: { onPress?: () => void }) {
  if (!SHOW_PAID) return null;
  return (
    <Pressable onPress={onPress ?? (() => router.push('/premium'))} accessibilityRole="button" accessibilityLabel={tx('Premium')} style={s.tag}>
      <Icon name="star" size={11} color="#fff" strokeWidth={2.6} />
      <Text style={s.tagText}>{tx('Premium')}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { borderColor: colors.brick, backgroundColor: colors.brickBg },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.brick, alignItems: 'center', justifyContent: 'center' },
  cta: { fontFamily: fonts.bold, fontSize: 13, color: colors.brick },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.brick, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  tagText: { fontFamily: fonts.bold, fontSize: 11, color: '#fff' },
});
