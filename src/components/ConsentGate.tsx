// Yasal metinler güncellenince (ya da kutular eklenmeden önce açılmış hesaplarda) yeni sürüm bir kez gösterilir.
// Onay, hesabın user_metadata'sına yazılır (consentMeta); şema değişikliği gerektirmez. Bilgi oturumdan okunur,
// internet gerekmez; çevrimdışıyken kaydedilemezse ekran açık kalır ve tekrar denenebilir.
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { BRAND } from '../brand';
import { consentMeta, needsConsent } from '../lib/account';
import { tx } from '../lib/i18n';
import { supabase, trError } from '../lib/supabase';
import { colors, fonts } from '../theme';
import { LegalChecks, type LegalState } from './LegalChecks';
import { Button, st as ui } from './ui';

type Gate = 'checking' | 'ok' | 'needed';

export function ConsentGate({ active, onSignOut, children }: { active: boolean; onSignOut: () => void; children: ReactNode }) {
  const [gate, setGate] = useState<Gate>('checking');
  const [v, setV] = useState<LegalState>({ kvkk: false, privacy: false, terms: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!active || !supabase || BRAND.demo) return setGate('ok');
    let live = true;
    supabase.auth
      .getSession()
      .then(({ data }) => live && setGate(data.session && needsConsent(data.session.user.user_metadata) ? 'needed' : 'ok'))
      .catch(() => live && setGate('ok'));
    return () => { live = false; };
  }, [active]);

  if (!active || gate === 'ok') return <>{children}</>;
  if (gate === 'checking') return null;

  const save = async () => {
    if (!supabase) return;
    if (!v.kvkk || !v.privacy || !v.terms) return setError(tx('Devam etmek için üç kutuyu da işaretleyin.'));
    setError('');
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.updateUser({ data: consentMeta(new Date()) });
      if (err) throw err;
      setGate('ok');
    } catch (e) {
      setError(trError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>{tx('Yasal metinler güncellendi')}</Text>
      <Text style={[ui.body16, { marginBottom: 16, lineHeight: 23 }]}>
        {tx('KVKK Aydınlatma Metni ve Gizlilik Politikası güncellendi, Kullanım Koşulları eklendi. Hangi verilerin işlendiğini, kimlere aktarıldığını ve haklarınızı bu metinlerde okuyabilirsiniz. Devam etmek için okuduğunuzu işaretleyin.')}
      </Text>
      <LegalChecks value={v} onChange={setV} />
      {error ? <Text style={[s.msg, { color: colors.brick }]}>{error}</Text> : null}
      <Button label={busy ? tx('Bekleyin…') : tx('Devam et')} kind="primary" onPress={save} disabled={busy} style={{ marginTop: 16 }} />
      <Button label={tx('Çıkış yap')} onPress={onSignOut} style={{ marginTop: 8 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { padding: 22, paddingTop: 48, flexGrow: 1, backgroundColor: colors.background },
  title: { fontFamily: fonts.heavy, fontSize: 28, letterSpacing: -0.4, color: colors.ink, marginBottom: 10 },
  msg: { fontFamily: fonts.medium, fontSize: 15, marginTop: 12, lineHeight: 21 },
});
