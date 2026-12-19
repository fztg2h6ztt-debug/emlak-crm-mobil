import { router } from 'expo-router';
import { NetworkShareAsk } from '../../components/ShareAllNetwork';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { BRAND } from '../../brand';
import { Icon, type IconName } from '../../components/Icon';

import { ApptRow, FollowRow, MatchRow, TaskRow } from '../../components/rows';
import { PremiumLock, PremiumTag } from '../../components/Premium';
import { SahibindenAccount } from '../../components/SahibindenAccount';
import { whatsapp } from '../../components/contact';
import { Button, Card, Empty, IconButton, Section, Screen, st as ui } from '../../components/ui';
import { DAYS, MONTHS, ago, fdate, moneyTotals, today } from '../../lib/format';
import { topMatches } from '../../lib/match';
import { myTasks } from '../../lib/tasks';
import { authExpiring, authLeftText, commissionSummary, followUps } from '../../lib/office';
import { alertWhy, offerText } from '../../lib/alerts';
import { reportsDue } from '../../lib/ownerReport';
import { canUse } from '../../lib/plan';
import { SHOW_NETWORK, SHOW_PAID } from '../../lib/storeRules';
import { SITE_LABEL, openSite } from '../../lib/site';
import { markAlert, useAlerts } from '../../state/alerts';
import { useStore } from '../../state/Store';
import { useNetwork } from '../../state/network';
import { colors, fonts } from '../../theme';
import { tx, useLang } from '../../lib/i18n';

