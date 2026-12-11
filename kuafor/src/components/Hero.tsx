import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts } from '../theme';

/** Logolu koyu üst bölüm. */
export function Hero({ title, subtitle, right, small }: { title: string; subtitle?: string; right?: ReactNode; small?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[st.hero, { paddingTop: insets.top + 12 }]}>
      <View style={st.row}>
        <Image source={require('../../assets/logo.png')} style={small ? st.logoSm : st.logo} accessibilityLabel="FG Hair Studio logosu" />
        <View style={{ flex: 1 }}>
          <Text style={st.title} accessibilityRole="header">{title}</Text>
          {subtitle ? <Text style={st.sub}>{subtitle}</Text> : null}
        </View>
      </View>
      {right ? <View style={st.right}>{right}</View> : null}
    </View>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: colors.dark, paddingHorizontal: 18, paddingBottom: 18, borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  logo: { width: 76, height: 76, borderRadius: 38 },
  logoSm: { width: 52, height: 52, borderRadius: 26 },
  title: { fontFamily: fonts.heavy, fontSize: 26, lineHeight: 30, color: '#fff', letterSpacing: -0.4 },
  sub: { fontFamily: fonts.regular, fontSize: 14, color: colors.darkMuted, marginTop: 3 },
  right: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
});

/** Koyu zeminde ince çerçeveli düğme. */
export function HeroLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [link.btn, pressed && { opacity: 0.7 }]}>
      <Text style={link.text}>{label}</Text>
    </Pressable>
  );
}
const link = StyleSheet.create({
  btn: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', borderRadius: 999, paddingHorizontal: 14, minHeight: 36, justifyContent: 'center' },
  text: { fontFamily: fonts.medium, fontSize: 14, color: '#fff' },
});
