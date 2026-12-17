// Fotoğraf üzerine çizim: arsa ya da daire sınırı, ok, çizgi, serbest kalem ve yazı.
// /cizim?listingId=…  ilanın fotoğraflarından seçilir; isterseniz telefondan da fotoğraf alınır.
// Bitince fotoğraf paylaşılır ya da indirilir; ilandan açıldıysa ilana yeni fotoğraf olarak eklenebilir.
// Veritabanına yeni alan gerekmez: ilan fotoğrafları mevcut fotoğraf listesine eklenir.
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Image as SvgImage, Path, Text as SvgText } from 'react-native-svg';

import { canShareFile, downloadFile, isIOS } from '../components/presentationPdf';
import { Button, Chips, Empty, Screen, confirmDelete, st as ui } from '../components/ui';
import { PHOTO_MAX } from '../data/types';
import { listingPhotos } from '../lib/rows';
import {
  COLOR_NAMES, SKETCH_COLORS, TEXT_SIZES, WIDTHS, addPoint, arrowHead, drawShapes, exportSize, fillOf, fit, haloOf, hasInk, nearFirst, pathD, toUnit,
  type Pt, type Shape, type WidthName,
} from '../lib/sketch';
import { useStore } from '../state/Store';
import { colors, fonts, radius } from '../theme';
import { tx } from '../lib/i18n';
import { shareBase64Image } from '../lib/nativePdf';

const TOOLS = ['alan', 'kalem', 'ok', 'cizgi', 'yazi'] as const;
type Tool = (typeof TOOLS)[number];
const TOOL_LABELS: Record<Tool, string> = { alan: 'Sınır', kalem: 'Kalem', ok: 'Ok', cizgi: 'Çizgi', yazi: 'Yazı' };
const TOOL_HINT: Record<Tool, string> = {
  alan: 'Köşelere sırayla dokunun; ilk noktaya dokununca sınır kapanır.',
  kalem: 'Parmağınızla serbest çizin.',
  ok: 'Başlangıçtan uca doğru sürükleyin.',
  cizgi: 'Başlangıçtan bitişe sürükleyin.',
  yazi: 'Yazıyı yazın, sonra fotoğrafta yerine dokunun.',
};
const WIDTH_NAMES = ['ince', 'orta', 'kalin'] as const;
const WIDTH_LABELS: Record<WidthName, string> = { ince: 'İnce', orta: 'Orta', kalin: 'Kalın' };
const web = Platform.OS === 'web';

export default function Sketch() {
  const { listingId } = useLocalSearchParams<{ listingId?: string }>();
  const { state, dispatch, cloud, uploadPhoto } = useStore();
  const listing = listingId ? state.listings.find((l) => l.id === listingId) : undefined;
  const [uri, setUri] = useState('');
  const [nat, setNat] = useState({ w: 0, h: 0 });

  const pickFromPhone = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (!r.canceled && r.assets[0]) {
      const a = r.assets[0];
      setNat({ w: a.width || 0, h: a.height || 0 });
      setUri(a.uri);
    }
  };

  useEffect(() => {
    if (!uri) return;
    Image.getSize(uri, (w, h) => setNat({ w, h }), () => {});
  }, [uri]);

  if (!uri) {
    const photos = listing ? listingPhotos(listing) : [];
    return (
      <Screen title={tx('Fotoğraf üzerine çiz')} subtitle={tx('Arsa ya da daire sınırını, oku ve yazıyı fotoğrafın üstüne çizin.')} back>
        {listing ? <Text style={[ui.meta, { marginBottom: 8 }]}>{listing.title}</Text> : null}
        {photos.length ? (
          <View style={s.grid}>
            {photos.map((p) => (
              <Pressable key={p} onPress={() => setUri(p)} style={({ pressed }) => [s.thumb, pressed && ui.pressed]} accessibilityRole="button" accessibilityLabel={tx('Bu fotoğrafı seç')}>
                <Image source={{ uri: p }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              </Pressable>
            ))}
          </View>
        ) : listing ? (
          <Empty text={tx('Bu ilanda fotoğraf yok.')} />
        ) : null}
        <Button label={tx('Telefondan fotoğraf seç')} icon="camera" kind={photos.length ? 'default' : 'primary'} onPress={pickFromPhone} style={{ marginTop: 14 }} />
        <Text style={[ui.meta, { marginTop: 10 }]}>{tx('Uydu görüntüsünde arsa sınırı için önce haritanın ya da Parsel Sorgu\'nun ekran görüntüsünü alıp buradan seçebilirsiniz.')}</Text>
      </Screen>
    );
  }

  return (
    <Editor
      uri={uri}
      nat={nat}
      listingTitle={listing?.title}
      canAttach={!!listing && listingPhotos(listing).length < PHOTO_MAX}
      onBack={() => setUri('')}
      onAttach={async (dataUrl, mime) => {
        if (!listing) return;
        const url = cloud ? await uploadPhoto(listing.id, dataUrl, mime) : dataUrl;
        const photos = [...listingPhotos(listing), url].slice(0, PHOTO_MAX);
        dispatch({ type: 'saveListing', listing: { ...listing, photos, photo: photos[0] ?? '' } });
      }}
    />
  );
}

