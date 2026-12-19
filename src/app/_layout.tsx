// Yalnızca kullanılan ağırlıklar: paket kökünden içe aktarmak tüm ağırlıkları pakete ekler.
import { SchibstedGrotesk_400Regular } from '@expo-google-fonts/schibsted-grotesk/400Regular';
import { SchibstedGrotesk_500Medium } from '@expo-google-fonts/schibsted-grotesk/500Medium';
import { SchibstedGrotesk_700Bold } from '@expo-google-fonts/schibsted-grotesk/700Bold';
import { SchibstedGrotesk_800ExtraBold } from '@expo-google-fonts/schibsted-grotesk/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button, st as ui } from '../components/ui';
import { homeScreenTopGap } from '../lib/homeScreen';
import { frameMaxWidth } from '../lib/layout';
import { AuthScreen } from '../screens/AuthScreen';
import { OfficeSetup } from '../screens/OfficeSetup';
import { ResetPasswordScreen } from '../screens/ResetPassword';
import { useWelcomeMessage } from '../lib/welcome';
import { usePremiumSync } from '../lib/purchase';
import { recovery, useRecovery } from '../state/recovery';
import { StoreProvider, useStore } from '../state/Store';
import { colors, isDark } from '../theme';
import { loadLang, tx, useLang } from '../lib/i18n';
import { loadIntro, useIntroVisible } from '../lib/intro';
import { installGreekFont } from '../lib/greekFont';
import { Intro } from '../components/Intro';
import { LaunchGlitch } from '../components/LaunchGlitch';
import { BRAND } from '../brand';
import { OfflineBar } from '../components/OfflineBar';
import { ConsentGate } from '../components/ConsentGate';
import { useInfoEmail } from '../lib/infoEmail';
import { registerServiceWorker } from '../lib/sw';

// iPhone ana ekran uygulamasında iOS'un üstteki buzlu şeridinin altında kalmak için (bkz. lib/homeScreen).
// ValenCRM açılışı yalnız telefon uygulamasında (web'de valencrm.com kendi açılışını oynatır); önizleme derlemesinde web'de de.
const LAUNCH = !BRAND.id && (Platform.OS !== 'web' || process.env.EXPO_PUBLIC_LAUNCH_PREVIEW === '1');

const topGap = homeScreenTopGap(Platform.OS, typeof navigator !== 'undefined' ? (navigator as { standalone?: boolean }) : undefined);

export default function RootLayout() {
  const [loaded, error] = useFonts({ SchibstedGrotesk_400Regular, SchibstedGrotesk_500Medium, SchibstedGrotesk_700Bold, SchibstedGrotesk_800ExtraBold });
  // Kayıtlı dil okunmadan çizilmez; dil değişince ekranlar baştan çizilir (key).
  const lang = useLang();
  const [langReady, setLangReady] = useState(false);
  useEffect(() => { loadLang().finally(() => setLangReady(true)); loadIntro(); }, []);
  // Web: uygulama dosyaları tarayıcıda saklansın, internet yokken de açılsın.
  useEffect(() => { if (Platform.OS === 'web') registerServiceWorker(); }, []);
  useEffect(() => { if (loaded) installGreekFont(); }, [loaded]);
  // İlk açılışta (girişten önce de) kısa tanıtım; bir kez izlenince bu cihazda bir daha çıkmaz.
  const intro = useIntroVisible();
  // iPad ve tablette uygulama ortada okunur genişlikte bir sütun olur; döndürünce ve bölünmüş ekranda yeniden hesaplanır.
  const { width } = useWindowDimensions();
  const [launch, setLaunch] = useState(LAUNCH);
  if ((!loaded && !error) || !langReady) return null;

  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <View style={st.outer}>
          <View key={lang} style={[st.frame, { maxWidth: frameMaxWidth(Platform.OS, width) }, topGap > 0 && { paddingTop: topGap }]}>
            <WhenReady>
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="portfoy/[id]" />
                <Stack.Screen name="musteri/[id]" />
                <Stack.Screen name="eslesme" />
                <Stack.Screen name="asistan" />
                <Stack.Screen name="ayarlar" />
                <Stack.Screen name="premium" />
                <Stack.Screen name="firsatlar" />
                <Stack.Screen name="raporlar" />
                <Stack.Screen name="sunum/[id]" />
                <Stack.Screen name="rapor/[id]" />
                <Stack.Screen name="emsal/[id]" />
                <Stack.Screen name="hesapla" />
                <Stack.Screen name="araclar" />
                <Stack.Screen name="ilan-yukle" />
                <Stack.Screen name="sozlesmeler" />
                <Stack.Screen name="tapu" />
                <Stack.Screen name="belge" />
                <Stack.Screen name="sablon" />
                {/* Ofis ağı: Panel'in üst sekmesinden açılır. Alt çubuktaki gizli sekme iken router.push('/ag') hiçbir şey açmıyordu. */}
                <Stack.Screen name="ag" />
                <Stack.Screen name="yonetici" />
                <Stack.Screen name="gecmis" />
                {/* Çizimde soldan kaydırma geri gitmesin. */}
                <Stack.Screen name="cizim" options={{ gestureEnabled: false }} />
                <Stack.Screen name="harita" options={{ gestureEnabled: false }} />
                <Stack.Screen name="ilan-formu" options={{ presentation: 'modal' }} />
                <Stack.Screen name="musteri-formu" options={{ presentation: 'modal' }} />
                <Stack.Screen name="randevu" options={{ presentation: 'modal' }} />
              </Stack>
            </WhenReady>
            {intro ? <Intro /> : null}
          </View>
          {launch ? <LaunchGlitch onDone={() => setLaunch(false)} /> : null}
        </View>
      </StoreProvider>
    </SafeAreaProvider>
  );
}

