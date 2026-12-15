import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BRAND } from '../brand';
import { BrandMark } from '../components/BrandMark';
import { Button, Field, st as ui } from '../components/ui';
import { newPasswordProblem } from '../lib/account';
import { clearAuthLinkFromUrl, supabase, trError } from '../lib/supabase';
import { recovery } from '../state/recovery';
import { colors, fonts } from '../theme';
import { tx } from '../lib/i18n';

/** E-postadaki şifre yenileme bağlantısıyla açılır: yeni şifre belirlenir, sonra uygulamaya geçilir. */
export function ResetPasswordScreen() {
  const insets = useSafeAreaInsets();
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const save = async () => {
    if (!supabase) return;
    const problem = newPasswordProblem(a, b);
    if (problem) return setError(problem);
    setError('');
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.updateUser({ password: a });
      if (err) throw err;
      clearAuthLinkFromUrl();
      setDone(true);
    } catch (err) {
      setError(trError(err));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    clearAuthLinkFromUrl();
    recovery.done();
    await supabase?.auth.signOut({ scope: 'local' });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[s.wrap, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <View style={s.logo}>
          <BrandMark size={64} />
        </View>
        <Text style={s.title}>{BRAND.appName}</Text>
        {done ? (
          <>
            <Text style={[ui.h2, { marginBottom: 8 }]}>{tx('Şifreniz değişti')}</Text>
            <Text style={[ui.meta, { fontSize: 16, marginBottom: 22 }]}>{tx('Bundan sonra bu şifreyle giriş yapacaksınız. Telefondaki uygulamada da yeni şifrenizi kullanın.')}</Text>
            <Button label={tx('Uygulamaya geç')} kind="primary" onPress={() => recovery.done()} />
          </>
        ) : (
          <>
            <Text style={[ui.h2, { marginBottom: 8 }]}>{tx('Yeni şifre belirleyin')}</Text>
            <Text style={[ui.meta, { fontSize: 16, marginBottom: 22 }]}>{tx('En az 6 karakterli yeni bir şifre yazın.')}</Text>
            <Field label={tx('Yeni şifre')} value={a} onChangeText={setA} secureTextEntry textContentType="newPassword" autoComplete="new-password" />
            <Field label={tx('Yeni şifre (tekrar)')} value={b} onChangeText={setB} secureTextEntry textContentType="newPassword" autoComplete="new-password" onSubmitEditing={save} returnKeyType="go" />
            {error ? <Text style={[s.msg, { color: colors.brick }]}>{error}</Text> : null}
            <Button label={busy ? tx('Bekleyin…') : tx('Şifremi kaydet')} kind="primary" onPress={save} disabled={busy} />
            <Button label={tx('Vazgeç')} onPress={cancel} style={{ marginTop: 8 }} />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 22, flexGrow: 1 },
  logo: { width: 64, height: 64, marginBottom: 18 },
  title: { fontFamily: fonts.heavy, fontSize: 34, letterSpacing: -0.6, color: colors.ink, marginBottom: 18 },
  msg: { fontFamily: fonts.medium, fontSize: 15, marginBottom: 12, lineHeight: 21 },
});
