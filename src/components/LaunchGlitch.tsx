// ValenCRM açılışı: valencrm.com'daki "dijital bozulma" logo açılışının uygulama sürümü.
// Telefonun kendi açılış ekranı (app.json splash) sabit logodur; uygulama çizilince bu kısa animasyon
// üstte oynar, altta uygulama yüklenmeye devam eder (girişi yavaşlatmaz). Ekrana dokunmak ya da "Geç" kapatır.
// Hareketi azalt veya ekran okuyucu açıksa hiç oynamaz.
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { tx } from '../lib/i18n';
import { fonts } from '../theme';

/** Toplam süre (ms). Sitedeki sürüm yaklaşık 4 sn; telefonda girişi bekletmesin diye kısaltıldı. */
export const LAUNCH_MS = 2700;
const BG = '#02040A';
const WORD = 'ValenCRM';
const POOL = '01#%&$@<>/ABCDEFXYZ';
const LOGO_W = 132;
const LOGO_H = (LOGO_W * 30) / 34;
const BARS = 8;

type Pt = [ms: number, value: number];

/** Basamaklı (anında değişen) değerler: sitedeki steps(1) animasyonlarının karşılığı. */
function steps(t: Animated.Value, pts: Pt[]) {
  const input: number[] = [];
  const output: number[] = [];
  pts.forEach(([ms, v], i) => {
    const x = Math.min(1, ms / LAUNCH_MS);
    if (i > 0) {
      input.push(Math.max(input[input.length - 1] + 1e-6, x - 1e-4));
      output.push(pts[i - 1][1]);
    }
    input.push(Math.max(input.length ? input[input.length - 1] + 1e-6 : 0, x));
    output.push(v);
  });
  if (input[input.length - 1] < 1) {
    input.push(1);
    output.push(output[output.length - 1]);
  }
  if (input[0] > 0) {
    input.unshift(0);
    output.unshift(output[0]);
  }
  return t.interpolate({ inputRange: input, outputRange: output, extrapolate: 'clamp' });
}

/** Yumuşak geçiş: from→to arası, sitedeki cubic-bezier(.7,0,.2,1)'e yakın. */
function ease(t: Animated.Value, from: number, to: number, a: number, b: number) {
  const k = [0, 0.08, 0.3, 0.6, 0.85, 1];
  const e = [0, 0.02, 0.15, 0.62, 0.93, 1];
  return t.interpolate({
    inputRange: [0, ...k.map((p) => (from + (to - from) * p) / LAUNCH_MS), 1],
    outputRange: [a, ...e.map((p) => a + (b - a) * p), b],
    extrapolate: 'clamp',
  });
}

function Logo({ color, id }: { color?: string; id: string }) {
  return (
    <Svg width={LOGO_W} height={LOGO_H} viewBox="0 0 34 30">
      {color ? null : (
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#1D5BFF" />
            <Stop offset="1" stopColor="#8FF0FF" />
          </LinearGradient>
        </Defs>
      )}
      <Path d="M1 3h8l8 17 3.4-7.2 4.4 8.6L19.6 29h-5.2z" fill={color ?? `url(#${id})`} />
      <Path d="M21.4 10.6 25.6 1H33L25.6 18z" fill={color ?? '#3FE0FF'} />
    </Svg>
  );
}

/** Rastgele karakterlerden ValenCRM'e çözülen yazı. */
function useScramble(startMs: number, endMs: number, run: boolean) {
  const [text, setText] = useState('');
  useEffect(() => {
    if (!run) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const t0 = setTimeout(() => {
      const begin = Date.now();
      timer = setInterval(() => {
        const p = Math.min(1, (Date.now() - begin) / (endMs - startMs));
        const fixed = Math.floor(p * WORD.length);
        setText(WORD.split('').map((c, i) => (i < fixed ? c : POOL[Math.floor(Math.random() * POOL.length)])).join(''));
        if (p >= 1 && timer) clearInterval(timer);
      }, 40);
    }, startMs);
    return () => {
      clearTimeout(t0);
      if (timer) clearInterval(timer);
    };
  }, [run, startMs, endMs]);
  return text;
}

