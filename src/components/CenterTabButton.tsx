// Alt çubuğun ortasındaki yuvarlak, biraz büyük Panel düğmesi.
import type { BottomTabBarButtonProps } from 'expo-router/build/react-navigation/bottom-tabs/types';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '../theme';
import { Icon, type IconName } from './Icon';
import { tx } from '../lib/i18n';

export function CenterTabButton({ props, icon, label, badge }: { props: BottomTabBarButtonProps; icon: IconName; label: string; badge?: number }) {
  const selected = !!props.accessibilityState?.selected;
  return (
    <View style={s.slot} pointerEvents="box-none">
      <Pressable
        onPress={props.onPress}
        onLongPress={props.onLongPress ?? undefined}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        accessibilityLabel={badge ? tx('{0}, {1} yeni', { 0: label, 1: badge }) : label}
        style={({ pressed }) => [s.circle, selected ? s.on : s.off, pressed && { opacity: 0.85 }]}
      >
        <Icon name={icon} size={28} color="#fff" />
        {badge ? (
          <View style={s.badge}>
            <Text style={s.badgeText}>{badge > 99 ? '99+' : badge}</Text>
          </View>
        ) : null}
      </Pressable>
      <Text style={[s.label, { color: selected ? colors.brick : colors.muted }]}>{label}</Text>
    </View>
  );
}

const SIZE = 60;
const s = StyleSheet.create({
  slot: { flex: 1, alignItems: 'center', justifyContent: 'flex-start' },
  circle: {
    width: SIZE, height: SIZE, borderRadius: SIZE / 2, marginTop: -26,
    alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.surface,
    shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 6,
  },
  on: { backgroundColor: colors.brick },
  off: { backgroundColor: colors.dark },
  label: { fontFamily: fonts.medium, fontSize: 11, marginTop: 2 },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: colors.brick, borderWidth: 2, borderColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontFamily: fonts.bold, fontSize: 10 },
});
