import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BRAND } from '../brand';
import { BrandMark } from '../components/BrandMark';
import { LanguagePicker } from '../components/LanguagePicker';
import { Button, Field, st as ui } from '../components/ui';
import { WHATSAPP_WELCOME } from '../config';
import { MIN_PASSWORD, consentMeta, signUpProblem } from '../lib/account';
import { Check } from '../components/Check';
import { LegalChecks, type LegalState } from '../components/LegalChecks';
import { loadRemember, setRemember } from '../lib/authStorage';
import { cleanInviteCode, savePendingInvite } from '../lib/pendingInvite';
import { clearAuthLinkFromUrl, resetRedirectUrl, supabase, trError } from '../lib/supabase';
import { recovery, useRecovery } from '../state/recovery';
import { colors, fonts } from '../theme';
import { tx } from '../lib/i18n';
import { telInput } from '../lib/format';

type Mode = 'in' | 'up' | 'code' | 'forgot';

/** Giriş, yeni hesap, davet koduyla katılma ve şifre yenileme isteği. Oturum açılınca Store kendiliğinden ofis ekranına geçer. */
export function AuthScreen() {
  const insets = useSafeAreaInsets();
  const { linkError } = useRecovery();
  const [mode, setMode] = useState<Mode>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [remember, setRememberOn] = useState(true);
  const [legal, setLegal] = useState<LegalState>({ kvkk: false, privacy: false, terms: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(linkError);
  const [info, setInfo] = useState('');

  useEffect(() => {
    let live = true;
    loadRemember().then((r) => {
      if (!live) return;
      setRememberOn(r.on);
      if (r.email) setEmail((cur) => cur || r.email);
    });
    if (linkError) {
      setMode('forgot');
      clearAuthLinkFromUrl();
      recovery.clearError();
    }
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchMode = (m: Mode) => {
    setMode(m);
    setError('');
    setInfo('');
  };

  const submit = async () => {
    if (!supabase) return;
    setError('');
    setInfo('');
    const e = email.trim().toLowerCase();
    if (!e.includes('@')) return setError(tx('Geçerli bir e-posta adresi yazın.'));
    if (mode === 'forgot') {
      setBusy(true);
      try {
        const { error: err } = await supabase.auth.resetPasswordForEmail(e, { redirectTo: resetRedirectUrl() });
        if (err) throw err;
        setInfo(tx('{0} adresi kayıtlıysa şifre yenileme bağlantısı gönderildi. E-postadaki bağlantıyı açıp yeni şifrenizi belirleyin. Gelen kutunuzda yoksa gereksiz (spam) klasörüne bakın.', { 0: e }));
      } catch (err) {
        setError(trError(err));
      } finally {
        setBusy(false);
      }
      return;
    }
    if (password.length < 6) return setError(tx('Şifre en az 6 karakter olmalı.'));
    const invite = cleanInviteCode(code);
    if (mode === 'code' && !invite) return setError(tx('Ofis sahibinden aldığınız 6 karakterlik davet kodunu yazın.'));
    if (mode === 'up' || mode === 'code') {
      const problem = signUpProblem({ name, ...legal, password, phone: WHATSAPP_WELCOME ? phone : '' });
      if (problem) return setError(problem);
    }
    setBusy(true);
    try {
      if (mode === 'in') {
        await setRemember(remember, e);
        const { error: err } = await supabase.auth.signInWithPassword({ email: e, password });
        if (err) throw err;
      } else {
        await setRemember(remember, e);
        if (invite) await savePendingInvite(invite);
        const data0 = { name: name.trim(), ...consentMeta(new Date(), { phone: WHATSAPP_WELCOME ? phone : '' }), ...(invite ? { invite_code: invite } : {}) };
        const { data, error: err } = await supabase.auth.signUp({ email: e, password, options: { data: data0, emailRedirectTo: resetRedirectUrl() } });
        if (err) {
          // Hesabı zaten varsa: aynı şifreyle giriş yapılır, kod ofis ekranında kullanılır.
          if (invite && /already registered|already been registered/i.test(err.message)) {
            const { error: e2 } = await supabase.auth.signInWithPassword({ email: e, password });
            if (e2) throw e2;
            return;
          }
          throw err;
        }
        if (!data.session) {
          setInfo(tx('{0} adresine bir onay e-postası gönderildi. E-postadaki bağlantıya tıkladıktan sonra buradan giriş yapın{1}.', { 0: e, 1: invite ? '; davet kodunuz ofise katılırken kendiliğinden kullanılır' : '' }));
          setMode('in');
          setPassword('');
        }
      }
    } catch (err) {
      setError(trError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <ScrollView contentContainerStyle={[s.wrap, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <View style={s.logo}>
          <BrandMark size={64} />
        </View>
        <Text style={s.title}>{BRAND.appName}</Text>
        <Text style={[ui.meta, { fontSize: 16, marginBottom: 26 }]}>{tx('Ofisinizin portföyü, müşterileri ve randevuları tek yerde.')}</Text>

        {mode === 'forgot' ? (
          <View style={{ marginBottom: 14 }}>
            <Text style={[ui.h2, { marginBottom: 6 }]}>{tx('Şifrenizi mi unuttunuz?')}</Text>
            <Text style={ui.meta}>{tx('Hesabınızın e-posta adresini yazın; yeni şifre belirlemeniz için bir bağlantı gönderelim.')}</Text>
          </View>
        ) : (
          <View style={s.tabs}>
            {(['in', 'up', 'code'] as const).map((m) => (
              <Pressable key={m} onPress={() => switchMode(m)} style={[s.tab, mode === m && s.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: mode === m }}>
                <Text style={[s.tabText, mode === m && { color: colors.ink }]}>{m === 'in' ? tx('Giriş yap') : m === 'up' ? tx('Hesap aç') : tx('Davet kodu')}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {mode === 'code' && (
          <>
            <Text style={[ui.meta, { marginBottom: 12 }]}>{tx('Ofis sahibinin verdiği kodla hesap açıp ofise katılın. Hesabınız varsa aynı e-posta ve şifreyi yazın.')}</Text>
            <Field label={tx('Davet kodu')} value={code} onChangeText={(v) => setCode(v.toUpperCase())} autoCapitalize="characters" autoCorrect={false} maxLength={6} placeholder={tx('Örn. 4F9A2C')} style={{ fontFamily: fonts.bold, letterSpacing: 4, fontSize: 20 }} />
          </>
        )}
        {(mode === 'up' || mode === 'code') && <Field label={tx('Adınız soyadınız')} value={name} onChangeText={setName} autoCapitalize="words" textContentType="name" />}
        <Field label={tx('E-posta')} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress" autoComplete="email" onSubmitEditing={mode === 'forgot' ? submit : undefined} />
        {mode !== 'forgot' && (
          <Field
            label={tx('Şifre')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType={mode === 'in' ? 'password' : 'newPassword'}
            autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
            placeholder={mode === 'in' ? undefined : tx('En az {0} karakter', { 0: MIN_PASSWORD })}
            onSubmitEditing={submit}
            returnKeyType="go"
          />
        )}
        {(mode === 'up' || mode === 'code') && WHATSAPP_WELCOME && (
          <Field
            label={tx('Cep telefonu (isteğe bağlı)')}
            value={phone}
            onChangeText={(v) => setPhone(telInput(v))}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            placeholder={tx('05XX XXX XX XX · hoş geldin mesajı WhatsApp\'tan gelir')}
          />
        )}

        {mode === 'in' && (
          <View style={s.row}>
            <Check on={remember} onPress={() => setRememberOn((v) => !v)} label={tx('Beni hatırla')} />
            <Pressable onPress={() => switchMode('forgot')} accessibilityRole="link" hitSlop={8}>
              <Text style={s.link}>{tx('Parolamı unuttum')}</Text>
            </Pressable>
          </View>
        )}
        {(mode === 'up' || mode === 'code') && (
          <View style={{ marginBottom: 14 }}>
            <LegalChecks value={legal} onChange={setLegal} />
          </View>
        )}

        {error ? <Text style={[s.msg, { color: colors.brick }]}>{error}</Text> : null}
        {info ? <Text style={[s.msg, { color: colors.ok }]}>{info}</Text> : null}
        <Button
          label={busy ? tx('Bekleyin…') : mode === 'in' ? tx('Giriş yap') : mode === 'up' ? tx('Hesap aç') : mode === 'code' ? tx('Ofise katıl') : tx('Bağlantıyı gönder')}
          kind="primary"
          onPress={submit}
          disabled={busy}
        />
        {mode === 'forgot' ? (
          <Pressable onPress={() => switchMode('in')} accessibilityRole="button" style={{ marginTop: 18, alignSelf: 'flex-start' }} hitSlop={8}>
            <Text style={s.link}>{tx('Girişe dön')}</Text>
          </Pressable>
        ) : (
          <Text style={[ui.meta, { marginTop: 18 }]}>
            {mode === 'in' ? tx('Ofisinize ilk kez mi katılıyorsunuz? "Davet kodu" sekmesinden kodu yazıp katılın.') : mode === 'up' ? tx('Hesap açtıktan sonra yeni bir ofis kurabilir ya da ofis sahibinden aldığınız davet koduyla katılabilirsiniz.') : tx('Kodu ofis sahibi Ayarlar > Ofis ve ekip bölümünden paylaşır.')}
          </Text>
        )}
        <LanguagePicker compact />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 22, flexGrow: 1 },
  logo: { width: 64, height: 64, marginBottom: 18 },
  title: { fontFamily: fonts.heavy, fontSize: 34, letterSpacing: -0.6, color: colors.ink, marginBottom: 6 },
  tabs: { flexDirection: 'row', backgroundColor: colors.lineSoft, borderRadius: 10, padding: 4, marginBottom: 18 },
  tab: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  tabOn: { backgroundColor: colors.surface },
  tabText: { fontFamily: fonts.bold, fontSize: 15, color: colors.muted },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, marginTop: -2 },
  link: { fontFamily: fonts.bold, fontSize: 15, color: colors.brick, textDecorationLine: 'underline' },
  msg: { fontFamily: fonts.medium, fontSize: 15, marginBottom: 12, lineHeight: 21 },
});
