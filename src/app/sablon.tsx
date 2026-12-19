// Ofisin kendi sözleşme şablonu: başlık, metin ve imza kutuları. Doldurulacak yerler {Alan adı} biçiminde yazılır.
// Yalnızca ofis sahibi ekler ve değiştirir; ofisteki herkes Sözleşmeler sekmesinden kullanır.
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { Button, Card, Chips, Empty, Field, Screen, confirmDelete, st as ui } from '../components/ui';
import { EMPTY_SETTINGS, TEMPLATES, type DocCtx, type DocSettings } from '../lib/contracts';
import { BODY_MAX, SIGNS_MAX, TITLE_MAX, autoValue, fromBuiltIn, placeholders, type CustomTemplate } from '../lib/customContracts';
import { uid } from '../lib/format';
import { useCustomTemplates } from '../state/customContracts';
import { usePref } from '../state/prefs';
import { useStore } from '../state/Store';
import { colors } from '../theme';
import { tx } from '../lib/i18n';

const SAMPLE = 'İşbu sözleşme {Mal sahibi} ile {Müşteri} arasında {Tarih} tarihinde, {Adres} adresindeki taşınmaz için düzenlenmiştir.\n\nBedel {Fiyat} olup ödeme {Ödeme günü} günü yapılacaktır.';

export default function TemplateEditor() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state } = useStore();
  const [settings] = usePref<DocSettings>('doc-settings', EMPTY_SETTINGS);
  const store = useCustomTemplates();
  const existing = id ? store.list.find((t) => t.id === id) : undefined;
  const [f, setF] = useState<CustomTemplate | null>(existing ?? (id ? null : { id: uid(), title: '', body: '', signs: 'Taraf, Taraf' }));
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  // Düzenlenecek şablon sunucudan sonra gelirse forma alınır.
  if (!f && existing) setF(existing);
  const ctx: DocCtx = { office: state.office, settings };
  const names = useMemo(() => placeholders(f?.body ?? ''), [f?.body]);

  if (!store.owner) return <Screen title={tx('Sözleşme şablonu')} back><Empty text={tx('Şablonları yalnızca ofis sahibi ekleyip değiştirebilir.')} /></Screen>;
  if (!f) return <Screen title={tx('Sözleşme şablonu')} back><Empty text={store.ready ? tx('Şablon bulunamadı.') : tx('Yükleniyor…')} /></Screen>;
  const set = <K extends keyof CustomTemplate>(k: K, v: CustomTemplate[K]) => setF((o) => (o ? { ...o, [k]: v } : o));

  const save = async () => {
    if (!f.title.trim()) return setMsg(tx('Şablona bir ad verin.'));
    if (!f.body.trim()) return setMsg(tx('Sözleşme metnini yazın.'));
    setBusy(true);
    const ok = await store.save(f);
    setBusy(false);
    if (ok) router.back();
    else setMsg(store.error ? tx(store.error) : tx('Şablon kaydedilemedi.'));
  };
  const remove = () =>
    confirmDelete(tx('"{0}" şablonu silinecek.', { 0: f.title || tx('Adsız') }), async () => {
      await store.remove(f.id);
      router.back();
    });

  return (
    <Screen
      title={existing ? tx('Şablonu düzenle') : tx('Yeni sözleşme şablonu')}
      back
      footer={
        <>
          {existing ? <Button label={tx('Sil')} icon="trash" kind="danger" onPress={remove} /> : null}
          <Button label={busy ? tx('Kaydediliyor…') : tx('Kaydet')} kind="primary" style={{ flex: 1 }} onPress={save} disabled={busy} />
        </>
      }
    >
      {!existing ? (
        <Chips
          label={tx('Hazır şablondan başla (isteğe bağlı)')}
          options={TEMPLATES.map((t) => t.kind)}
          labels={Object.fromEntries(TEMPLATES.map((t) => [t.kind, t.title]))}
          value={'' as never}
          onChange={(k) => {
            const t = TEMPLATES.find((x) => x.kind === k);
            if (t) setF((o) => (o ? { ...o, ...fromBuiltIn(t, ctx) } : o));
          }}
        />
      ) : null}
      <Field label={tx('Şablonun adı')} value={f.title} onChangeText={(v) => set('title', v)} placeholder={tx('Örn. Ofisimizin kira sözleşmesi')} maxLength={TITLE_MAX} />
      <Card style={{ marginBottom: 14 }}>
        <Text style={[ui.bold, { marginBottom: 4 }]}>{tx('Boşlukları kendiniz belirleyin')}</Text>
        <Text style={ui.meta}>{tx('Doldurulacak her yeri süslü parantezle yazın: {Kiracı adı}, {Ödeme günü}. Belge hazırlanırken her biri için bir kutu çıkar; boş bırakılan yer belgede noktalı satır olur. Paragrafları boş satırla ayırın.')}</Text>
        <Text style={[ui.meta, { marginTop: 6 }]}>{tx('Kayıttan kendiliğinden dolanlar: {Mal sahibi}, {Müşteri}, {Adres}, {Fiyat}, {Ada}, {Parsel}, {Tarih}, {Ofis}, {Danışman}, {Yetki belgesi no}.')}</Text>
        {!f.body.trim() ? <Button small label={tx('Örnek metin koy')} style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={() => set('body', SAMPLE)} /> : null}
      </Card>
      <Field label={tx('Sözleşme metni')} value={f.body} onChangeText={(v) => set('body', v)} multiline maxLength={BODY_MAX} style={{ minHeight: 240 }} />
      {names.length ? (
        <Text style={[ui.meta, { marginTop: -6, marginBottom: 14 }]}>
          {tx('Boşluklar ({0}): ', { 0: names.length })}
          {names.map((n) => (autoValue(n, ctx) || ['mal sahibi', 'müşteri', 'adres', 'fiyat'].includes(n.toLocaleLowerCase('tr')) ? `${n} ✓` : n)).join(', ')}
        </Text>
      ) : null}
      <Field label={tx('İmza kutuları (virgülle, en çok 4)')} value={f.signs} onChangeText={(v) => set('signs', v)} placeholder={tx('Kiraya veren, Kiracı, Emlak işletmesi')} maxLength={SIGNS_MAX} />
      <Text style={ui.meta}>{store.mode === 'server' ? tx('Şablon ofisteki herkesin Sözleşmeler sekmesinde görünür.') : tx('Şablon şimdilik bu telefonda saklanır.')}</Text>
      {msg ? <Text style={[ui.bold, { color: colors.brick, marginTop: 10 }]}>{msg}</Text> : null}
      <View style={{ height: 24 }} />
    </Screen>
  );
}