export default function Panel() {
  const { state, syncError, retrySync, me, plan, dispatch } = useStore();
  const premium = plan === 'premium';
  // Sesli asistan şimdilik yalnız Türkçe konuşmayı anlıyor.
  const lang = useLang();
  const { alerts, fresh } = useAlerts();
  const t = today();
  const active = state.listings.filter((l) => l.status === 'Aktif');
  const todays = state.appts.filter((a) => a.date === t).sort((a, b) => a.time.localeCompare(b.time));
  const open = myTasks(state.tasks, me?.userId).filter((x) => !x.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const urgent = open.filter((x) => x.due && x.due <= t).length;
  const late = open.filter((x) => x.due && x.due < t).length;
  const hot = state.clients.filter((c) => c.heat === 'Sıcak').length;
  const value = moneyTotals(active.filter((l) => l.deal === 'Satılık'));
  const best = topMatches(state.clients, state.listings);
  const calls = followUps(state.clients, t);
  const expiring = authExpiring(state.listings, t);
  const com = commissionSummary(state.listings, t);
  const d = new Date();
  const pending = todays.filter((a) => !a.done).length;

  return (
    <Screen
      title={pending || urgent ? tx('Bugün {0} randevu, {1} acil iş', { 0: pending, 1: urgent }) : tx('Bugün sakin bir gün')}
      subtitle={`${state.office.name} · ${d.getDate()} ${tx(MONTHS[d.getMonth()])}, ${tx(DAYS[d.getDay()])}`}
      right={
        <>
          {SHOW_PAID || premium ? <IconButton name="chart" label={tx('Raporlar')} color={colors.ink} onPress={() => router.push('/raporlar')} /> : null}
          <Button small icon="gear" label={tx('Ayarlar')} onPress={() => router.push('/ayarlar')} />
        </>
      }
    >
      {BRAND.logo ? (
        <View style={s.brand}>
          <Image source={BRAND.logo} style={s.logo} resizeMode="contain" accessibilityLabel={BRAND.appName} />
          {BRAND.demo ? <Text style={[ui.meta, { textAlign: 'center' }]}>{tx('Deneme sürümü: kayıtlar örnektir, değişiklikler yalnızca bu telefonda kalır.')}</Text> : null}
        </View>
      ) : null}

      {/* Üst sekmeler: alt çubuğa eklenmeyen araçlar burada. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.topTabs} style={{ marginBottom: 12 }}>
        {/* ValenCRM web sitesi; firmaya özel sürümlerde (Mostar) yok. */}
        {BRAND.id ? null : <TopTab icon="globe" label={SITE_LABEL} onPress={() => void openSite()} />}
        {lang === 'tr' ? <TopTab icon="mic" label="Asistan" onPress={() => router.push('/asistan')} /> : null}
        <TopTab icon="star" label={tx('Eşleşme')} onPress={() => router.push('/eslesme')} />
        <TopTab icon="map" label={tx('Harita')} onPress={() => router.push('/harita')} />
        <TopTab icon="doc" label={tx('Sözleşmeler')} onPress={() => router.push('/sozlesmeler')} />
        <TopTab icon="pin" label={tx('Tapu')} onPress={() => router.push('/tapu')} />
        <TopTab icon="calc" label={tx('Hesapla')} onPress={() => router.push('/hesapla')} />
        <TopTab icon="edit" label={tx('Çizim')} onPress={() => router.push('/cizim')} />
        {BRAND.demo || !SHOW_NETWORK ? null : <TopTab icon="link" label={tx('Ofis ağı')} onPress={() => router.push('/ag')} />}
        <TopTab icon="qr" label={tx('Uygulamayı paylaş')} onPress={() => router.push('/paylas')} />
      </ScrollView>

      <View style={s.actions}>
        <QuickAdd icon="home" label={tx('Portföy')} primary onPress={() => router.push('/ilan-formu')} />
        <QuickAdd icon="users" label={tx('Müşteri')} onPress={() => router.push('/musteri-formu')} />
        <QuickAdd icon="cal" label={tx('Randevu')} onPress={() => router.push('/randevu')} />
      </View>

      <NetworkShareAsk />

      {syncError ? (
        <Card style={s.warn}>
          <Text style={[ui.body16, { fontSize: 15, color: colors.warn }]}>{syncError}</Text>
          <Button small label={tx('Tekrar dene')} onPress={retrySync} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
        </Card>
      ) : null}

      {premium && alerts.length > 0 ? (
        <Section title={fresh ? tx('Fırsat bildirimleri ({0} yeni)', { 0: fresh }) : tx('Fırsat bildirimleri')} right={<Button small label={tx('Tümü')} onPress={() => router.push('/firsatlar')} />}>
          <Card style={{ paddingVertical: 4 }}>
            {alerts.slice(0, 3).map((a) => (
              <View key={a.id} style={s.log}>
                <Pressable style={{ flex: 1 }} onPress={() => router.push('/firsatlar')} accessibilityRole="button">
                  <Text style={[ui.bold, { fontSize: 15 }]} numberOfLines={1}>{a.client.name} → {a.listing.title}</Text>
                  <Text style={[ui.meta, a.quietDays >= 60 && { color: colors.brick }]} numberOfLines={1}>{a.deal ? tx('Fırsat fiyat · ') : ''}{alertWhy(a)}</Text>
                </Pressable>
                {a.client.tel ? (
                  <IconButton
                    name="chat"
                    label={tx('{0} adlı müşteriye WhatsApp\'tan sun', { 0: a.client.name })}
                    color={colors.ink}
                    onPress={() => {
                      whatsapp(a.client.tel, offerText(a, state.office));
                      markAlert(a.id, 'sent');
                      dispatch({ type: 'offerSent', clientName: a.client.name, listingTitle: a.listing.title });
                    }}
                  />
                ) : null}
              </View>
            ))}
          </Card>
        </Section>
      ) : !premium && alerts.length > 0 ? (
        <View style={{ marginBottom: 12 }}>
          <PremiumLock compact title={tx('{0} müşterinize uygun yeni portföy var', { 0: alerts.length })} text={tx('Kime sunacağınızı görmek için Premium')} />
        </View>
      ) : null}

      <View style={s.kpis}>
        <Kpi n={active.length} label={tx('Aktif portföy / {0}', { 0: state.listings.length })} onPress={() => router.push('/portfoy')} />
        <Kpi n={state.clients.length} label={tx('Müşteri, {0} sıcak', { 0: hot })} onPress={() => router.push('/musteriler')} />
        <Kpi n={best.length} label={tx('Güçlü eşleşme')} hot onPress={() => router.push('/eslesme')} />
        <Kpi n={open.length} label={late ? tx('Açık görev, {0} gecikmiş', { 0: late }) : tx('Açık görev')} hot={late > 0} onPress={() => router.push('/gorevler')} />
        {BRAND.demo || !SHOW_NETWORK || !me ? null : <NetworkKpi />}
      </View>
      <Card style={{ marginTop: 10 }}>
        <Text style={s.value}>{value}</Text>
        <Text style={ui.meta}>{tx('Aktif satılık portföy değeri')}</Text>
      </Card>
      {com.monthCount || com.unpaidCount ? (
        <View style={[s.kpis, { marginTop: 10 }]}>
          <View style={s.kpi}>
            <Text style={s.value}>{com.month || '0'}</Text>
            <Text style={ui.meta}>{tx('Bu ay komisyon, {0} kapanış', { 0: com.monthCount })}</Text>
          </View>
          <Pressable
            style={({ pressed }) => [s.kpi, pressed && ui.pressed]}
            accessibilityRole="button"
            onPress={() => com.unpaidList[0] && router.push(`/portfoy/${com.unpaidList[0].id}`)}
          >
            <Text style={[s.value, com.unpaidCount ? { color: colors.brick } : null]}>{com.unpaid || '0'}</Text>
            <Text style={ui.meta}>{com.unpaidCount ? tx('Tahsil edilmemiş, {0} iş', { 0: com.unpaidCount }) : tx('Tahsil edilmemiş komisyon yok')}</Text>
          </Pressable>
        </View>
      ) : null}

      <Section title={tx('Bugünün programı')} right={<Button small label={tx('Takvim')} onPress={() => router.push('/takvim')} />}>
        <Card>{todays.length ? todays.map((a) => <ApptRow key={a.id} a={a} />) : <Empty text={tx('Bugün randevu yok.')} />}</Card>
      </Section>

      {calls.length > 0 && (
        <Section title={tx('Aranacak müşteriler ({0})', { 0: calls.length })} right={calls.length > 5 ? <Button small label={tx('Tümü')} onPress={() => router.push({ pathname: '/musteriler', params: { takip: '1' } })} /> : undefined}>
          <Card style={{ paddingVertical: 4 }}>{calls.slice(0, 5).map((f) => <FollowRow key={f.client.id} f={f} />)}</Card>
        </Section>
      )}

      {expiring.length > 0 && (
        <Section title={tx('Yetkisi bitiyor ({0})', { 0: expiring.length })}>
          <Card style={{ paddingVertical: 4 }}>
            {expiring.slice(0, 5).map(({ listing: l, left }) => (
              <Pressable key={l.id} onPress={() => router.push(`/portfoy/${l.id}`)} style={({ pressed }) => [s.log, pressed && ui.pressed]} accessibilityRole="button">
                <View style={{ flex: 1 }}>
                  <Text style={[ui.bold, { fontSize: 15 }]} numberOfLines={1}>{l.title}</Text>
                  <Text style={ui.meta}>{[l.owner, `${fdate(l.authUntil)} bitiş`].filter(Boolean).join(' · ')}</Text>
                </View>
                <Text style={[ui.meta, { color: left < 0 ? colors.brick : colors.warn }]}>{authLeftText(left)}</Text>
              </Pressable>
            ))}
          </Card>
        </Section>
      )}

      {canUse('owner', plan) && reportsDue(state.listings).length > 0 && (
        <Section title={tx('Mal sahibine rapor zamanı ({0})', { 0: reportsDue(state.listings).length })}>
          <Card style={{ paddingVertical: 4 }}>
            {reportsDue(state.listings).slice(0, 5).map((l) => (
              <Pressable key={l.id} onPress={() => router.push(`/rapor/${l.id}`)} style={({ pressed }) => [s.log, pressed && ui.pressed]} accessibilityRole="button">
                <View style={{ flex: 1 }}>
                  <Text style={[ui.bold, { fontSize: 15 }]} numberOfLines={1}>{l.title}</Text>
                  <Text style={ui.meta}>{[l.owner, l.reportSent ? `son rapor ${fdate(l.reportSent)}` : 'henüz rapor gönderilmedi'].filter(Boolean).join(' · ')}</Text>
                </View>
                <Text style={[ui.meta, { color: colors.brick }]}>{tx('Gönder')}</Text>
              </Pressable>
            ))}
          </Card>
        </Section>
      )}

      <Section title={tx('Önerilen eşleşmeler')} right={<Button small label={tx('Tümü')} onPress={() => router.push('/eslesme')} />}>
        <Card style={{ paddingVertical: 4 }}>{best.length ? best.map((m) => <MatchRow key={m.client.id + m.listing.id} m={m} side="both" />) : <Empty text={tx('Eşleşme bulunamadı.')} />}</Card>
      </Section>

      <Section title={tx('Görevler')}>
        <Card style={{ paddingVertical: 4 }}>{open.length ? open.slice(0, 5).map((x) => <TaskRow key={x.id} t={x} />) : <Empty text={tx('Açık görev yok.')} />}</Card>
      </Section>

      <Section title={tx('sahibinden hesabım')}>
        <SahibindenAccount />
      </Section>

      <Section title={tx('Son hareketler')}>
        <Card style={{ paddingVertical: 4 }}>
          {state.log.slice(0, 6).map((x, i) => (
            <View key={x.t + ':' + i} style={s.log}>
              <Text style={[ui.body16, { flex: 1, fontSize: 15 }]}>{x.text}</Text>
              <Text style={ui.meta}>{x.by ? `${x.by} · ` : ''}{ago(x.t)}</Text>
            </View>
          ))}
          {!state.log.length && <Empty text={tx('Henüz hareket yok.')} />}
        </Card>
      </Section>

      {state.sample && <Text style={[ui.meta, { marginTop: 18 }]}>{tx('Örnek verilerle açıldı. Ayarlar\'dan silip kendi kayıtlarınızla başlayabilirsiniz.')}</Text>}
    </Screen>
  );
}

/** Diğer ofislerin ofis ağında paylaştığı ilan sayısı; dokununca Portföy > Bana paylaşılan açılır. */
function NetworkKpi() {
  const net = useNetwork();
  if (!net.allowed) return null;
  const n = net.listings.length;
  const label = net.settings && !net.settings.optin ? tx('Ofis ağı paylaşılan ilanlar (katılmadınız)') : tx('Ofis ağı paylaşılan ilanlar');
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/portfoy', params: { sekme: 'paylasilan', t: String(Date.now()) } })}
      style={({ pressed }) => [s.kpi, { flexBasis: '100%' }, pressed && ui.pressed]}
      accessibilityRole="button"
    >
      <Text style={s.kpiN}>{net.loading && !n ? '…' : n}</Text>
      <Text style={ui.meta}>{label}</Text>
    </Pressable>
  );
}

