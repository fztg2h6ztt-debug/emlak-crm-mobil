// Yalnızca kullanılan ağırlıklar: paket kökünden içe aktarmak tüm ağırlıkları pakete ekler.
import { SchibstedGrotesk_400Regular } from '@expo-google-fonts/schibsted-grotesk/400Regular';
import { SchibstedGrotesk_500Medium } from '@expo-google-fonts/schibsted-grotesk/500Medium';
import { SchibstedGrotesk_700Bold } from '@expo-google-fonts/schibsted-grotesk/700Bold';
import { SchibstedGrotesk_800ExtraBold } from '@expo-google-fonts/schibsted-grotesk/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { StoreProvider, useStore } from '../state/Store';
import { colors } from '../theme';

export default function RootLayout() {
  const [loaded, error] = useFonts({ SchibstedGrotesk_400Regular, SchibstedGrotesk_500Medium, SchibstedGrotesk_700Bold, SchibstedGrotesk_800ExtraBold });
  if (!loaded && !error) return null;
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style="light" />
        <View style={st.outer}>
          <View style={st.frame}>
            <WhenReady>
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
            </WhenReady>
          </View>
        </View>
      </StoreProvider>
    </SafeAreaProvider>
  );
}

/** Kayıtlı veriler okunana kadar bekler; örnek verilerin bir an görünüp kaybolmasını önler. */
function WhenReady({ children }: { children: ReactNode }) {
  const { ready } = useStore();
  if (ready) return <>{children}</>;
  return (
    <View style={st.center}>
      <ActivityIndicator color="#fff" size="large" />
    </View>
  );
}

const st = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dark },
  outer: { flex: 1, backgroundColor: Platform.OS === 'web' ? '#1A1E2C' : colors.background, alignItems: 'center' },
  frame: { flex: 1, width: '100%', maxWidth: Platform.OS === 'web' ? 480 : undefined, backgroundColor: colors.background, overflow: 'hidden' },
});
