// İlan formunda konum seçimi: haritaya dokunarak, adresten bularak ya da koordinat ya da harita bağlantısı yapıştırarak.
// Adres araması yalnızca düğmeye basınca yapılır (OpenStreetMap Nominatim, otomatik tamamlama yok).
import { useState } from 'react';
import { Text, View } from 'react-native';

import { geocode, LatLng, parseLatLng } from '../lib/geo';
import { colors } from '../theme';
import { TileMap } from './TileMap';
import { Button, Field, st as ui } from './ui';

export function LocationPicker({ value, onChange, query }: { value: LatLng | null; onChange: (p: LatLng | null) => void; query: string }) {
  const [paste, setPaste] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(0);

  const set = (p: LatLng | null, refit = false) => {
    onChange(p);
    if (refit) setKey((k) => k + 1);
  };
  const find = async () => {
    if (!query.trim()) return setMsg('Önce şehir, ilçe ve mahalleyi yazın.');
    setBusy(true);
    setMsg('');
    try {
      const p = await geocode(query);
      if (p) {
        set(p, true);
        setMsg('Mahallenin ortası bulundu. Tam yeri haritaya dokunarak düzeltebilirsiniz.');
      } else setMsg('Bu adres bulunamadı. Haritaya dokunarak ya da bağlantı yapıştırarak ekleyin.');
    } catch {
      setMsg('Adres araması şu an yapılamadı. Haritaya dokunarak ekleyebilirsiniz.');
    }
    setBusy(false);
  };
  const usePaste = (v: string) => {
    setPaste(v);
    const p = parseLatLng(v);
    if (p) {
      set(p, true);
      setPaste('');
      setMsg('Konum yapıştırılan bağlantıdan alındı.');
    }
  };

  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={ui.label}>Konum</Text>
      <TileMap
        key={key}
        height={260}
        pins={value ? [{ id: 'yer', pos: value, label: 'İlanın konumu', active: true }] : []}
        onPick={(p) => set(p)}
        fitKey={String(key)}
        initialZoom={value ? 16 : 11}
      />
      <Text style={[ui.meta, { marginTop: 6 }]}>
        {value ? `${value.lat.toFixed(5)}, ${value.lng.toFixed(5)} · Değiştirmek için haritaya dokunun.` : 'Haritayı kaydırıp ilanın yerine dokunun.'}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, marginBottom: 10 }}>
        <Button small label={busy ? 'Aranıyor…' : 'Adresten bul'} icon="search" onPress={find} disabled={busy} />
        {value ? <Button small label="Konumu kaldır" kind="danger" onPress={() => { set(null); setMsg(''); }} /> : null}
      </View>
      <Field
        label="Ya da harita bağlantısı / koordinat yapıştırın"
        value={paste}
        onChangeText={usePaste}
        placeholder="Örn. 41.0151, 28.9795 ya da Google Haritalar bağlantısı"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {msg ? <Text style={[ui.meta, { marginTop: -8, color: colors.ink }]}>{msg}</Text> : null}
    </View>
  );
}