function Kpi({ n, label, hot, onPress }: { n: number; label: string; hot?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.kpi, pressed && ui.pressed]} accessibilityRole="button">
      <Text style={[s.kpiN, hot && { color: colors.brick }]}>{n}</Text>
      <Text style={ui.meta}>{label}</Text>
    </Pressable>
  );
}

/**
 * Üstteki hızlı ekleme düğmeleri: simge üstte, kısa yazı altta. En dar telefonda ve büyük
 * yazı ayarında da üçü tek satıra sığsın diye yazı düğmeden taşmaz, gerekirse küçülür.
 */
function QuickAdd({ icon, label, primary, onPress }: { icon: IconName; label: string; primary?: boolean; onPress: () => void }) {
  const fg = primary ? '#fff' : colors.ink;
  // Safari'de yazı büyütülünce ya da ekran yakınlaştırılınca sayfa daralır; yazı da küçülür.
  const w = useWindowDimensions().width;
  const fontSize = w < 300 ? 12 : w < 360 ? 13 : 14;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={tx('{0} ekle', { 0: label })}
      style={({ pressed }) => [s.quick, primary && s.quickP, pressed && ui.pressed]}
    >
      <View style={s.quickIcon}>
        <Icon name={icon} size={20} color={fg} />
        <View style={[s.plus, primary && { backgroundColor: '#fff' }]}>
          <Icon name="plus" size={10} strokeWidth={3} color={primary ? colors.brick : '#fff'} />
        </View>
      </View>
      <Text style={[s.quickText, { color: fg, fontSize }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  topTabs: { gap: 8, paddingRight: 4 },
  topTab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, minHeight: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  topTabText: { fontFamily: fonts.medium, fontSize: 14, color: colors.ink },
  brand: { alignItems: 'center', gap: 6, marginBottom: 10 },
  logo: { width: 200, height: 98 },
  warn: { backgroundColor: colors.warnBg, borderColor: colors.warnBg, marginBottom: 12 },
  actions: { flexDirection: 'row', gap: 6, marginBottom: 14, marginTop: 6, width: '100%' },
  quick: { flex: 1, flexBasis: 0, minWidth: 0, minHeight: 62, paddingVertical: 8, paddingHorizontal: 2, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', gap: 4 },
  quickP: { backgroundColor: colors.brick, borderColor: colors.brick },
  quickIcon: { width: 26, height: 22, alignItems: 'center', justifyContent: 'center' },
  plus: { position: 'absolute', right: -2, top: -3, width: 14, height: 14, borderRadius: 7, backgroundColor: colors.brick, alignItems: 'center', justifyContent: 'center' },
  quickText: { fontFamily: fonts.bold, fontSize: 14, maxWidth: '100%' },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpi: { flexBasis: '47%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.line, padding: 14 },
  kpiN: { fontFamily: fonts.heavy, fontSize: 32, lineHeight: 36, letterSpacing: -0.6, color: colors.ink, fontVariant: ['tabular-nums'] },
  value: { fontFamily: fonts.heavy, fontSize: 24, letterSpacing: -0.4, color: colors.ink },
  log: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
});

function TopTab({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.topTab, pressed && { opacity: 0.7 }]}>
      <Icon name={icon} size={18} color={colors.brick} />
      <Text style={s.topTabText}>{label}</Text>
    </Pressable>
  );
}
