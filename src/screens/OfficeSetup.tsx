import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../components/Icon';
import { Button, Card, Field, confirmDelete, st as ui } from '../components/ui';
import { PREMIUM_ONLY } from '../lib/plan';
import { clearPendingInvite, readPendingInvite } from '../lib/pendingInvite';
import { supabase } from '../lib/supabase';
import { SHOW_NETWORK } from '../lib/storeRules';
import { useStore } from '../state/Store';
import { colors, fonts } from '../theme';
import { tx } from '../lib/i18n';

/** Hesap açıldı ama henüz ofis yok: yeni ofis kur ya da davet koduyla katıl. */
export function OfficeSetup() {
  const insets = useSafeAreaInsets();
  const { createOffice, joinOffice, signOut, deleteAccount, localData, syncError } = useStore();
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [office, setOffice] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [importLocal, setImportLocal] = useState(true);
  // Ofisler arası paylaşım onayı: işaretsiz başlar, sahibi isterse işaretler. Sonradan Ayarlar'dan değişir.
  const [network, setNetworkOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [meta, setMeta] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    let live = true;
    supabase?.auth.getUser().then(async ({ data }) => {
      const meta = data.user?.user_metadata ?? null;
      setMeta(meta);
      const n = typeof meta?.name === 'string' ? meta.name.trim() : '';
      if (!live) return;
      if (n) setName((cur) => cur || n);
      setEmail(data.user?.email ?? '');
      // Girişte "Davet kodu" sekmesinden gelindiyse kod hazır: doğrudan ofise katılmayı dener.
      const pending = await readPendingInvite(meta);
      if (!live || !pending) return;
      setMode('join');
      setCode(pending);
      if (!n) return;
      setBusy(true);
      try {
        await joinOffice(pending, n);
        await clearPendingInvite(meta);
      } catch (e) {
        await clearPendingInvite(meta);
        if (live) {
          setError(e instanceof Error ? e.message : String(e));
          setBusy(false);
        }
      }
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = async () => {
    setError('');
    if (!name.trim()) return setError(tx('Adınızı yazın.'));
    if (mode === 'create' && !office.trim()) return setError(tx('Ofis adını yazın.'));
    if (mode === 'join' && code.trim().length < 6) return setError(tx('6 karakterlik davet kodunu yazın.'));
    setBusy(true);
    try {
      if (mode === 'create') await createOffice(office.trim(), name.trim(), importLocal && !!localData, SHOW_NETWORK && network);
      else {
        await joinOffice(code.trim(), name.trim());
        await clearPendingInvite(meta);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingTop: insets.top + 30, paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>{tx('Ofisinizi bağlayın')}</Text>
        <Text style={[ui.meta, { fontSize: 15, marginBottom: 20 }]}>{email ? tx('{0} ile giriş yaptınız. ', { 0: email }) : ''}{tx('Ofisteki herkes aynı portföyü, müşterileri ve takvimi görür.')}</Text>

        <View style={{ gap: 10, marginBottom: 20 }}>
          <Choice on={mode === 'create'} title={tx('Yeni ofis kur')} text={tx('Ofis sahibiyseniz. Kurduktan sonra danışmanlarınıza davet kodu verirsiniz. İlk 30 gün tüm özellikler ücretsiz açık.')} onPress={() => setMode('create')} />
          <Choice on={mode === 'join'} title={tx('Davet koduyla katıl')} text={tx('Ofis sahibinden aldığınız 6 karakterlik kodla.')} onPress={() => setMode('join')} />
        </View>

        <Field label={tx('Adınız soyadınız')} value={name} onChangeText={setName} autoCapitalize="words" />
        {mode === 'create' ? (
          <>
            <Field label={tx('Ofis adı')} value={office} onChangeText={setOffice} placeholder={tx('Örn. Deniz Gayrimenkul')} />
            {localData && (
              <Pressable onPress={() => setImportLocal((v) => !v)} style={s.check} accessibilityRole="checkbox" accessibilityState={{ checked: importLocal }}>
                <View style={[s.box, importLocal && s.boxOn]}>{importLocal ? <Icon name="check" size={16} color="#fff" strokeWidth={3} /> : null}</View>
                <Text style={[ui.body16, { flex: 1, fontSize: 15 }]}>
                  {tx('Bu telefondaki kayıtları yeni ofise aktar (')}{localData.listings.length} {tx('ilan,')} {localData.clients.length} {tx('müşteri)')}
                </Text>
              </Pressable>
            )}
            {SHOW_NETWORK ? (
            <Pressable onPress={() => setNetworkOk((v) => !v)} style={s.check} accessibilityRole="checkbox" accessibilityState={{ checked: network }}>
              <View style={[s.box, network && s.boxOn]}>{network ? <Icon name="check" size={16} color="#fff" strokeWidth={3} /> : null}</View>
              <View style={{ flex: 1 }}>
                <Text style={[ui.body16, { fontSize: 15 }]}>{tx('Ofisler arası portföy paylaşımını kabul ediyorum')}</Text>
                <Text style={ui.meta}>
                  {tx('Onay veren ofisler aktif ilanlarınızı görür ve size ortak satış talebi gönderebilir; siz de onların ilanlarını görürsünüz. İstemediğiniz ilanı ilan sayfasından ağdan çıkarabilirsiniz. Mal sahibi, tam adres ve müşteri bilgisi paylaşılmaz.')}
                  {PREMIUM_ONLY.network ? tx(' Portföy ağı Premium üyelikte açılır.') : ''} {tx('Sonradan Ayarlar\'dan değiştirebilirsiniz.')}
                </Text>
              </View>
            </Pressable>
            ) : null}
          </>
        ) : (
          <Field label={tx('Davet kodu')} value={code} onChangeText={(v) => setCode(v.toUpperCase())} autoCapitalize="characters" autoCorrect={false} maxLength={6} placeholder={tx('Örn. 4F9A2C')} style={{ fontFamily: fonts.bold, letterSpacing: 4, fontSize: 20 }} />
        )}

        {error || syncError ? <Text style={s.err}>{error || syncError}</Text> : null}
        <Button label={busy ? tx('Bekleyin…') : mode === 'create' ? tx('Ofisi kur') : tx('Ofise katıl')} kind="primary" onPress={go} disabled={busy} />
        <Card style={{ marginTop: 24 }}>
          <Text style={ui.meta}>{tx('Yanlış hesapla mı girdiniz?')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            <Button small label={tx('Çıkış yap')} onPress={signOut} />
            <Button
              small
              label={tx('Hesabımı sil')}
              kind="danger"
              onPress={() => confirmDelete(tx('Hesabınız kalıcı olarak silinecek. Bu işlem geri alınamaz.'), () => deleteAccount().catch((e) => setError(e instanceof Error ? e.message : String(e))), 'Hesabı sil')}
            />
          </View>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Choice({ on, title, text, onPress }: { on: boolean; title: string; text: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.choice, on && s.choiceOn]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
      <View style={[s.radio, on && { borderColor: colors.brick }]}>{on ? <View style={s.dot} /> : null}</View>
      <View style={{ flex: 1 }}>
        <Text style={[ui.bold, { fontSize: 16 }]}>{title}</Text>
        <Text style={ui.meta}>{text}</Text>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.heavy, fontSize: 30, letterSpacing: -0.6, color: colors.ink, marginBottom: 6 },
  choice: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  choiceOn: { borderColor: colors.brick, borderWidth: 2, padding: 13 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brick },
  check: { flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 16, minHeight: 44 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.brick, borderColor: colors.brick },
  err: { fontFamily: fonts.medium, color: colors.brick, fontSize: 15, marginBottom: 12, lineHeight: 21 },
});
