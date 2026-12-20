import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BRAND } from '../brand';
import { BrandMark, VMark } from '../components/BrandMark';
import { Icon, type IconName } from '../components/Icon';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useDesktop } from '../lib/desktop';
import { SITE_LABEL, SITE_URL, openSite } from '../lib/site';
import { KVKK_URL, PRIVACY_URL } from '../config';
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

/** Web'de adres ?mod=kayit (ya da #kayit) ise hesap açma, ?mod=davet ise davet kodu sekmesiyle açılır. */
function initialMode(): Mode {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return 'in';
  const q = new URLSearchParams(window.location.search).get('mod') ?? window.location.hash.replace('#', '');
  return q === 'kayit' ? 'up' : q === 'davet' ? 'code' : 'in';
}

/** Giriş, yeni hesap, davet koduyla katılma ve şifre yenileme isteği. Oturum açılınca Store kendiliğinden ofis ekranına geçer. */
export function AuthScreen() {
  const insets = useSafeAreaInsets();
  const desktop = useDesktop();
  const { linkError } = useRecovery();
  // valencrm.com'daki "Ücretsiz başla" gibi bağlantılar ?mod=kayit ile doğrudan hesap açma sekmesini açar.
  const [mode, setMode] = useState<Mode>(initialMode);
  const [noAccount, setNoAccount] = useState(false);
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
    setNoAccount(false);
  };
  // Hesap açma ve davetle katılmada üç zorunlu onay işaretlenmeden düğme çalışmaz.
  const legalOk = legal.kvkk && legal.privacy && legal.terms;
  const blocked = (mode === 'up' || mode === 'code') && !legalOk;

  const submit = async () => {
    if (!supabase) return;
    setError('');
    setInfo('');
    setNoAccount(false);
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
        // Supabase kayıtlı olmayan e-postayla yanlış şifreyi ayırmaz (kimin kayıtlı olduğu belli olmasın diye); ikisinde de hesap açma önerilir.
        if (err && /invalid login credentials/i.test(err.message)) setNoAccount(true);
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

  const form = (
    <>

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
        {noAccount && mode === 'in' ? (
          <Pressable onPress={() => switchMode('up')} accessibilityRole="button" style={s.noAccount} hitSlop={6}>
            <Text style={ui.meta}>{tx('Henüz hesabınız yok mu?')} </Text>
            <Text style={s.link}>{tx('Hesap açın')}</Text>
          </Pressable>
        ) : null}
        {info ? <Text style={[s.msg, { color: colors.ok }]}>{info}</Text> : null}
        <Button
          label={busy ? tx('Bekleyin…') : mode === 'in' ? tx('Giriş yap') : mode === 'up' ? tx('Hesap aç') : mode === 'code' ? tx('Ofise katıl') : tx('Bağlantıyı gönder')}
          kind="primary"
          onPress={submit}
          disabled={busy || blocked}
        />
        {blocked ? <Text style={[ui.meta, { marginTop: 8 }]}>{tx('Devam etmek için yukarıdaki üç zorunlu onayı işaretleyin.')}</Text> : null}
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
    </>
  );

  if (desktop) return <DesktopAuth mode={mode}>{form}</DesktopAuth>;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[s.wrap, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <View style={s.logo}>
          <BrandMark size={64} />
        </View>
        <Text style={s.title}>{BRAND.appName}</Text>
        <Text style={[ui.meta, { fontSize: 16, marginBottom: 26 }]}>{tx('Ofisinizin portföyü, müşterileri ve randevuları tek yerde.')}</Text>
        {form}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'home', title: 'Portföy ve müşteri tek yerde', text: 'İlanlar, mal sahipleri, alıcılar ve randevular ofisinizdeki herkesle aynı anda güncel.' },
  { icon: 'star', title: 'Eşleşme kendiliğinden', text: 'Yeni ilan girince uygun müşteriler çıkar; tek dokunuşla WhatsApp\'tan haber verirsiniz.' },
  { icon: 'check', title: 'KVKK\'ya uygun', text: 'Verileriniz Avrupa Birliği\'ndeki sunucularda, yalnızca ofisinizin üyelerine açık.' },
];

/**
 * Bilgisayarda giriş ekranı: valencrm.com ile aynı koyu, geniş düzen. Solda marka ve kısa tanıtım, sağda form.
 * Telefon genişliğinde ve iPhone uygulamasında kullanılmaz.
 */
