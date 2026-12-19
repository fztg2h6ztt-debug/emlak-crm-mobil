import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';

import { BRAND } from '../brand';
import { shareText } from '../components/contact';
import { exportCsv } from '../lib/download';
import { NetworkSettingsCard } from '../components/NetworkSettings';
import { PremiumLock, PremiumTag } from '../components/Premium';
import { signOutWarning } from '../lib/offline';
import { Button, Card, Field, IconButton, Pill, Screen, SearchSelect, Section, confirmDelete, st as ui } from '../components/ui';
import { LanguagePicker } from '../components/LanguagePicker';
import { showIntro } from '../lib/intro';
import { amIAdmin } from '../lib/admin';
import { ilList, useHomeIl } from '../lib/region';
import { useMarket } from '../lib/market';
import { FREE_UNTIL } from '../config';
import { LegalLinks } from '../components/LegalLinks';
import { SITE_LABEL, openSite } from '../lib/site';
import { AppPermissions } from '../components/AppPermissions';
import { fdate, telInput, today } from '../lib/format';
import { clientsCsv, listingsCsv } from '../lib/office';
import { FREE_LIMITS, canInvite, usage } from '../lib/plan';
import { FREE_PERIOD, SHOW_NETWORK, SHOW_PAID } from '../lib/storeRules';
import { useRates } from '../state/fx';
import { parseBackup, useStore } from '../state/Store';
import { colors, fonts } from '../theme';
import { tx } from '../lib/i18n';

