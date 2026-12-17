// Ekranın üstünde ince bir şerit: internet yokken telefondaki kopyanın gösterildiğini ve bekleyen
// değişiklik sayısını, bağlantı gelince de çevrimdışı yapılanların nasıl kaydedildiğini söyler.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { offlineText } from '../lib/offline';
import { tx } from '../lib/i18n';
import { useStore } from '../state/Store';
import { colors, fonts } from '../theme';
import { Icon } from './Icon';

export function OfflineBar() {
  const { cloud, offline, pending, syncNotice, clearSyncNotice } = useStore();
  if (!cloud) return null;
  if (offline) {
    return (
      <View style={[s.bar, s.off]} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <View style={s.dot} />
        <Text style={[s.text, { color: colors.warn }]}>{offlineText(pending)}</Text>
      </View>
    );
  }
  if (syncNotice) {
    return (
      <View style={[s.bar, s.ok]} accessibilityLiveRegion="polite">
        <Text style={[s.text, { color: colors.ok }]}>{syncNotice}</Text>
        <Pressable onPress={clearSyncNotice} accessibilityRole="button" accessibilityLabel={tx('Kapat')} hitSlop={8}>
          <Icon name="close" size={18} color={colors.ok} />
        </Pressable>
      </View>
    );
  }
  return null;
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8 },
  off: { backgroundColor: colors.warnBg },
  ok: { backgroundColor: colors.okBg },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.warn },
  text: { flex: 1, fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
});
