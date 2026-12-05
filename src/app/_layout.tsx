// Yalnızca kullanılan ağırlıklar: paket kökünden içe aktarmak tüm ağırlıkları pakete ekler.
import { SchibstedGrotesk_400Regular } from '@expo-google-fonts/schibsted-grotesk/400Regular';
import { SchibstedGrotesk_500Medium } from '@expo-google-fonts/schibsted-grotesk/500Medium';
import { SchibstedGrotesk_700Bold } from '@expo-google-fonts/schibsted-grotesk/700Bold';
import { SchibstedGrotesk_800ExtraBold } from '@expo-google-fonts/schibsted-grotesk/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { StoreProvider, useStore } from '../state/Store';
import { colors } from '../theme';

export default function RootLayout() {
  const [loaded, error] = useFonts({ SchibstedGrotesk_400Regular, SchibstedGrotesk_500Medium, SchibstedGrotesk_700Bold, SchibstedGrotesk_800ExtraBold });
  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style="dark" />
        <View style={st.outer}>
          <View style={st.frame}>
            <WhenReady>
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="portfoy/[id]" />
                <Stack.Screen name="musteri/[id]" />
                <Stack.Screen name="eslesme" />
                <Stack.Screen name="ayarlar" />
                <Stack.Screen name="ilan-formu" options={{ presentation: 'modal' }} />
                <Stack.Screen name="musteri-formu" options={{ presentation: 'modal' }} />
                <Stack.Screen name="randevu" options={{ presentation: 'modal' }} />
              </Stack>
            </WhenReady>
          </View>
        </View>
      </StoreProvider>
    </SafeAreaProvider>
  );
}

/** Kayıtlı veriler okunana kadar ekran çizilmez; örnek verilerin bir an görünüp kaybolmasını önler. */
function WhenReady({ children }: { children: ReactNode }) {
  const { ready } = useStore();
  return ready ? <>{children}</> : null;
}

const st = StyleSheet.create({
  // Web'de geniş ekranlarda uygulamayı telefon genişliğinde ortala.
  outer: { flex: 1, backgroundColor: Platform.OS === 'web' ? '#D4CFC7' : colors.background, alignItems: 'center' },
  frame: { flex: 1, width: '100%', maxWidth: Platform.OS === 'web' ? 480 : undefined, backgroundColor: colors.background, overflow: 'hidden' },
});