function DesktopAuth({ mode, children }: { mode: Mode; children: React.ReactNode }) {
  const heading = mode === 'up' ? tx('Hesap açın') : mode === 'code' ? tx('Ofisinize katılın') : mode === 'forgot' ? tx('Şifrenizi yenileyin') : tx('Tekrar hoş geldiniz');
  return (
    <View style={d.page}>
      <View style={d.brand}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id="authBg" cx="85%" cy="8%" r="120%" fx="85%" fy="8%">
              <Stop offset="0" stopColor="#0C2A6E" />
              <Stop offset="0.38" stopColor="#061230" />
              <Stop offset="0.75" stopColor="#02040A" />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#authBg)" />
        </Svg>
        <View style={d.top}>
          <Pressable onPress={() => void openSite()} accessibilityRole="link" accessibilityLabel={SITE_LABEL} style={d.logoRow}>
            <VMark width={30} id="authLogo" />
            <Text style={d.wordmark}>
              <Text style={{ color: '#EEF3FF' }}>Valen</Text>
              <Text style={{ color: '#3FE0FF' }}>CRM</Text>
            </Text>
          </Pressable>
          <Pressable onPress={() => void openSite()} accessibilityRole="link" hitSlop={8}>
            <Text style={d.back}>{tx('← {0}', { 0: SITE_LABEL })}</Text>
          </Pressable>
        </View>
        <View style={d.pitch}>
          <Text style={d.kicker}>{tx('Emlak ofisleri için CRM')}</Text>
          <Text style={d.h1}>{tx('Ofisinizin tüm işi tek ekranda.')}</Text>
          <Text style={d.lead}>{tx('Ofisinizin portföyü, müşterileri ve randevuları tek yerde.')}</Text>
          <View style={d.features}>
            {FEATURES.map((f) => (
              <View key={f.icon} style={d.feature}>
                <View style={d.featureIcon}>
                  <Icon name={f.icon} size={20} color="#3FE0FF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={d.featureTitle}>{tx(f.title)}</Text>
                  <Text style={d.featureText}>{tx(f.text)}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
        <View style={d.foot}>
          <Text style={d.footText}>© 2026 ValenCRM</Text>
          <Pressable onPress={() => Linking.openURL(KVKK_URL)} accessibilityRole="link"><Text style={d.footLink}>{tx('KVKK Aydınlatma Metni')}</Text></Pressable>
          <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} accessibilityRole="link"><Text style={d.footLink}>{tx('Gizlilik politikası')}</Text></Pressable>
        </View>
      </View>
      <ScrollView style={d.side} contentContainerStyle={d.sideInner} keyboardShouldPersistTaps="handled">
        <View style={d.card}>
          <Text style={d.h2}>{heading}</Text>
          <Text style={[ui.meta, { fontSize: 15, marginBottom: 22 }]}>{mode === 'up' ? tx('Yeni bir {0} hesabı oluşturun.', { 0: BRAND.appName }) : mode === 'code' ? tx('Ofis sahibinden aldığınız kodla katılın.') : tx('{0} hesabınızla devam edin.', { 0: BRAND.appName })}</Text>
          {children}
        </View>
      </ScrollView>
    </View>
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
  noAccount: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: -4, marginBottom: 14 },
});

const d = StyleSheet.create({
  page: { flex: 1, flexDirection: 'row', backgroundColor: '#02040A' },
  brand: { flex: 1.15, paddingHorizontal: 56, paddingVertical: 36, justifyContent: 'space-between', overflow: 'hidden', borderRightWidth: 1, borderRightColor: 'rgba(120,170,255,0.14)' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wordmark: { fontFamily: fonts.heavy, fontSize: 22, letterSpacing: -0.3 },
  back: { fontFamily: fonts.medium, fontSize: 15, color: '#9AA8C4' },
  pitch: { maxWidth: 560, paddingVertical: 40 },
  kicker: { alignSelf: 'flex-start', fontFamily: fonts.medium, fontSize: 13, color: '#B9D4FF', borderWidth: 1, borderColor: 'rgba(140,180,255,0.25)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, marginBottom: 18, overflow: 'hidden' },
  h1: { fontFamily: fonts.heavy, fontSize: 50, lineHeight: 54, letterSpacing: -1.4, color: '#EEF3FF', marginBottom: 16 },
  lead: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 27, color: '#C3CFE6', marginBottom: 34 },
  features: { gap: 18 },
  feature: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  featureIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(63,224,255,0.08)', borderWidth: 1, borderColor: 'rgba(63,224,255,0.22)' },
  featureTitle: { fontFamily: fonts.bold, fontSize: 16, color: '#EEF3FF', marginBottom: 2 },
  featureText: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: '#9AA8C4' },
  foot: { flexDirection: 'row', flexWrap: 'wrap', gap: 18, alignItems: 'center' },
  footText: { fontFamily: fonts.regular, fontSize: 13, color: '#7F8DB0' },
  footLink: { fontFamily: fonts.medium, fontSize: 13, color: '#9AA8C4', textDecorationLine: 'underline' },
  side: { flex: 1, backgroundColor: colors.background },
  sideInner: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 48, paddingVertical: 40 },
  card: { width: '100%', maxWidth: 440 },
  h2: { fontFamily: fonts.heavy, fontSize: 32, letterSpacing: -0.6, color: colors.ink, marginBottom: 6 },
});
