// İlan formunda konum seçimi: haritaya dokunarak, adresten bularak ya da koordinat ya da harita bağlantısı yapıştırarak.
// Adres araması yalnızca düğmeye basınca yapılır (OpenStreetMap Nominatim, otomatik tamamlama yok).
import { useState } from 'react';
import { Text, View } from 'react-native';

import { geocodeFirst, LatLng, parseLatLng } from '../lib/geo';
import { colors } from '../theme';
import { TileMap } from './TileMap';
import { Button, Field, st as ui } from './ui';
import { tx } from '../lib/i18n';
import { getMarket } from '../lib/market';

export function LocationPicker({ value, onChange, queries }: { value: LatLng | null; onChange: (p: LatLng | null) => void; queries: string[] }) {
  const [paste, setPaste] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(0);
  const [zoomHint, setZoomHint] = useState(16);

  const set = (p: LatLng | null, refit = false, zoom = 16) => {
    onChange(p);
    setZoomHint(zoom);
    if (refit) setKey((k) => k + 1);
  };
  const find = async () => {
    if (!queries.length) return setMsg(tx('Önce şehir, ilçe ve mahalleyi yazın.'));
    setBusy(true);
    setMsg('');
    try {
      const r = await geocodeFirst(queries);
      if (!r) setMsg(tx('Bu adres bulunamadı. Haritaya dokunarak ya da bağlantı yapıştırarak ekleyin.'));
      else {
        set(r.pos, true, [16, 14, 12][r.level] ?? 12);
        setMsg(
          r.level === 0
            ? tx('Mahallenin ortası bulundu. Tam yeri haritaya dokunarak düzeltebilirsiniz.')
            : r.level === 1
              ? tx('Mahalle haritada yok, ilçenin ortası gösterildi. Haritayı kaydırıp tam yere dokunun.')
              : tx('İlçe haritada yok, şehrin ortası gösterildi. Haritayı kaydırıp tam yere dokunun.'),
        );
      }
    } catch {
      setMsg(tx('Adres araması şu an yapılamadı. Haritaya dokunarak ekleyebilirsiniz.'));
    }
    setBusy(false);
  };
  const usePaste = (v: string) => {
    setPaste(v);
    const p = parseLatLng(v);
    if (p) {
      set(p, true);
      setPaste('');
      setMsg(tx('Konum yapıştırılan bağlantıdan alındı.'));
    }
    else if (/goo\.gl|maps\.app/i.test(v)) setMsg(tx('Kısa Google Haritalar bağlantısında konum yazmıyor. Google Haritalar\'da yerin üstüne basılı tutun, çıkan koordinatı (ör. 41.0151, 28.9795) kopyalayıp buraya yapıştırın.'));
  };

  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={ui.label}>{tx('Konum')}</Text>
      <TileMap
        key={key}
        height={260}
        pins={value ? [{ id: 'yer', pos: value, label: 'İlanın konumu', active: true }] : []}
        onPick={(p) => set(p)}
        fitKey={String(key)}
        initialZoom={value ? zoomHint : 11}
      />
      <Text style={[ui.meta, { marginTop: 6 }]}>
        {value ? tx('{0}, {1} · Değiştirmek için haritaya dokunun.', { 0: value.lat.toFixed(5), 1: value.lng.toFixed(5) }) : tx('Haritayı kaydırıp ilanın yerine dokunun.')}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, marginBottom: 10 }}>
        <Button small label={busy ? tx('Aranıyor…') : tx('Adresten bul')} icon="search" onPress={find} disabled={busy} />
        {value ? <Button small label={tx('Konumu kaldır')} kind="danger" onPress={() => { set(null); setMsg(''); }} /> : null}
      </View>
      <Field
        label={tx('Ya da harita bağlantısı / koordinat yapıştırın')}
        value={paste}
        onChangeText={usePaste}
        placeholder={getMarket() === 'GR' ? tx('Örn. 37.9838, 23.7275 ya da Google Haritalar bağlantısı') : tx('Örn. 41.0151, 28.9795 ya da Google Haritalar bağlantısı')}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {msg ? <Text style={[ui.meta, { marginTop: -8, color: colors.ink }]}>{msg}</Text> : null}
    </View>
  );
}
