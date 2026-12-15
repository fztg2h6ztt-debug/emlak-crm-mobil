import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Modal, PanResponder, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { counterText, clampIndex } from '../lib/gallery';
import { ZOOM_MAX, ZOOM_MIN, clampY, panoSize, wrapOffset } from '../lib/tour';
import { fonts } from '../theme';
import { Icon } from './Icon';
import { tx } from '../lib/i18n';

/**
 * 360° fotoğrafı tam ekranda gezdirir: parmakla (bilgisayarda fareyle) sağa sola sürükleyince
 * oda etrafında döner, sonsuz kayar; yakınlaştırınca yukarı aşağı da bakılır.
 * Açılışta dokunulana kadar yavaşça kendi kendine döner. Ek paket gerektirmez.
 */
export function PanoramaViewer({ urls, index, onClose, title }: { urls: string[]; index: number | null; onClose: () => void; title?: string }) {
  const { width, height } = useWindowDimensions();
  const open = index != null && urls.length > 0;
  const [cur, setCur] = useState(0);
  const [aspect, setAspect] = useState(2);
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(0);
  const [y, setY] = useState(0);
  const [spin, setSpin] = useState(true);
  const [failed, setFailed] = useState(false);
  const viewH = Math.round(height * 0.72);
  const size = panoSize(width, viewH, aspect, zoom);
  const url = urls[clampIndex(cur, urls.length)];

  // Sürükleme sırasında güncel değerler (PanResponder bir kez kurulur).
  const live = useRef({ x: 0, y: 0, h: size.h, viewH });
  live.current = { x, y, h: size.h, viewH };
  const start = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!open) return;
    setCur(clampIndex(index ?? 0, urls.length));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, index]);

  // Yeni fotoğrafta oranı öğren, ortadan ve kendi kendine dönerek başla.
  useEffect(() => {
    if (!open || !url) return;
    setFailed(false);
    setZoom(1);
    setX(0);
    setY(0);
    setSpin(true);
    let alive = true;
    Image.getSize(
      url,
      (w, h) => alive && h > 0 && setAspect(w / h),
      () => alive && setAspect(2),
    );
    return () => {
      alive = false;
    };
  }, [open, url]);

  // Yavaş dönüş; ilk dokunuşta durur, "Döndür" ile yeniden başlar.
  useEffect(() => {
    if (!open || !spin) return;
    const t = setInterval(() => setX((v) => v + 0.6), 33);
    return () => clearInterval(t);
  }, [open, spin]);

  // Bilgisayarda klavye: Esc kapatır, oklar döndürür.
  useEffect(() => {
    if (!open || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') { setSpin(false); setX((v) => v + 60); }
      else if (e.key === 'ArrowLeft') { setSpin(false); setX((v) => v - 60); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          setSpin(false);
          start.current = { x: live.current.x, y: live.current.y };
        },
        onPanResponderMove: (_e, g) => {
          setX(start.current.x - g.dx);
          setY(clampY(start.current.y + g.dy, live.current.viewH, live.current.h));
        },
      }),
    [],
  );

  const zoomTo = (z: number) => {
    const nz = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
    const next = panoSize(width, viewH, aspect, nz);
    const k = next.w / size.w;
    // Ekranın ortasındaki nokta yerinde kalsın.
    setX((v) => (v + width / 2) * k - width / 2);
    setY((v) => clampY((v - viewH / 2) * k + viewH / 2, viewH, next.h));
    setZoom(nz);
  };

  if (!open) return null;
  const off = wrapOffset(x, size.w);
  const many = urls.length > 1;
  const go = (i: number) => setCur(clampIndex(i, urls.length));

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent supportedOrientations={['portrait', 'landscape']}>
      <View style={s.backdrop} accessibilityViewIsModal>
        <View style={s.top}>
          <View style={{ flex: 1 }}>
            <Text style={s.title} numberOfLines={1}>{title ? `${title} · 360°` : tx('360° gezinti')}</Text>
            {many ? <Text style={s.counter}>{counterText(cur, urls.length)}</Text> : null}
          </View>
          <Pressable onPress={onClose} style={({ pressed }) => [s.round, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={tx('Kapat')} hitSlop={10}>
            <Icon name="close" size={24} color="#fff" />
          </Pressable>
        </View>

        <View
          style={[s.view, { height: viewH }]}
          {...pan.panHandlers}
          accessible
          accessibilityLabel={tx('{0}360 derece fotoğraf. Sağa sola sürükleyerek etrafa bakın.', { 0: title ? title + ', ' : '' })}
        >
          {failed ? (
            <Text style={s.fail}>{tx('Fotoğraf açılamadı. İnternet bağlantınızı kontrol edin.')}</Text>
          ) : (
            [0, 1].map((k) => (
              <Image
                key={k}
                source={{ uri: url }}
                onError={() => setFailed(true)}
                style={{ position: 'absolute', left: -off + k * size.w, top: y, width: size.w, height: size.h }}
                resizeMode="stretch"
                accessibilityIgnoresInvertColors
                {...(Platform.OS === 'web' ? ({ draggable: false } as object) : {})}
              />
            ))
          )}
        </View>

        <Text style={s.hint}>{tx('Sağa sola sürükleyerek etrafa bakın')}{zoom > 1 ? tx(', yukarı aşağı da kaydırabilirsiniz') : ''}.</Text>
        <View style={s.bar}>
          {many ? (
            <Pressable onPress={() => go(cur - 1)} disabled={cur === 0} style={({ pressed }) => [s.round, cur === 0 && s.off, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={tx('Önceki 360° fotoğraf')}>
              <Icon name="back" size={22} color="#fff" />
            </Pressable>
          ) : null}
          <Pressable onPress={() => zoomTo(zoom - 0.5)} disabled={zoom <= ZOOM_MIN} style={({ pressed }) => [s.round, zoom <= ZOOM_MIN && s.off, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={tx('Uzaklaştır')}>
            <Text style={s.sign}>−</Text>
          </Pressable>
          <Pressable onPress={() => setSpin((v) => !v)} style={({ pressed }) => [s.pill, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={spin ? tx('Dönmeyi durdur') : tx('Kendi kendine döndür')}>
            <Text style={s.pillText}>{spin ? tx('Durdur') : tx('Döndür')}</Text>
          </Pressable>
          <Pressable onPress={() => zoomTo(zoom + 0.5)} disabled={zoom >= ZOOM_MAX} style={({ pressed }) => [s.round, zoom >= ZOOM_MAX && s.off, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={tx('Yakınlaştır')}>
            <Text style={s.sign}>+</Text>
          </Pressable>
          {many ? (
            <Pressable onPress={() => go(cur + 1)} disabled={cur >= urls.length - 1} style={({ pressed }) => [s.round, cur >= urls.length - 1 && s.off, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={tx('Sonraki 360° fotoğraf')}>
              <Icon name="chevron" size={22} color="#fff" />
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#000', justifyContent: 'center' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingTop: 48, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, zIndex: 2 },
  title: { color: '#fff', fontFamily: fonts.medium, fontSize: 16 },
  counter: { color: 'rgba(255,255,255,0.75)', fontFamily: fonts.regular, fontSize: 14, marginTop: 2 },
  view: { width: '100%', overflow: 'hidden', backgroundColor: '#111', justifyContent: 'center', alignItems: 'center' },
  fail: { color: '#fff', fontFamily: fonts.regular, fontSize: 15, padding: 24, textAlign: 'center' },
  hint: { color: 'rgba(255,255,255,0.8)', fontFamily: fonts.regular, fontSize: 14, textAlign: 'center', marginTop: 10, paddingHorizontal: 16 },
  bar: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: 14 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  pill: { height: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  pillText: { color: '#fff', fontFamily: fonts.medium, fontSize: 15 },
  sign: { color: '#fff', fontSize: 24, lineHeight: 26, fontFamily: fonts.medium },
  off: { opacity: 0.35 },
  pressed: { opacity: 0.6 },
});