export function LaunchGlitch({ onDone }: { onDone: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  const [run, setRun] = useState(false);
  const done = useRef(false);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const word = useScramble(650, 1150, run);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    t.stopAnimation();
    onDone();
  };

  useEffect(() => {
    let live = true;
    Promise.all([
      AccessibilityInfo.isReduceMotionEnabled().catch(() => false),
      // react-native-web ekran okuyucuyu her zaman açık sayar; web'de yalnız hareketi azalt ayarına bakılır.
      Platform.OS === 'web' ? Promise.resolve(false) : AccessibilityInfo.isScreenReaderEnabled().catch(() => false),
    ]).then(([reduce, reader]) => {
      if (!live) return;
      if (reduce || reader) return finish();
      setRun(true);
      Animated.timing(t, { toValue: 1, duration: LAUNCH_MS, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' }).start(({ finished }) => {
        if (finished) finish();
      });
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Logo üç yatay şeritte ayrı ayrı kayarak belirir (sitedeki clip-path bozulmasının karşılığı).
  const slices = [
    { op: steps(t, [[0, 0], [100, 1], [200, 0], [400, 1], [500, 0], [600, 1]]), x: steps(t, [[0, -12], [400, 6], [600, 6], [750, -2], [850, 0]]) },
    { op: steps(t, [[0, 0], [300, 1], [500, 0], [600, 1]]), x: steps(t, [[0, 10], [600, -4], [750, 2], [850, 0]]) },
    { op: steps(t, [[0, 0], [400, 1], [500, 0], [600, 1]]), x: steps(t, [[0, -5], [600, 3], [750, -1], [850, 0]]) },
  ];
  const rgbOp = steps(t, [[0, 0], [100, 0.9], [1150, 0.6], [1450, 0]]);
  const c1x = steps(t, [[0, -9], [450, 7], [800, -4], [1150, 2], [1450, 0]]);
  const c1y = steps(t, [[0, 2], [450, -3], [800, 0], [1150, 1], [1450, 0]]);
  const c2x = steps(t, [[0, 9], [450, -7], [800, 4], [1150, -2], [1450, 0]]);
  const c2y = steps(t, [[0, -2], [450, 3], [800, 0], [1150, -1], [1450, 0]]);
  const wordOp = steps(t, [[0, 0], [650, 1]]);
  const tagOp = t.interpolate({ inputRange: [0, 1300 / LAUNCH_MS, 1500 / LAUNCH_MS, 1], outputRange: [0, 0, 1, 1] });
  // Çıkış: görüntü titreyip ince bir çizgiye çöker.
  const boxX = steps(t, [[0, 0], [1700, 8], [1775, -10], [1850, 4], [1925, 0]]);
  const boxOp = steps(t, [[0, 1], [1775, 0.4], [1850, 1], [2000, 0]]);
  const boxSy = steps(t, [[0, 1], [1850, 0.4], [1925, 0.05], [2000, 0]]);
  const boxSx = steps(t, [[0, 1], [1925, 1.4], [2000, 1]]);
  const linesOp = t.interpolate({ inputRange: [0, 1950 / LAUNCH_MS, 2100 / LAUNCH_MS, 1], outputRange: [1, 1, 0, 0] });
  // Sonra yatay şeritler sırayla iki yana kayarak uygulamayı açar.
  const barH = height / BARS + 1;

  return (
    <Pressable
      style={StyleSheet.absoluteFill}
      onPress={finish}
      accessibilityRole="button"
      accessibilityLabel={tx('Geç')}
      testID="launch-glitch"
    >
      <StatusBar style="light" />
      {Array.from({ length: BARS }, (_, i) => (
        <Animated.View
          key={i}
          style={[
            st.bar,
            { top: i * (height / BARS), height: barH, transform: [{ translateX: ease(t, 1950 + i * 40, 2400 + i * 40, 0, (i % 2 ? 1 : -1) * width * 1.05) }] },
          ]}
        />
      ))}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: linesOp }]}>
        {Array.from({ length: Math.ceil(height / 4) }, (_, i) => (
          <View key={i} style={[st.scan, { top: i * 4 }]} />
        ))}
      </Animated.View>

      <View pointerEvents="none" style={st.center}>
        <Animated.View style={[st.box, { opacity: boxOp, transform: [{ translateX: boxX }, { scaleX: boxSx }, { scaleY: boxSy }] }]}>
          <View style={{ width: LOGO_W, height: LOGO_H }}>
            <Animated.View style={[st.abs, { opacity: rgbOp, transform: [{ translateX: c1x }, { translateY: c1y }] }]}>
              <Logo color="#FF3DF0" id="lgc1" />
            </Animated.View>
            <Animated.View style={[st.abs, { opacity: rgbOp, transform: [{ translateX: c2x }, { translateY: c2y }] }]}>
              <Logo color="#2FFF9A" id="lgc2" />
            </Animated.View>
            {slices.map((sl, i) => (
              <Animated.View key={i} style={[st.slice, { top: (LOGO_H / 3) * i, height: LOGO_H / 3 + 0.5, opacity: sl.op, transform: [{ translateX: sl.x }] }]}>
                <View style={{ position: 'absolute', top: -(LOGO_H / 3) * i, left: 0 }}>
                  <Logo id={`lgb${i}`} />
                </View>
              </Animated.View>
            ))}
          </View>
          <Animated.Text style={[st.word, { opacity: wordOp }]} accessibilityElementsHidden>
            <Text>{(word || WORD).slice(0, 5)}</Text>
            <Text style={{ color: '#3FE0FF' }}>{(word || WORD).slice(5)}</Text>
          </Animated.Text>
          <Animated.Text style={[st.tag, { opacity: tagOp }]}>{tx('SİSTEM HAZIR')}</Animated.Text>
        </Animated.View>
      </View>

      <Animated.View style={[st.skip, { top: insets.top + 10, opacity: linesOp }]}>
        <Pressable onPress={finish} hitSlop={12} style={st.skipBtn} accessibilityRole="button" accessibilityLabel={tx('Geç')}>
          <Text style={st.skipText}>{tx('Geç')}</Text>
        </Pressable>
      </Animated.View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, backgroundColor: BG },
  scan: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(255,255,255,0.035)' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  box: { alignItems: 'center', gap: 18 },
  abs: { position: 'absolute', left: 0, top: 0 },
  slice: { position: 'absolute', left: 0, width: LOGO_W, overflow: 'hidden' },
  word: { fontFamily: fonts.bold, fontSize: 40, letterSpacing: -0.5, color: '#EEF3FF' },
  tag: { fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }), fontSize: 13, letterSpacing: 3, color: '#9FB6DC' },
  skip: { position: 'absolute', right: 16 },
  skipBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', backgroundColor: 'rgba(255,255,255,0.05)' },
  skipText: { color: 'rgba(238,243,255,0.85)', fontFamily: fonts.medium, fontSize: 14 },
});
