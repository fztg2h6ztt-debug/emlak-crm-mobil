import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BRAND } from '../brand';
import { Icon } from '../components/Icon';
import { Button, Field, st as ui } from '../components/ui';
import { supabase, trError } from '../lib/supabase';
import { colors, fonts } from '../theme';

/** Giriş ve yeni hesap. Oturum açılınca Store kendiliğinden ofis ekranına geçer. */
export function AuthScreen() {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const submit = async () => {
    if (!supabase) return;
    setError('');
    setInfo('');
    const e = email.trim().toLowerCase();
    if (!e.includes('@')) return setError('Geçerli bir e-posta adresi yazın.');
    if (password.length < 6) return setError('Şifre en az 6 karakter olmalı.');
    if (mode === 'up' && !name.trim()) return setError('Adınızı yazın; ofisteki diğer danışmanlar sizi bu adla görür.');
    setBusy(true);
    try {
      if (mode === 'in') {
        const { error: err } = await supabase.auth.signInWithPassword({ email: e, password });
        if (err) throw err;
      } else {
        const { data, error: err } = await supabase.auth.signUp({ email: e, password, options: { data: { name: name.trim() } } });
        if (err) throw err;
        if (!data.session) {
          setInfo(`${e} adresine bir onay e-postası gönderildi. E-postadaki bağlantıya tıkladıktan sonra buradan giriş yapın.`);
          setMode('in');
        }
      }
    } catch (err) {
      setError(trError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[s.wrap, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <View style={s.logo}>
          <Icon name="home" size={34} color="#fff" strokeWidth={2.4} />
        </View>
        <Text style={s.title}>{BRAND.appName}</Text>
        <Text style={[ui.meta, { fontSize: 16, marginBottom: 26 }]}>Ofisinizin portföyü, müşterileri ve randevuları tek yerde.</Text>

        <View style={s.tabs}>
          {(['in', 'up'] as const).map((m) => (
            <Pressable key={m} onPress={() => { setMode(m); setError(''); }} style={[s.tab, mode === m && s.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: mode === m }}>
              <Text style={[s.tabText, mode === m && { color: colors.ink }]}>{m === 'in' ? 'Giriş yap' : 'Hesap aç'}</Text>
            </Pressable>
          ))}
        </View>

        {mode === 'up' && <Field label="Adınız soyadınız" value={name} onChangeText={setName} autoCapitalize="words" textContentType="name" />}
        <Field label="E-posta" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress" autoComplete="email" />
        <Field
          label="Şifre"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          textContentType={mode === 'up' ? 'newPassword' : 'password'}
          autoComplete={mode === 'up' ? 'new-password' : 'current-password'}
          placeholder={mode === 'up' ? 'En az 6 karakter' : undefined}
          onSubmitEditing={submit}
          returnKeyType="go"
        />
        {error ? <Text style={[s.msg, { color: colors.brick }]}>{error}</Text> : null}
        {info ? <Text style={[s.msg, { color: colors.ok }]}>{info}</Text> : null}
        <Button label={busy ? 'Bekleyin…' : mode === 'in' ? 'Giriş yap' : 'Hesap aç'} kind="primary" onPress={submit} disabled={busy} />
        <Text style={[ui.meta, { marginTop: 18 }]}>
          {mode === 'in' ? 'Ofisinize ilk kez mi katılıyorsunuz? "Hesap aç" sekmesinden kaydolun, sonra davet kodunu girin.' : 'Hesap açtıktan sonra yeni bir ofis kurabilir ya da ofis sahibinden aldığınız davet koduyla katılabilirsiniz.'}
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 22, flexGrow: 1 },
  logo: { width: 64, height: 64, borderRadius: 16, backgroundColor: colors.brick, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  title: { fontFamily: fonts.heavy, fontSize: 34, letterSpacing: -0.6, color: colors.ink, marginBottom: 6 },
  tabs: { flexDirection: 'row', backgroundColor: colors.lineSoft, borderRadius: 10, padding: 4, marginBottom: 18 },
  tab: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  tabOn: { backgroundColor: colors.surface },
  tabText: { fontFamily: fonts.bold, fontSize: 15, color: colors.muted },
  msg: { fontFamily: fonts.medium, fontSize: 15, marginBottom: 12, lineHeight: 21 },
});
