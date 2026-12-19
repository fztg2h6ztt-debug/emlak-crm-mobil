// Yönetici ekranının giriş kodu bölümleri: kurulum (kare kod ve anahtar), kod girişi ve kaldırma.
// Ekran yalnızca uygulama sahibine göründüğü için metinler Türkçedir.
import { useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';

import { Button, Card, Field, Section, confirmDelete, st as ui } from './ui';
import { QrCode } from './QrCode';
import { cleanCode, groupSecret, removeFactor, startEnroll, verifyCode, type Enrollment } from '../lib/mfa';

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Hesapta giriş kodu yokken: kurulum. Bitince onDone çağrılır. */
export function MfaSetup({ onDone }: { onDone: () => void }) {
  const [enr, setEnr] = useState<Enrollment | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const start = () => {
    setBusy(true);
    setMsg('');
    startEnroll()
      .then(setEnr)
      .catch((e) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };
  const verify = () => {
    if (!enr) return;
    setBusy(true);
    setMsg('');
    verifyCode(enr.factorId, code)
      .then(onDone)
      .catch((e) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };
  return (
    <Section title="Giriş kodu (iki adımlı doğrulama)">
      <Card>
        {!enr ? (
          <>
            <Text style={ui.body16}>
              Yönetici ekranı bütün ofislerin e-postalarını gösterir. Giriş kodu kurarsanız şifreniz ele geçse bile bu ekran telefonunuzdaki kod olmadan açılmaz.
            </Text>
            <Text style={[ui.meta, { marginTop: 8 }]}>
              Önce telefonunuza Google Authenticator ya da Microsoft Authenticator gibi bir doğrulama uygulaması kurun.
            </Text>
            <Button label={busy ? 'Bekleyin…' : 'Giriş kodunu kur'} kind="primary" onPress={start} disabled={busy} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
          </>
        ) : (
          <>
            <Text style={ui.body16}>1. Doğrulama uygulamasında “Ekle” ya da “+” deyip bu kare kodu okutun.</Text>
            <View style={{ alignItems: 'center', marginVertical: 12 }}>
              <QrCode value={enr.uri} size={220} label="Giriş kodu kurulum kare kodu" />
            </View>
            {Platform.OS !== 'web' ? (
              <Button small label="Doğrulama uygulamasında aç" onPress={() => Linking.openURL(enr.uri).catch(() => setMsg('Doğrulama uygulaması açılamadı; anahtarı elle yazın.'))} style={{ alignSelf: 'flex-start', marginBottom: 8 }} />
            ) : null}
            <Text style={ui.meta}>Kare kodu okutamıyorsanız bu anahtarı uygulamaya elle yazın:</Text>
            <Text style={[ui.bold, { fontSize: 16, marginTop: 4, letterSpacing: 1 }]} selectable>{groupSecret(enr.secret)}</Text>
            <Text style={[ui.meta, { marginTop: 8 }]}>
              Yedek: aynı kare kodu ikinci bir cihaza da okutun ya da anahtarı güvenli bir yere yazın. Bu ekran kapanınca anahtar bir daha gösterilmez.
            </Text>
            <Text style={[ui.body16, { marginTop: 12 }]}>2. Uygulamanın gösterdiği 6 haneli kodu yazın.</Text>
            <Field label="Kod" value={code} onChangeText={(v) => setCode(cleanCode(v))} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} placeholder="123456" />
            <Button label={busy ? 'Bekleyin…' : 'Kodu doğrula'} kind="primary" onPress={verify} disabled={busy || code.length !== 6} style={{ marginTop: 6, alignSelf: 'flex-start' }} />
          </>
        )}
        {msg ? <Text style={[ui.body16, { marginTop: 10 }]}>{msg}</Text> : null}
      </Card>
    </Section>
  );
}

/** Giriş kodu kurulu ama bu oturumda girilmemişken: kod sorar. */
export function MfaPrompt({ factorId, onDone }: { factorId: string; onDone: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const verify = () => {
    setBusy(true);
    setMsg('');
    verifyCode(factorId, code)
      .then(onDone)
      .catch((e) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };
  return (
    <Card>
      <Text style={ui.body16}>Yönetici ekranı için doğrulama uygulamanızdaki 6 haneli kodu yazın.</Text>
      <Field label="Kod" value={code} onChangeText={(v) => setCode(cleanCode(v))} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} placeholder="123456" onSubmitEditing={verify} />
      <Button label={busy ? 'Bekleyin…' : 'Doğrula'} kind="primary" onPress={verify} disabled={busy || code.length !== 6} style={{ marginTop: 6, alignSelf: 'flex-start' }} />
      {msg ? <Text style={[ui.body16, { marginTop: 10 }]}>{msg}</Text> : null}
      <Text style={[ui.meta, { marginTop: 10 }]}>
        Telefonunuzu kaybettiyseniz Supabase panelinde Authentication &gt; Users bölümünde hesabınızı açıp giriş kodunu (MFA) silebilirsiniz; sonra yeniden kurarsınız.
      </Text>
    </Card>
  );
}

/** Kod girilmiş oturumda: durum ve kaldırma. */
export function MfaOn({ factorId, onChange }: { factorId: string; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const remove = () =>
    confirmDelete('Giriş kodu kaldırılacak. Yönetici ekranı yeniden yalnızca şifreyle açılır.', () => {
      setBusy(true);
      setMsg('');
      removeFactor(factorId)
        .then(onChange)
        .catch((e) => setMsg(errText(e)))
        .finally(() => setBusy(false));
    }, 'Kaldır');
  return (
    <Section title="Giriş kodu (iki adımlı doğrulama)">
      <Card>
        <Text style={ui.body16}>Açık. Yönetici ekranı her yeni girişte doğrulama uygulamanızdaki kodu sorar.</Text>
        <Button small label={busy ? 'Bekleyin…' : 'Giriş kodunu kaldır'} kind="danger" onPress={remove} disabled={busy} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
        {msg ? <Text style={[ui.body16, { marginTop: 10 }]}>{msg}</Text> : null}
      </Card>
    </Section>
  );
}
