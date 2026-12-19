// İlk açılış tanıtımı: kendiliğinden ilerleyen kısa, animasyonlu sahneler (video gibi, ~25 saniye).
// Sağa dokununca ileri, sola dokununca geri; "Geç" ile kapanır. Dil seçimi ilk sahnede.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { finishIntro, INTRO_SLIDE_MS, introSlides } from '../lib/intro';
import { tx } from '../lib/i18n';
import { useMarket } from '../lib/market';
import { SHOW_NETWORK } from '../lib/storeRules';
import { colors, fonts } from '../theme';
import { Icon } from './Icon';
import { LanguagePicker } from './LanguagePicker';

const native = Platform.OS !== 'web';

export function Intro() {
  const market = useMarket();
  const slides = useMemo(() => introSlides(market, { network: SHOW_NETWORK }), [market]);
  const [i, setI] = useState(0);
  const insets = useSafeAreaInsets();
  const progress = useRef(new Animated.Value(0)).current;
  const enter = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const last = i === slides.length - 1;

  // Arka plandaki halka sürekli nefes alır.
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
        Animated.timing(pulse, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  // Her sahnede: içerik süzülerek gelir, üstteki çubuk dolar, dolunca sonraki sahne (son sahnede durur).
  useEffect(() => {
    enter.setValue(0);
    progress.setValue(0);
    Animated.spring(enter, { toValue: 1, friction: 7, tension: 50, useNativeDriver: native }).start();
    const bar = Animated.timing(progress, { toValue: 1, duration: INTRO_SLIDE_MS, easing: Easing.linear, useNativeDriver: false });
    bar.start(({ finished }) => {
      if (finished && i < slides.length - 1) setI(i + 1);
    });
    return () => bar.stop();
  }, [i, slides.length, enter, progress]);

  const s = slides[Math.min(i, slides.length - 1)];
  const iconScale = enter.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });
  const rise = enter.interpolate({ inputRange: [0, 1], outputRange: [24, 0] });
  const ring = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
  const ringFade = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.12] });

  return (
    <View style={[st.wrap, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 16 }]} accessibilityViewIsModal>
      <View style={st.bars}>
        {slides.map((x, k) => (
          <View key={x.key} style={st.bar}>
            {k < i ? <View style={[st.fill, { width: '100%' }]} /> : null}
            {k === i ? <Animated.View style={[st.fill, { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /> : null}
          </View>
        ))}
      </View>
      <View style={st.top}>
        <LanguagePicker compact dark />
        <Pressable onPress={finishIntro} hitSlop={10} accessibilityRole="button">
          <Text style={st.skip}>{tx('Geç')}</Text>
        </Pressable>
      </View>

      <View style={st.stage}>
        {/* Dokunma alanları: sol üçte bir geri, gerisi ileri. */}
        <Pressable style={st.tapBack} onPress={() => setI(Math.max(0, i - 1))} accessibilityLabel={tx('Geri')} />
        <Pressable style={st.tapNext} onPress={() => (last ? finishIntro() : setI(i + 1))} accessibilityLabel={tx('İleri')} />
        <View style={st.center} pointerEvents="none">
          <View style={st.iconBox}>
            <Animated.View style={[st.ring, { opacity: ringFade, transform: [{ scale: ring }] }]} />
            <Animated.View style={[st.icon, { opacity: enter, transform: [{ scale: iconScale }] }]}>
              <Icon name={s.icon} size={56} color="#fff" strokeWidth={1.8} />
            </Animated.View>
          </View>
          <Animated.View style={{ opacity: enter, transform: [{ translateY: rise }] }}>
            <Text style={st.title}>{tx(s.title)}</Text>
            <Text style={st.text}>{tx(s.text)}</Text>
          </Animated.View>
        </View>
      </View>

      <Pressable onPress={() => (last ? finishIntro() : setI(i + 1))} style={({ pressed }) => [st.cta, last && st.ctaOn, pressed && { opacity: 0.8 }]} accessibilityRole="button">
        <Text style={[st.ctaText, last && { color: '#fff' }]}>{last ? tx('Başlayalım') : tx('İleri')}</Text>
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.deep, paddingHorizontal: 20, zIndex: 50 },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
  fill: { height: 3, backgroundColor: '#fff' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  skip: { color: 'rgba(255,255,255,0.8)', fontFamily: fonts.medium, fontSize: 15 },
  stage: { flex: 1, justifyContent: 'center' },
  tapBack: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '33%', zIndex: 2 },
  tapNext: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '67%', zIndex: 2 },
  center: { alignItems: 'center', paddingHorizontal: 8 },
  iconBox: { width: 180, height: 180, alignItems: 'center', justifyContent: 'center', marginBottom: 36 },
  ring: { position: 'absolute', width: 180, height: 180, borderRadius: 90, backgroundColor: colors.brick },
  icon: { width: 124, height: 124, borderRadius: 62, backgroundColor: colors.brick, alignItems: 'center', justifyContent: 'center' },
  title: { color: '#fff', fontFamily: fonts.heavy, fontSize: 28, textAlign: 'center', marginBottom: 12 },
  text: { color: 'rgba(255,255,255,0.82)', fontFamily: fonts.regular, fontSize: 17, lineHeight: 24, textAlign: 'center' },
  cta: { borderRadius: 12, paddingVertical: 15, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  ctaOn: { backgroundColor: colors.brick },
  ctaText: { color: 'rgba(255,255,255,0.9)', fontFamily: fonts.bold, fontSize: 16 },
});
