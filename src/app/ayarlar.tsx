import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Linking, Platform, Text, View } from 'react-native';

import { BRAND } from '../brand';
import { shareText } from '../components/contact';
import { NetworkSettingsCard } from '../components/NetworkSettings';
import { PremiumLock, PremiumTag } from '../components/Premium';
import { Button, Card, Field, IconButton, Pill, Screen, Section, confirmDelete, st as ui } from '../components/ui';
import { PRIVACY_URL } from '../config';
import { today } from '../lib/format';
import { clientsCsv, listingsCsv } from '../lib/office';
import { FREE_LIMITS, canInvite, usage } from '../lib/plan';
import { SHOW_NETWORK, SHOW_PAID } from '../lib/storeRules';
import { useRates } from '../state/fx';
import { parseBackup, useStore } from '../state/Store';
import { colors, fonts } from '../theme';

export default function Settings() {
  const { state, dispatch, cloud, me, members, refreshMembers, newJoinCode, removeMember, signOut, deleteAccount, plan, logoUrl, setLogo, clearLogo } = useStore();
  const [logoMsg, setLogoMsg] = useState('');
  const [logoBusy, setLogoBusy] = useState(false);
  const used = usage(state.listings, state.clients);
  const pickLogo = async () => {
    setLogoMsg('');
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (r.canceled || !r.assets[0]) return;
    setLogoBusy(true);
    try {
      await setLogo(r.assets[0].uri, r.assets[0].mimeType ?? undefined);
      setLogoMsg('Logo kaydedildi.');
    } catch (e) {
      setLogoMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setLogoBusy(false);
    }
  };
  const rates = useRates();
  const [office, setOffice] = useState(state.office);
  const [saved, setSaved] = useState(false);
  const [backup, setBackup] = useState('');
  const [msg, setMsg] = useState('');
  const [teamMsg, setTeamMsg] = useState('');
  const [deleting, setDeleting] = useState(false);
  const alone = me?.role === 'owner' && members.length <= 1;
  const askDelete = () =>
    confirmDelete(
      alone
        ? 'Hesabınız ve ofisinizin tüm kayıtları (ilanlar, müşteriler, randevular, görevler, fotoğraflar) kalıcı olarak silinecek. Bu işlem geri alınamaz.'
        : me?.role === 'owner'
          ? 'Hesabınız kalıcı olarak silinecek. Ofis sahipliği ekipteki en eski danışmana geçer; ofisin kayıtları kalır. Bu işlem geri alınamaz.'
          : 'Hesabınız kalıcı olarak silinecek ve ofisten çıkarılacaksınız. Eklediğiniz kayıtlar ofiste kalır. Bu işlem geri alınamaz.',
      () => {
        setDeleting(true);
        setTeamMsg('');
        deleteAccount().catch((e) => {
          setDeleting(false);
          setTeamMsg(e instanceof Error ? e.message : String(e));
        });
      },
      'Hesabı sil',
    );
  const owner = !cloud || me?.role === 'owner';

  useEffect(() => {
    if (cloud) refreshMembers().catch(() => {});
  }, [cloud, refreshMembers]);

  const edit = (k: keyof typeof office) => (v: string) => {
    setOffice({ ...office, [k]: v });
    setSaved(false);
  };
  const saveOffice = () => {
    dispatch({ type: 'setOffice', office: { name: office.name.trim() || BRAND.officeName, agent: office.agent.trim(), tel: office.tel.trim() } });
    setSaved(true);
  };
  const doImport = () => {
    const s = parseBackup(backup);
    if (!s) return setMsg('Geçersiz yedek metni.');
    // Ortak ofiste var olan kayıtlar silinmez, yalnızca yeniler eklenir.
    dispatch(cloud ? { type: 'merge', state: s } : { type: 'import', state: s });
    setBackup('');
    setMsg(`${cloud ? 'Ofise eklendi' : 'Yedek yüklendi'}: ${s.listings.length} ilan, ${s.clients.length} müşteri.`);
  };
  const act = (f: () => Promise<void>) => () => {
    setTeamMsg('');
    f().catch((e) => setTeamMsg(e instanceof Error ? e.message : String(e)));
  };
  const invite = `${state.office.name} ofisinin ${BRAND.appName} uygulamasına katılmak için: uygulamada hesap açın, "Davet koduyla katıl"ı seçin ve şu kodu yazın: ${me?.joinCode ?? ''}`;

  return (
    <Screen title="Ayarlar" back>
      <Card>
        <Field label="Ofis adı" value={office.name} onChangeText={edit('name')} editable={owner} />
        <Field label="Ofis telefonu" value={office.tel} onChangeText={edit('tel')} keyboardType="phone-pad" editable={owner} />
        <Field label="Adınız (danışman)" value={office.agent} onChangeText={edit('agent')} />
        <Text style={[ui.meta, { marginBottom: 12 }]}>
          {owner ? 'Bu bilgiler paylaşılan ilan metninin altına eklenir.' : 'Ofis adını ve telefonunu yalnızca ofis sahibi değiştirebilir.'}
        </Text>
        <Button label={saved ? 'Kaydedildi' : 'Kaydet'} kind="primary" onPress={saveOffice} disabled={saved} />
      </Card>

      {/* Telefon uygulamasında üyelik ve fiyat yok (Apple 3.1.1); Premium ofis yalnızca logosunu yönetir. */}
      {!BRAND.demo && (SHOW_PAID || (cloud && owner && plan === 'premium')) && (
        <Section title={SHOW_PAID ? 'Üyelik' : 'Ofis logosu'}>
          <Card>
            {SHOW_PAID ? (
              <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <Text style={[ui.bold, { fontSize: 16 }]}>{plan === 'premium' ? 'Premium' : 'Ücretsiz sürüm'}</Text>
              {plan === 'premium' ? <PremiumTag /> : null}
            </View>
            <Text style={[ui.meta, { marginBottom: 12 }]}>
              {plan === 'premium'
                ? `Sınırsız kayıt, fırsat bildirimleri, ekip, logolu sunum ve raporlar açık.${me?.planUntil ? ` Bitiş: ${me.planUntil.slice(0, 10)}.` : ''}`
                : `${used.listings}/${FREE_LIMITS.listings} aktif portföy, ${used.clients}/${FREE_LIMITS.clients} müşteri kullanılıyor.`}
            </Text>
            <Button small label={plan === 'premium' ? 'Üyelik ayrıntıları' : "Premium'a geç"} kind={plan === 'premium' ? undefined : 'primary'} icon="star" onPress={() => router.push('/premium')} />
              </>
            ) : null}
            {cloud && owner && plan === 'premium' && (
              <>
                {SHOW_PAID ? <View style={[ui.sep, { marginVertical: 14 }]} /> : null}
                {SHOW_PAID ? <Text style={[ui.bold, { fontSize: 16, marginBottom: 4 }]}>Ofis logosu</Text> : null}
                <Text style={[ui.meta, { marginBottom: 10 }]}>Logolu portföy sunumunun üst köşesinde görünür. PNG ya da JPG, en çok 2 MB.</Text>
                {logoUrl ? <Image source={{ uri: logoUrl }} style={s.logo} resizeMode="contain" accessibilityLabel="Ofis logosu" /> : null}
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button small label={logoBusy ? 'Yükleniyor…' : logoUrl ? 'Logoyu değiştir' : 'Logo yükle'} style={{ flex: 1 }} onPress={pickLogo} disabled={logoBusy} />
                  {logoUrl ? <Button small label="Kaldır" kind="danger" style={{ flex: 1 }} onPress={() => confirmDelete('Ofis logosu kaldırılacak.', () => { clearLogo().catch((e) => setLogoMsg(String(e))); }, 'Kaldır')} /> : null}
                </View>
                {logoMsg ? <Text style={[ui.meta, { marginTop: 8 }]}>{logoMsg}</Text> : null}
              </>
            )}
          </Card>
        </Section>
      )}

      {cloud && me && !BRAND.demo && SHOW_NETWORK ? <NetworkSettingsCard /> : null}

      {cloud && me && (
        <Section title="Ofis ve ekip">
          <Card>
            {canInvite(plan) ? (
              <>
            <Text style={ui.meta}>Davet kodu</Text>
            <Text style={s.code} selectable>{me.joinCode}</Text>
            <Text style={[ui.meta, { marginBottom: 12 }]}>Danışmanlarınız uygulamada hesap açıp bu kodla ofise katılır.</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button small label="Kodu paylaş" icon="share" style={{ flex: 1 }} onPress={() => shareText(invite)} />
              {owner && (
                <Button
                  small
                  label="Yeni kod"
                  style={{ flex: 1 }}
                  onPress={() => confirmDelete('Eski kod geçersiz olur; yeni katılacaklar yeni kodu kullanır.', act(newJoinCode), 'Yeni kod üret')}
                />
              )}
            </View>
              </>
            ) : (
              <PremiumLock compact title="Ekibinizi ekleyin" text="Ücretsiz sürüm tek danışman içindir. Davet koduyla danışman eklemek ve görev atamak için Premium'a geçin." />
            )}
            <View style={[ui.sep, { marginVertical: 14 }]} />
            <Text style={[ui.bold, { fontSize: 16, marginBottom: 4 }]}>Ekip ({members.length})</Text>
            {members.map((m) => (
              <View key={m.userId} style={s.member}>
                <Text style={[ui.body16, { flex: 1 }]} numberOfLines={1}>
                  {m.name || 'İsimsiz'}
                  {m.userId === me.userId ? ' (siz)' : ''}
                </Text>
                {m.role === 'owner' ? <Pill label="Sahip" /> : null}
                {owner && m.userId !== me.userId && (
                  <IconButton name="close" label={`${m.name} adlı danışmanı çıkar`} onPress={() => confirmDelete(`${m.name || 'Bu danışman'} ofisten çıkarılacak.`, act(() => removeMember(m.userId)), 'Çıkar')} />
                )}
              </View>
            ))}
            {teamMsg ? <Text style={[ui.bold, { color: colors.brick, marginTop: 8 }]}>{teamMsg}</Text> : null}
            <View style={[ui.sep, { marginVertical: 14 }]} />
            <Text style={ui.meta}>{me.email} ile giriş yapıldı</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              <Button small label="Çıkış yap" onPress={signOut} />
              <Button small label={deleting ? 'Siliniyor…' : 'Hesabımı sil'} kind="danger" icon="trash" onPress={askDelete} disabled={deleting} />
            </View>
          </Card>
        </Section>
      )}

      <Section title="Excel'e aktar">
        <Card>
          <Text style={[ui.body16, { marginBottom: 12 }]}>Portföy ve müşteri listesini Excel'de açılan bir tablo olarak alın; muhasebeye ya da ortağınıza göndermek için. Portföyde fiyatların güncel kurla TL, dolar ve euro karşılığı da yer alır.</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button small label={`Portföy (${state.listings.length})`} icon="share" style={{ flex: 1 }} onPress={() => exportCsv(`portfoy-${today()}.csv`, listingsCsv(state.listings, rates))} disabled={!state.listings.length} />
            <Button small label={`Müşteriler (${state.clients.length})`} icon="share" style={{ flex: 1 }} onPress={() => exportCsv(`musteriler-${today()}.csv`, clientsCsv(state.clients))} disabled={!state.clients.length} />
          </View>
        </Card>
      </Section>

      <Section title="Yedekleme">
        <Card>
          <Text style={[ui.body16, { marginBottom: 12 }]}>
            {cloud
              ? `Kayıtlar ofisin ortak veritabanında tutulur: ${state.listings.length} ilan, ${state.clients.length} müşteri, ${state.appts.length} randevu, ${state.tasks.length} görev. Yine de ara sıra bir kopya alabilirsiniz.`
              : `Kayıtlar bu telefonda saklanır: ${state.listings.length} ilan, ${state.clients.length} müşteri, ${state.appts.length} randevu, ${state.tasks.length} görev. Telefon değiştirirken yedeği kendinize gönderin, yeni telefonda buraya yapıştırın.`}
          </Text>
          <Button label="Yedeği paylaş" icon="share" onPress={() => shareText(JSON.stringify(state))} />
          <View style={{ height: 14 }} />
          <Field label={cloud ? 'Yedek metnini ofise ekle' : 'Yedek metnini yapıştırın'} value={backup} onChangeText={setBackup} multiline placeholder='{"office":…}' />
          <Button label={cloud ? 'Ofise ekle' : 'Yedeği yükle'} onPress={doImport} disabled={!backup.trim()} />
          {msg ? <Text style={[ui.bold, { marginTop: 10, color: msg.startsWith('Geçersiz') ? colors.brick : colors.ok }]}>{msg}</Text> : null}
        </Card>
      </Section>

      {!cloud && (
        <Section title="Veriler">
          <Card style={{ gap: 10 }}>
            <Button label="Örnek verileri yükle" onPress={() => confirmDelete('Mevcut kayıtların yerine örnek veriler gelecek.', () => dispatch({ type: 'loadSample' }), 'Yükle')} />
            <Button label="Tüm verileri sil" kind="danger" icon="trash" onPress={() => confirmDelete('Tüm ilan, müşteri, randevu ve görevler silinecek.', () => dispatch({ type: 'clearAll' }))} />
          </Card>
        </Section>
      )}

      <Button small label="Gizlilik politikası" onPress={() => Linking.openURL(PRIVACY_URL)} style={{ alignSelf: 'center', marginTop: 18 }} />
    </Screen>
  );
}

/** Web'de dosya olarak indirir; telefonda tabloyu paylaşım menüsüyle gönderir. */
function exportCsv(name: string, csv: string) {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  shareText(csv);
}

const s = {
  code: { fontFamily: fonts.heavy, fontSize: 36, letterSpacing: 6, color: colors.ink, marginVertical: 4 },
  logo: { width: 160, height: 64, marginBottom: 10, alignSelf: 'flex-start' as const },
  member: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8, minHeight: 44 },
};