function Editor({ uri, nat, listingTitle, canAttach, onBack, onAttach }: {
  uri: string; nat: { w: number; h: number }; listingTitle?: string; canAttach: boolean; onBack: () => void;
  onAttach: (dataUrl: string, mime: string) => Promise<void>;
}) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [tool, setTool] = useState<Tool>('alan');
  const [color, setColor] = useState<string>(SKETCH_COLORS[0]);
  const [width, setWidth] = useState<WidthName>('orta');
  const [text, setText] = useState('');
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [draft, setDraft] = useState<Shape | null>(null);
  const [out, setOut] = useState<{ dataUrl: string; mime: string; file?: File } | null>(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [attached, setAttached] = useState(false);
  const host = useRef<any>(null);
  const svgRef = useRef<Svg>(null);

  const view = fit(nat.w, nat.h, box.w, box.h);
  const W = view.w;
  const H = view.h;
  const openArea = shapes.length && shapes[shapes.length - 1].kind === 'area' && !(shapes[shapes.length - 1] as { closed: boolean }).closed;

  const onLayout = (e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  const point = (e: GestureResponderEvent): Pt => {
    let x = e.nativeEvent.locationX;
    let y = e.nativeEvent.locationY;
    if (web) {
      // Web'de dokunulan öğe fotoğrafın kendisi olabilir; kutuya göre hesaplanır.
      const el = host.current as unknown as HTMLElement | null;
      const r = el?.getBoundingClientRect?.();
      const ev = e.nativeEvent as unknown as { clientX?: number; clientY?: number; pageX: number; pageY: number };
      if (r) {
        x = (ev.clientX ?? ev.pageX - window.scrollX) - r.left;
        y = (ev.clientY ?? ev.pageY - window.scrollY) - r.top;
      }
    }
    return toUnit(x, y, W, H);
  };

  const w = WIDTHS[width];
  const start = (e: GestureResponderEvent) => {
    setOut(null);
    setMsg('');
    const p = point(e);
    if (tool === 'kalem') setDraft({ kind: 'pen', color, w, pts: [p] });
    else if (tool === 'ok' || tool === 'cizgi') setDraft({ kind: 'line', color, w, a: p, b: p, arrow: tool === 'ok' });
    else if (tool === 'yazi') {
      if (!text.trim()) return setMsg(tx('Önce yazılacak metni yazın.'));
      setShapes((old) => [...old, { kind: 'text', color, size: TEXT_SIZES[width], at: p, text: text.trim() }]);
    } else if (tool === 'alan') {
      setShapes((old) => {
        const last = old[old.length - 1];
        if (last && last.kind === 'area' && !last.closed) {
          if (nearFirst(last.pts, p)) return [...old.slice(0, -1), { ...last, closed: true }];
          return [...old.slice(0, -1), { ...last, pts: [...last.pts, p] }];
        }
        return [...old, { kind: 'area', color, w, pts: [p], closed: false }];
      });
    }
  };
  const move = (e: GestureResponderEvent) => {
    if (!draft) return;
    const p = point(e);
    if (draft.kind === 'pen') setDraft({ ...draft, pts: addPoint(draft.pts, p) });
    else if (draft.kind === 'line') setDraft({ ...draft, b: p });
  };
  const end = () => {
    if (!draft) return;
    const keep = draft.kind !== 'line' || Math.hypot(draft.a.x - draft.b.x, draft.a.y - draft.b.y) > 0.01;
    if (keep) setShapes((old) => [...old, draft]);
    setDraft(null);
  };

  const undo = () => {
    setOut(null);
    setShapes((old) => {
      const last = old[old.length - 1];
      if (last && last.kind === 'area' && last.pts.length > 1 && !last.closed) return [...old.slice(0, -1), { ...last, pts: last.pts.slice(0, -1) }];
      if (last && last.kind === 'area' && last.closed) return [...old.slice(0, -1), { ...last, closed: false }];
      return old.slice(0, -1);
    });
  };
  const closeArea = () =>
    setShapes((old) => {
      const last = old[old.length - 1];
      return last && last.kind === 'area' && last.pts.length >= 3 ? [...old.slice(0, -1), { ...last, closed: true }] : old;
    });

  const render = async () => {
    setMsg('');
    setAttached(false);
    if (!hasInk(shapes)) return setMsg(tx('Önce fotoğrafın üzerine bir şey çizin.'));
    setBusy(tx('Hazırlanıyor…'));
    try {
      const size = exportSize(nat.w, nat.h);
      if (web) {
        const dataUrl = await renderWeb(uri, shapes, size.w, size.h);
        const blob = await (await fetch(dataUrl)).blob();
        const file = new File([blob], `cizim-${Date.now()}.jpg`, { type: 'image/jpeg' });
        setOut({ dataUrl, mime: 'image/jpeg', file });
      } else {
        const b64 = await new Promise<string>((ok, fail) => {
          const svg = svgRef.current as unknown as { toDataURL?: (cb: (b: string) => void, o?: { width: number; height: number }) => void } | null;
          if (!svg?.toDataURL) return fail(new Error('toDataURL yok'));
          svg.toDataURL(ok, { width: size.w, height: size.h });
        });
        setOut({ dataUrl: `data:image/png;base64,${b64}`, mime: 'image/png' });
      }
    } catch {
      setMsg(tx('Fotoğraf kaydedilemedi. Fotoğrafı telefondan seçip tekrar deneyin.'));
    }
    setBusy('');
  };

  const share = async () => {
    if (!out) return;
    setMsg('');
    if (web && out.file) {
      if (canShareFile(out.file)) {
        try {
          await navigator.share({ files: [out.file], title: listingTitle || 'Çizim' });
        } catch (e) {
          if ((e as Error)?.name !== 'AbortError') setMsg(tx('Paylaş menüsü açılamadı; "İndir" ile kaydedebilirsiniz.'));
        }
        return;
      }
      downloadFile(out.file);
      return setMsg(tx('İndirildi: {0}', { 0: out.file.name }));
    }
    try {
      await shareBase64Image(out.dataUrl.replace(/^data:[^,]+,/, ''), `cizim-${Date.now()}.png`, out.mime);
    } catch {
      Share.share({ url: out.dataUrl }).catch(() => setMsg(tx('Paylaş menüsü açılamadı.')));
    }
  };
  const attach = async () => {
    if (!out) return;
    setBusy(tx('İlana ekleniyor…'));
    try {
      await onAttach(out.dataUrl, out.mime);
      setAttached(true);
    } catch {
      setMsg(tx('İlana eklenemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.'));
    }
    setBusy('');
  };

  const drawn = draft ? [...shapes, draft] : shapes;

  return (
    <Screen title={tx('Fotoğraf üzerine çiz')} subtitle={listingTitle} back scroll={false}>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
        <Button small label={tx('Fotoğraf değiştir')} icon="camera" onPress={() => (hasInk(shapes) ? confirmDelete(tx('Çizim silinecek ve fotoğraf seçimine dönülecek.'), onBack, 'Devam') : onBack())} />
        <View style={{ flex: 1 }} />
        <Button small label={tx('Geri al')} icon="back" onPress={undo} disabled={!shapes.length} />
        <Button small label={tx('Temizle')} icon="trash" kind="danger" onPress={() => confirmDelete(tx('Bütün çizim silinecek.'), () => { setShapes([]); setOut(null); }, 'Temizle')} disabled={!shapes.length} />
      </View>

      <View style={s.stage} onLayout={onLayout}>
        {W > 0 && H > 0 ? (
          <View
            ref={host}
            style={[{ width: W, height: H }, web && ({ touchAction: 'none', cursor: 'crosshair', userSelect: 'none' } as object)]}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={start}
            onResponderMove={move}
            onResponderRelease={end}
            onResponderTerminate={end}
          >
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Svg ref={svgRef} width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
                <SvgImage href={{ uri }} x={0} y={0} width={W} height={H} preserveAspectRatio="none" />
                {drawn.map((sh, i) => (
                  <ShapeView key={i} sh={sh} W={W} H={H} />
                ))}
              </Svg>
            </View>
          </View>
        ) : null}
      </View>

      <ScrollView style={{ maxHeight: 250, flexGrow: 0 }} contentContainerStyle={{ paddingTop: 8 }} keyboardShouldPersistTaps="handled">
        <Chips options={TOOLS} value={tool} onChange={(v) => v && setTool(v)} labels={TOOL_LABELS} />
        <Text style={[ui.meta, { marginTop: -4, marginBottom: 6 }]}>{tx(TOOL_HINT[tool])}</Text>
        {tool === 'alan' && openArea ? <Button small label={tx('Sınırı kapat')} onPress={closeArea} style={{ alignSelf: 'flex-start', marginBottom: 8 }} /> : null}
        {tool === 'yazi' ? (
          <TextInput value={text} onChangeText={setText} placeholder={tx('Örn. Arsa 520 m², Denize 300 m')} placeholderTextColor={colors.darkMuted} style={[ui.input, { marginBottom: 8 }]} maxLength={60} />
        ) : null}
        <View style={s.palette}>
          {SKETCH_COLORS.map((c) => (
            <Pressable
              key={c}
              onPress={() => setColor(c)}
              accessibilityRole="radio"
              accessibilityLabel={COLOR_NAMES[c]}
              accessibilityState={{ selected: c === color }}
              style={[s.swatch, { backgroundColor: c }, c === color && s.swatchOn]}
            />
          ))}
          <View style={{ flex: 1 }} />
          <Chips options={WIDTH_NAMES} value={width} onChange={(v) => v && setWidth(v)} labels={WIDTH_LABELS} />
        </View>
      </ScrollView>

      {msg ? <Text style={[ui.meta, { color: colors.brick, marginTop: 4 }]}>{msg}</Text> : null}
      {busy ? <Text style={[ui.meta, { marginTop: 4 }]}>{busy}</Text> : null}
      {out ? (
        <View style={s.done}>
          {attached ? (
            <Text style={[ui.bold, { color: colors.ok, flex: 1 }]}>{tx('İlana fotoğraf olarak eklendi.')}</Text>
          ) : (
            <>
              <Button small label={web && !isIOS() && !(out.file && canShareFile(out.file)) ? tx('İndir') : tx('Paylaş / kaydet')} icon="share" kind="primary" onPress={share} style={{ flex: 1 }} />
              {canAttach ? <Button small label={tx('İlana ekle')} icon="plus" onPress={attach} style={{ flex: 1 }} disabled={!!busy} /> : null}
            </>
          )}
          {attached ? <Button small label={tx('İlana dön')} onPress={() => router.back()} /> : null}
        </View>
      ) : (
        <Button label={tx('Bitir')} icon="check" kind="primary" onPress={render} disabled={!!busy || !hasInk(shapes)} style={{ marginTop: 8 }} />
      )}
    </Screen>
  );
}

function ShapeView({ sh, W, H }: { sh: Shape; W: number; H: number }) {
  if (sh.kind === 'text') {
    const px = Math.round(sh.size * W);
    return (
      <G>
        <SvgText x={sh.at.x * W} y={sh.at.y * H + px * 0.35} fontSize={px} fontWeight="700" stroke={haloOf(sh.color)} strokeWidth={Math.max(2, px / 7)} fill={haloOf(sh.color)}>
          {sh.text}
        </SvgText>
        <SvgText x={sh.at.x * W} y={sh.at.y * H + px * 0.35} fontSize={px} fontWeight="700" fill={sh.color}>
          {sh.text}
        </SvgText>
      </G>
    );
  }
  const sw = Math.max(1.5, sh.w * W);
  const common = { stroke: sh.color, strokeWidth: sw, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (sh.kind === 'pen') return <Path d={pathD(sh.pts, W, H)} fill="none" {...common} />;
  if (sh.kind === 'line') {
    const [l, r] = arrowHead(sh.a, sh.b, W, H, Math.max(10, sw * 4));
    return (
      <G>
        <Path d={pathD([sh.a, sh.b], W, H)} fill="none" {...common} />
        {sh.arrow ? <Path d={`M${l.x} ${l.y} L${sh.b.x * W} ${sh.b.y * H} L${r.x} ${r.y}`} fill="none" {...common} /> : null}
      </G>
    );
  }
  return (
    <G>
      <Path d={pathD(sh.pts, W, H, sh.closed)} fill={sh.closed ? fillOf(sh.color) : 'none'} {...common} />
      {!sh.closed
        ? sh.pts.map((p, i) => <Circle key={i} cx={p.x * W} cy={p.y * H} r={i === 0 ? sw * 1.6 : sw} fill={i === 0 ? '#fff' : sh.color} stroke={sh.color} strokeWidth={2} />)
        : null}
    </G>
  );
}

/** Web: fotoğrafı ve çizimi tam boyutta tuvale çizip JPEG döndürür. */
async function renderWeb(uri: string, shapes: Shape[], W: number, H: number): Promise<string> {
  const img = await new Promise<HTMLImageElement>((ok, fail) => {
    const i = new window.Image();
    if (/^https?:/.test(uri)) i.crossOrigin = 'anonymous';
    i.onload = () => ok(i);
    i.onerror = fail;
    i.src = uri;
  });
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas yok');
  ctx.drawImage(img, 0, 0, W, H);
  drawShapes(ctx as unknown as Parameters<typeof drawShapes>[0], shapes, W, H);
  return canvas.toDataURL('image/jpeg', 0.88);
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumb: { width: '31%', aspectRatio: 1, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.lineSoft },
  stage: { flex: 1, minHeight: 180, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dark, borderRadius: radius.md, overflow: 'hidden' },
  palette: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: colors.line },
  swatchOn: { borderColor: colors.ink, borderWidth: 3, transform: [{ scale: 1.1 }] },
  done: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  label: { fontFamily: fonts.medium },
});