export default function Settings() {
  const { state, dispatch, cloud, me, members, refreshMembers, newJoinCode, removeMember, signOut, deleteAccount, plan, logoUrl, setLogo, clearLogo, pending } = useStore();
  // Gönderilmemiş değişiklik varsa çıkıştan önce sorulur; çıkışta bu cihazdaki kopya silinir.
  const askSignOut = () => {
    const w = signOutWarning(pending);
    if (w) confirmDelete(w, () => { signOut(); }, tx('Yine de çık'));
    else signOut();
  };
  const market = useMarket();
  const { il: homeIl, setIl } = useHomeIl(state.listings.map((l) => l.city));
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
      setLogoMsg(tx('Logo kaydedildi.'));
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
        ? tx('Hesabınız ve ofisinizin tüm kayıtları (ilanlar, müşteriler, randevular, görevler, fotoğraflar) kalıcı olarak silinecek. Bu işlem geri alınamaz.')
        : me?.role === 'owner'
          ? tx('Hesabınız kalıcı olarak silinecek. Ofis sahipliği ekipteki en eski danışmana geçer; ofisin kayıtları kalır. Bu işlem geri alınamaz.')
          : tx('Hesabınız kalıcı olarak silinecek ve ofisten çıkarılacaksınız. Eklediğiniz kayıtlar ofiste kalır. Bu işlem geri alınamaz.'),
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

  // Yönetici bölümü yalnızca sunucu "evet" derse görünür; verinin kendisi de sunucuda korunur.
  const [admin, setAdmin] = useState(false);
  const meId = me?.userId;
  useEffect(() => {
    let live = true;
    if (cloud && meId) amIAdmin().then((v) => live && setAdmin(v));
    else setAdmin(false);
    return () => {
      live = false;
    };
  }, [cloud, meId]);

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
    if (!s) return setMsg(tx('Geçersiz yedek metni.'));
    // Ortak ofiste var olan kayıtlar silinmez, yalnızca yeniler eklenir.
    dispatch(cloud ? { type: 'merge', state: s } : { type: 'import', state: s });
    setBackup('');
    setMsg(tx('{0}: {1} ilan, {2} müşteri.', { 0: cloud ? 'Ofise eklendi' : 'Yedek yüklendi', 1: s.listings.length, 2: s.clients.length }));
  };
  const act = (f: () => Promise<void>) => () => {
    setTeamMsg('');
    f().catch((e) => setTeamMsg(e instanceof Error ? e.message : String(e)));
  };
  const invite = `${state.office.name} ofisinin ${BRAND.appName} uygulamasına katılmak için: uygulamada hesap açın, "Davet koduyla katıl"ı seçin ve şu kodu yazın: ${me?.joinCode ?? ''}`;

  return (
    <Screen title={tx('Ayarlar')} back>
      {admin ? (
        <Section title="Yönetici">
          <Card>
            <Text style={[ui.body16, { marginBottom: 12 }]}>Kayıtlı ofisler, e-postalar, kayıt ve son giriş tarihleri, ilan ve müşteri sayıları. Bu bölümü yalnızca siz görürsünüz.</Text>
            <Button small label="Yönetici ekranını aç" kind="primary" onPress={() => router.push('/yonetici')} style={{ alignSelf: 'flex-start' }} />
          </Card>
        </Section>
      ) : null}
      <Section title={tx('Dil ve bölge')}>
        <Card>
          <LanguagePicker />
          <SearchSelect label={tx('Çalıştığınız il')} options={ilList(market)} value={homeIl} onChange={(v) => v && setIl(v)} />
          <Text style={ui.meta}>{tx('Yeni ilanlar bu ille açılır; müşteri formunda bu ilin ilçeleri listelenir.')}</Text>
          <Button small label={tx('Tanıtımı yeniden izle')} onPress={showIntro} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
        </Card>
      </Section>

      <Card>
        <Field label={tx('Ofis adı')} value={office.name} onChangeText={edit('name')} editable={owner} />
        <Field label={tx('Ofis telefonu')} value={office.tel} onChangeText={(v) => edit('tel')(telInput(v))} keyboardType="phone-pad" editable={owner} />
        <Field label={tx('Adınız (danışman)')} value={office.agent} onChangeText={edit('agent')} />
        <Text style={[ui.meta, { marginBottom: 12 }]}>
          {owner ? tx('Bu bilgiler paylaşılan ilan metninin altına eklenir.') : tx('Ofis adını ve telefonunu yalnızca ofis sahibi değiştirebilir.')}
        </Text>
        <Button label={saved ? tx('Kaydedildi') : tx('Kaydet')} kind="primary" onPress={saveOffice} disabled={saved} />
      </Card>

      {/* Mağaza aboneliği kapalı telefonda üyelik ve fiyat yok (Apple 3.1.1, Play ödeme politikası); Premium ofis yalnızca logosunu yönetir. */}
      {!BRAND.demo && (SHOW_PAID || (cloud && owner && plan === 'premium')) && (
        <Section title={SHOW_PAID ? tx('Üyelik') : tx('Ofis logosu')}>
          <Card>
            {SHOW_PAID ? (
              <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <Text style={[ui.bold, { fontSize: 16 }]}>{plan === 'premium' ? tx('Premium') : tx('Ücretsiz sürüm')}</Text>
              {plan === 'premium' ? <PremiumTag /> : null}
            </View>
            <Text style={[ui.meta, { marginBottom: 12 }]}>
              {plan === 'premium'
                ? tx('Sınırsız kayıt, fırsat bildirimleri, ekip, logolu sunum ve raporlar açık.{0}', { 0: me?.planUntil ? ` Bitiş: ${me.planUntil.slice(0, 10)}.` : '' })
                : tx('{0}/{1} aktif portföy, {2}/{3} müşteri kullanılıyor.', { 0: used.listings, 1: FREE_LIMITS.listings, 2: used.clients, 3: FREE_LIMITS.clients })}
            </Text>
            <Button small label={plan === 'premium' ? tx('Üyelik ayrıntıları') : tx('Premium\'a geç')} kind={plan === 'premium' ? undefined : 'primary'} icon="star" onPress={() => router.push('/premium')} />
              </>
            ) : null}
            {cloud && owner && plan === 'premium' && (
              <>
                {SHOW_PAID ? <View style={[ui.sep, { marginVertical: 14 }]} /> : null}
                {SHOW_PAID ? <Text style={[ui.bold, { fontSize: 16, marginBottom: 4 }]}>{tx('Ofis logosu')}</Text> : null}
                <Text style={[ui.meta, { marginBottom: 10 }]}>{tx('Logolu portföy sunumunun üst köşesinde görünür. PNG ya da JPG, en çok 2 MB.')}</Text>
                {logoUrl ? <Image source={{ uri: logoUrl }} style={s.logo} resizeMode="contain" accessibilityLabel={tx('Ofis logosu')} /> : null}
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button small label={logoBusy ? tx('Yükleniyor…') : logoUrl ? tx('Logoyu değiştir') : tx('Logo yükle')} style={{ flex: 1 }} onPress={pickLogo} disabled={logoBusy} />
                  {logoUrl ? <Button small label={tx('Kaldır')} kind="danger" style={{ flex: 1 }} onPress={() => confirmDelete(tx('Ofis logosu kaldırılacak.'), () => { clearLogo().catch((e) => setLogoMsg(String(e))); }, 'Kaldır')} /> : null}
                </View>
                {logoMsg ? <Text style={[ui.meta, { marginTop: 8 }]}>{logoMsg}</Text> : null}
              </>
            )}
          </Card>
        </Section>
      )}

      {FREE_PERIOD && !BRAND.demo ? (
        <Card style={{ marginTop: 14 }}>
          <Text style={ui.meta}>{tx('Ofis ağı, logolu sunum, raporlar, ekip ve sınırsız kayıt dahil tüm özellikler {0} tarihine kadar herkese ücretsiz.', { 0: fdate(FREE_UNTIL.slice(0, 10)) })}</Text>
        </Card>
      ) : null}

      {cloud && me && !BRAND.demo && SHOW_NETWORK ? <NetworkSettingsCard /> : null}

      {cloud && me && (
        <Section title={tx('Ofis ve ekip')}>
          <Card>
            {/* Mağaza aboneliği kapalı telefonda satış yok (STORE_PREMIUM); davet kodu her ofiste görünür ki ekip eklenebilsin. */}
            {canInvite(plan) || !SHOW_PAID ? (
              <>
            <Text style={ui.meta}>{tx('Davet kodu')}</Text>
            <Text style={s.code} selectable>{me.joinCode}</Text>
            <Text style={[ui.meta, { marginBottom: 12 }]}>{tx('Danışmanlarınız uygulamada hesap açıp bu kodla ofise katılır.')}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button small label={tx('Kodu paylaş')} icon="share" style={{ flex: 1 }} onPress={() => shareText(invite)} />
              {owner && (
                <Button
                  small
                  label={tx('Yeni kod')}
                  style={{ flex: 1 }}
                  onPress={() => confirmDelete(tx('Eski kod geçersiz olur; yeni katılacaklar yeni kodu kullanır.'), act(newJoinCode), 'Yeni kod üret')}
                />
              )}
            </View>
              </>
            ) : (
              <PremiumLock compact title={tx('Ekibinizi ekleyin')} text={tx('Ücretsiz sürüm tek danışman içindir. Davet koduyla danışman eklemek ve görev atamak için Premium\'a geçin.')} />
            )}
            <View style={[ui.sep, { marginVertical: 14 }]} />
            <Text style={[ui.bold, { fontSize: 16, marginBottom: 4 }]}>{tx('Ekip (')}{members.length})</Text>
            {members.map((m) => (
              <View key={m.userId} style={s.member}>
                <Text style={[ui.body16, { flex: 1 }]} numberOfLines={1}>
                  {m.name || tx('İsimsiz')}
                  {m.userId === me.userId ? tx(' (siz)') : ''}
                </Text>
                {m.role === 'owner' ? <Pill label={tx('Sahip')} /> : null}
                {owner && m.userId !== me.userId && (
                  <IconButton name="close" label={tx('{0} adlı danışmanı çıkar', { 0: m.name })} onPress={() => confirmDelete(tx('{0} ofisten çıkarılacak.', { 0: m.name || 'Bu danışman' }), act(() => removeMember(m.userId)), 'Çıkar')} />
                )}
              </View>
            ))}
            {teamMsg ? <Text style={[ui.bold, { color: colors.brick, marginTop: 8 }]}>{teamMsg}</Text> : null}
            <View style={[ui.sep, { marginVertical: 14 }]} />
            <Text style={ui.meta}>{me.email} {tx('ile giriş yapıldı')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              <Button small label={tx('Çıkış yap')} onPress={askSignOut} />
              <Button small label={deleting ? tx('Siliniyor…') : tx('Hesabımı sil')} kind="danger" icon="trash" onPress={askDelete} disabled={deleting} />
            </View>
          </Card>
        </Section>
      )}

      <Section title={tx('Excel\'e aktar')}>
        <Card>
          <Text style={[ui.body16, { marginBottom: 12 }]}>{tx('Portföy ve müşteri listesini Excel\'de açılan bir tablo olarak alın; muhasebeye ya da ortağınıza göndermek için. Portföyde fiyatların güncel kurla TL, dolar ve euro karşılığı da yer alır.')}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button small label={tx('Portföy ({0})', { 0: state.listings.length })} icon="share" style={{ flex: 1 }} onPress={() => exportCsv(`portfoy-${today()}.csv`, listingsCsv(state.listings, rates))} disabled={!state.listings.length} />
            <Button small label={tx('Müşteriler ({0})', { 0: state.clients.length })} icon="share" style={{ flex: 1 }} onPress={() => exportCsv(`musteriler-${today()}.csv`, clientsCsv(state.clients))} disabled={!state.clients.length} />
          </View>
          <Button small label={tx('Excel\'den ilan yükle')} style={{ marginTop: 8 }} onPress={() => router.push('/ilan-yukle')} />
        </Card>
      </Section>

      <Section title={tx('Yedekleme')}>
        <Card>
          <Text style={[ui.body16, { marginBottom: 12 }]}>
            {cloud
              ? tx('Kayıtlar ofisin ortak veritabanında tutulur: {0} ilan, {1} müşteri, {2} randevu, {3} görev. Yine de ara sıra bir kopya alabilirsiniz.', { 0: state.listings.length, 1: state.clients.length, 2: state.appts.length, 3: state.tasks.length })
              : tx('Kayıtlar bu telefonda saklanır: {0} ilan, {1} müşteri, {2} randevu, {3} görev. Telefon değiştirirken yedeği kendinize gönderin, yeni telefonda buraya yapıştırın.', { 0: state.listings.length, 1: state.clients.length, 2: state.appts.length, 3: state.tasks.length })}
          </Text>
          <Button label={tx('Yedeği paylaş')} icon="share" onPress={() => shareText(JSON.stringify(state))} />
          <View style={{ height: 14 }} />
          <Field label={cloud ? tx('Yedek metnini ofise ekle') : tx('Yedek metnini yapıştırın')} value={backup} onChangeText={setBackup} multiline placeholder='{"office":…}' />
          <Button label={cloud ? tx('Ofise ekle') : tx('Yedeği yükle')} onPress={doImport} disabled={!backup.trim()} />
          {msg ? <Text style={[ui.bold, { marginTop: 10, color: msg.startsWith('Geçersiz') ? colors.brick : colors.ok }]}>{msg}</Text> : null}
        </Card>
      </Section>

      {!cloud && (
        <Section title={tx('Veriler')}>
          <Card style={{ gap: 10 }}>
            <Button label={tx('Örnek verileri yükle')} onPress={() => confirmDelete(tx('Mevcut kayıtların yerine örnek veriler gelecek.'), () => dispatch({ type: 'loadSample' }), 'Yükle')} />
            <Button label={tx('Tüm verileri sil')} kind="danger" icon="trash" onPress={() => confirmDelete(tx('Tüm ilan, müşteri, randevu ve görevler silinecek.'), () => dispatch({ type: 'clearAll' }))} />
          </Card>
        </Section>
      )}

      <AppPermissions />

      {BRAND.id ? null : (
        <Section title={tx('Web sitesi')}>
          <Card>
            <Text style={[ui.body16, { marginBottom: 12 }]}>{tx('ValenCRM hakkında bilgi, fiyatlar ve demo talebi web sitemizde.')}</Text>
            <Button small icon="globe" label={SITE_LABEL} kind="primary" onPress={() => void openSite()} style={{ alignSelf: 'flex-start' }} />
          </Card>
        </Section>
      )}
      <LegalLinks />
    </Screen>
  );
}

const s = {
  code: { fontFamily: fonts.heavy, fontSize: 36, letterSpacing: 6, color: colors.ink, marginVertical: 4 },
  logo: { width: 160, height: 64, marginBottom: 10, alignSelf: 'flex-start' as const },
  member: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8, minHeight: 44 },
};