/**
 * Kayıtlı veriler okunana kadar ekran çizilmez; örnek verilerin bir an görünüp kaybolmasını önler.
 * Ortak veritabanında önce giriş, sonra ofis seçimi istenir.
 */
function WhenReady({ children }: { children: ReactNode }) {
  const { status, syncError, reconnect, signOut, me } = useStore();
  const { pending } = useRecovery();
  useWelcomeMessage(status === 'ready' && !pending);
  useInfoEmail(status === 'ready' && !pending);
  usePremiumSync(status === 'ready' && me?.role === 'owner');
  // Bağlantı geçersiz çıktıysa (oturum açılamadı) giriş ekranına dönülür.
  useEffect(() => {
    if (pending && status === 'signedOut') recovery.done();
  }, [pending, status]);
  // Şifre yenileme bağlantısıyla gelindiyse önce yeni şifre istenir.
  if (pending && status !== 'signedOut') return <ResetPasswordScreen />;
  if (status === 'ready')
    return (
      <ConsentGate active onSignOut={signOut}>
        <View style={{ flex: 1 }}>
          <OfflineBar />
          <View style={{ flex: 1 }}>{children}</View>
        </View>
      </ConsentGate>
    );
  if (status === 'signedOut') return <AuthScreen />;
  if (status === 'noOffice')
    return (
      <ConsentGate active onSignOut={signOut}>
        <OfficeSetup />
      </ConsentGate>
    );
  if (status === 'error')
    return (
      <View style={st.center}>
        <Text style={[ui.h2, { textAlign: 'center' }]}>{tx('Ofis verilerine ulaşılamadı')}</Text>
        <Text style={[ui.meta, { textAlign: 'center', marginVertical: 12 }]}>{syncError}</Text>
        <Button label={tx('Tekrar dene')} kind="primary" onPress={reconnect} style={{ alignSelf: 'stretch' }} />
        <Button label={tx('Çıkış yap')} onPress={signOut} style={{ alignSelf: 'stretch', marginTop: 8 }} />
      </View>
    );
  return (
    <View style={st.center}>
      <ActivityIndicator color={colors.brick} size="large" />
    </View>
  );
}

const st = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: colors.background },
  // Web'de geniş ekranlarda uygulamayı telefon genişliğinde, iPad ve tablette okunur genişlikte ortala (lib/layout).
  outer: { flex: 1, backgroundColor: Platform.OS === 'web' ? (isDark ? '#02040A' : '#D4CFC7') : colors.background, alignItems: 'center' },
  frame: { flex: 1, width: '100%', backgroundColor: colors.background, overflow: 'hidden' },
});
