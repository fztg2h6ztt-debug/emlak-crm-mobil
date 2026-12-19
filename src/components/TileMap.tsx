// Paketsiz, anahtarsız harita: OpenStreetMap kareleri Web Mercator'a göre dizilir.
// Kaydırma parmakla ya da fareyle, yakınlaştırma +/- düğmeleriyle. Kareler yalnızca görünürken istenir, toplu indirme yapılmaz.
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Linking, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';

import { ATTRIBUTION, ATTRIBUTION_URL, defaultCenter, fitBounds, fromScreen, LatLng, MAX_ZOOM, MIN_ZOOM, panBy, toScreen, visibleTiles } from '../lib/geo';
import { colors } from '../theme';
import { tx } from '../lib/i18n';
import { ScrollLock } from './ui';

export interface MapPin {
  id: string;
  pos: LatLng;
  label?: string;
  /** Seçili iğne daha büyük ve koyu çizilir. */
  active?: boolean;
  tone?: 'brick' | 'ink' | 'muted';
  /** Tonun yerine özel renk (ör. ağ ilanları için mavi). */
  color?: string;
  /** Birden çok ilanı toplayan iğnede sayı yazılır. */
  count?: number;
}

export function TileMap({ pins, height = 360, onPinPress, onPick, fitKey, initialZoom }: {
  pins: MapPin[];
  height?: number;
  onPinPress?: (id: string) => void;
  /** Haritaya dokunulan nokta; konum seçerken kullanılır. */
  onPick?: (p: LatLng) => void;
  /** Değişince harita iğnelere yeniden sığdırılır. */
  fitKey?: string;
  initialZoom?: number;
}) {
  const [size, setSize] = useState({ w: 0, h: height });
  const [center, setCenter] = useState<LatLng>(pins[0]?.pos ?? defaultCenter());
  const [zoom, setZoom] = useState(initialZoom ?? 12);
  const fitted = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!size.w || fitted.current === (fitKey ?? '')) return;
    fitted.current = fitKey ?? '';
    if (pins.length > 1) {
      const f = fitBounds(pins.map((p) => p.pos), size.w, size.h);
      setCenter(f.center);
      setZoom(f.zoom);
    } else if (pins.length === 1) {
      setCenter(pins[0].pos);
      setZoom(initialZoom ?? 16);
    }
  }, [size.w, size.h, fitKey, pins, initialZoom]);

  // Sürükleme sırasında merkez anlık güncellenir; dokunma (hareketsiz) konum seçimi sayılır.
  const live = useRef({ center, zoom, size });
  live.current = { center, zoom, size };
  const start = useRef<LatLng>(center);
  const pick = useRef(onPick);
  pick.current = onPick;
  // Sayfa (ScrollView) sürüklemeyi elinden almasın diye parmak haritadayken sayfa kaydırması durdurulur.
  const lockScroll = useContext(ScrollLock);
  const lock = useRef(lockScroll);
  lock.current = lockScroll;
  // Sürükleme olayları saniyede 60-120 kez gelir; harita her ekran karesinde en çok bir kez yeniden çizilir.
  const frame = useRef<number | null>(null);
  const nextCenter = useRef<LatLng | null>(null);
  const flush = () => {
    frame.current = null;
    if (nextCenter.current) setCenter(nextCenter.current);
  };
  const raf = (f: () => void) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(f) : (setTimeout(f, 16) as unknown as number));
  const caf = (id: number) => (typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(id) : clearTimeout(id));
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) + Math.abs(g.dy) > 4,
        onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) + Math.abs(g.dy) > 4,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: () => {
          start.current = live.current.center;
          lock.current(true);
        },
        onPanResponderMove: (_e, g) => {
          nextCenter.current = panBy(start.current, live.current.zoom, g.dx, g.dy);
          if (frame.current == null) frame.current = raf(flush);
        },
        onPanResponderRelease: (e, g) => {
          lock.current(false);
          if (frame.current != null) caf(frame.current);
          frame.current = null;
          if (Math.abs(g.dx) + Math.abs(g.dy) > 4) {
            setCenter(panBy(start.current, live.current.zoom, g.dx, g.dy));
            return;
          }
          if (!pick.current) return;
          // Kareler dokunuşu almaz (pointerEvents none); dokunulan yer bu yüzden haritanın kendi köşesine göredir.
          const { center: c, zoom: z, size: sz } = live.current;
          pick.current(fromScreen(e.nativeEvent.locationX, e.nativeEvent.locationY, c, z, sz.w, sz.h));
        },
        onPanResponderTerminate: () => lock.current(false),
      }),
    [],
  );

  const tiles = size.w ? visibleTiles(center, zoom, size.w, size.h) : [];
  const zoomBy = (d: number) => setZoom((z) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z + d)));

  return (
    <View
      style={[s.box, { height }]}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      // Parmak haritaya değer değmez sayfa kaydırması durur; böylece harita sürüklenirken sayfa kaymaz.
      onTouchStart={() => lock.current(true)}
      onTouchEnd={() => lock.current(false)}
      onTouchCancel={() => lock.current(false)}
    >
      <View style={StyleSheet.absoluteFill} {...responder.panHandlers}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {tiles.map((t) => (
            <Image key={t.key} source={{ uri: t.url }} style={[s.tile, { left: t.left, top: t.top }]} accessibilityIgnoresInvertColors fadeDuration={0} />
          ))}
        </View>
      </View>
      {size.w > 0 &&
        pins.map((p) => {
          const at = toScreen(p.pos, center, zoom, size.w, size.h);
          if (at.x < -20 || at.y < -20 || at.x > size.w + 20 || at.y > size.h + 20) return null;
          const bg = p.color ?? (p.tone === 'muted' ? colors.muted : p.tone === 'ink' || p.active ? colors.ink : colors.brick);
          const many = (p.count ?? 1) > 1;
          const d = many ? (p.active ? 30 : 26) : p.active ? 22 : 16;
          return (
            <Pressable
              key={p.id}
              onPress={onPinPress ? () => onPinPress(p.id) : undefined}
              disabled={!onPinPress}
              accessibilityRole={onPinPress ? 'button' : undefined}
              accessibilityLabel={p.label}
              hitSlop={10}
              style={[s.pin, { left: at.x - d / 2, top: at.y - d / 2, width: d, height: d, borderRadius: d / 2, backgroundColor: bg }, many && s.pinMany, p.active && many && s.pinActive]}
            >
              {many ? <Text style={s.pinText}>{(p.count ?? 0) > 99 ? '99+' : p.count}</Text> : null}
            </Pressable>
          );
        })}
      <View style={s.zoom}>
        <Pressable onPress={() => zoomBy(1)} style={s.zBtn} accessibilityRole="button" accessibilityLabel={tx('Yakınlaştır')}><Text style={s.zText}>+</Text></Pressable>
        <View style={s.zLine} />
        <Pressable onPress={() => zoomBy(-1)} style={s.zBtn} accessibilityRole="button" accessibilityLabel={tx('Uzaklaştır')}><Text style={s.zText}>−</Text></Pressable>
      </View>
      <Pressable onPress={() => Linking.openURL(ATTRIBUTION_URL)} style={s.attr} accessibilityRole="link">
        <Text style={s.attrText}>{tx(ATTRIBUTION)}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  box: { overflow: 'hidden', borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: '#E8E4DC' },
  tile: { position: 'absolute', width: 256, height: 256 },
  pin: { position: 'absolute', borderWidth: 3, borderColor: '#fff', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 3 },
  pinMany: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  pinActive: { borderColor: colors.ink },
  pinText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  zoom: { position: 'absolute', right: 10, top: 10, backgroundColor: colors.surface, borderRadius: 8, borderWidth: 1, borderColor: colors.line },
  zBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  zText: { fontSize: 22, color: colors.ink, fontWeight: '600' },
  zLine: { height: 1, backgroundColor: colors.line },
  attr: { position: 'absolute', right: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.85)', paddingHorizontal: 6, paddingVertical: 2, borderTopLeftRadius: 6 },
  attrText: { fontSize: 11, color: colors.ink },
});
