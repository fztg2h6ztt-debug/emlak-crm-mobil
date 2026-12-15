import { useEffect, useRef, useState } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollViewInstance } from 'react-native';

import { clampIndex, counterText, indexFromOffset } from '../lib/gallery';
import { fonts } from '../theme';
import { Icon } from './Icon';
import { tx } from '../lib/i18n';

/**
 * İlan fotoğrafını ekranın ortasında büyük gösterir.
 * Koyu arka plan; kapatma düğmesi, boşluğa dokunma, geri tuşu ya da Esc ile kapanır.
 * Birden çok fotoğrafta parmakla kaydırılır; bilgisayarda oklar ve ← → tuşları da çalışır.
 */
export function PhotoViewer({ photos, index, onClose, title }: { photos: string[]; index: number | null; onClose: () => void; title?: string }) {
  const { width, height } = useWindowDimensions();
  const open = index != null && photos.length > 0;
  const [cur, setCur] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const jumpTo = useRef<number | null>(null);

  const go = (i: number, animated = true) => {
    const n = clampIndex(i, photos.length);
    setCur(n);
    scroller.current?.scrollTo({ x: n * width, animated });
  };

  // Açılınca dokunulan fotoğrafa git.
  useEffect(() => {
    if (!open) return;
    const start = clampIndex(index ?? 0, photos.length);
    setCur(start);
    jumpTo.current = start;
    const t = setTimeout(() => scroller.current?.scrollTo({ x: start * width, animated: false }), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, index]);

  // Ekran döndüğünde ya da pencere boyutu değiştiğinde aynı fotoğrafta kal.
  useEffect(() => {
    if (open) scroller.current?.scrollTo({ x: cur * width, animated: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width]);

  // Bilgisayarda klavye: Esc kapatır, oklar geçer.
  useEffect(() => {
    if (!open || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(cur + 1);
      else if (e.key === 'ArrowLeft') go(cur - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, cur, width]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const n = indexFromOffset(e.nativeEvent.contentOffset.x, width, photos.length);
    if (n !== cur) setCur(n);
  };

  if (!open) return null;
  const many = photos.length > 1;
  const imgH = Math.round(height * 0.78);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent supportedOrientations={['portrait', 'landscape']}>
      <View style={s.backdrop} accessibilityViewIsModal>
        <ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={32}
          onContentSizeChange={() => {
            // İçerik yerleşince dokunulan fotoğrafa atla (web'de ilk scrollTo erken kalabilir).
            if (jumpTo.current == null) return;
            scroller.current?.scrollTo({ x: jumpTo.current * width, animated: false });
            jumpTo.current = null;
          }}
          style={StyleSheet.absoluteFill}
        >
          {photos.map((u, i) => (
            <Pressable key={u + i} onPress={onClose} style={[s.page, { width, height }]} accessibilityLabel={tx('Kapat')} accessible={false}>
              <Pressable onPress={() => {}} style={{ width, height: imgH }} accessible={false}>
                <Image
                  source={{ uri: u }}
                  style={{ width, height: imgH }}
                  resizeMode="contain"
                  accessibilityLabel={tx('{0}fotoğraf {1}/{2}', { 0: title ? title + ', ' : '', 1: i + 1, 2: photos.length })}
                  accessibilityIgnoresInvertColors
                />
              </Pressable>
            </Pressable>
          ))}
        </ScrollView>

        <View style={s.top} pointerEvents="box-none">
          <Text style={s.counter}>{counterText(cur, photos.length)}</Text>
          <Pressable onPress={onClose} style={({ pressed }) => [s.round, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={tx('Kapat')} hitSlop={10}>
            <Icon name="close" size={24} color="#fff" />
          </Pressable>
        </View>

        {many && cur > 0 ? (
          <Pressable onPress={() => go(cur - 1)} style={({ pressed }) => [s.round, s.side, { left: 12 }, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={tx('Önceki fotoğraf')} hitSlop={10}>
            <Icon name="back" size={24} color="#fff" />
          </Pressable>
        ) : null}
        {many && cur < photos.length - 1 ? (
          <Pressable onPress={() => go(cur + 1)} style={({ pressed }) => [s.round, s.side, { right: 12 }, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={tx('Sonraki fotoğraf')} hitSlop={10}>
            <Icon name="chevron" size={24} color="#fff" />
          </Pressable>
        ) : null}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)' },
  page: { alignItems: 'center', justifyContent: 'center' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingTop: 48, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  counter: { color: '#fff', fontFamily: fonts.medium, fontSize: 16, paddingLeft: 4 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  side: { position: 'absolute', top: '50%', marginTop: -22 },
  pressed: { opacity: 0.6 },
});
