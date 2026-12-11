import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { BRAND } from '../../brand';

import { ApptRow, FollowRow, MatchRow, TaskRow } from '../../components/rows';
import { Button, Card, Empty, IconButton, Section, Screen, st as ui } from '../../components/ui';
import { DAYS, MONTHS, ago, fdate, moneyTotals, today } from '../../lib/format';
import { topMatches } from '../../lib/match';
import { authExpiring, authLeftText, commissionSummary, followUps } from '../../lib/office';
import { useStore } from '../../state/Store';
import { colors, fonts } from '../../theme';

export default function Panel() {
  const { state, syncError, retrySync } = useStore();
  const t = today();
  const active = state.listings.filter((l) => l.status === 'Aktif');
  const todays = state.appts.filter((a) => a.date === t).sort((a, b) => a.time.localeCompare(b.time));
  const open = state.tasks.filter((x) => !x.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const urgent = open.filter((x) => x.due && x.due <= t).length;
  const late = open.filter((x) => x.due && x.due < t).length;
  const hot = state.clients.filter((c) => c.heat === 'Sıcak').length;
  const value = moneyTotals(active.filter((l) => l.deal === 'Satılık'));
  const best = topMatches(state.clients, state.listings);
  const calls = followUps(state.clients, t);
  const expiring = authExpiring(state.listings, t);
  const com = commissionSummary(state.listings, t);
  // Küçük telefonlarda (360 px ve altı) üç düğmeye yer açmak için artı simgesi kalkar.
  const width = useWindowDimensions().width;
  const narrow = width < 400;
  const tiny = width < 340;
  const act = narrow ? { flex: 1, paddingHorizontal: 6 } : { flex: 1 };
  const d = new Date();
  const pending = todays.filter((a) => !a.done).length;

  return (
    <Screen
      title={pending || urgent ? `Bugün ${pending} randevu, ${urgent} acil iş` : 'Bugün sakin bir gün'}
      subtitle={`${state.office.name} · ${d.getDate()} ${MONTHS[d.getMonth()]}, ${DAYS[d.getDay()]}`}
      right={<IconButton name="gear" label="Ayarlar" color={colors.ink} onPress={() => router.push('/ayarlar')} />}
    >
      {BRAND.logo ? (
        <View style={s.brand}>
          <Image source={BRAND.logo} style={s.logo} resizeMode="contain" accessibilityLabel={BRAND.appName} />
          {BRAND.demo ? <Text style={[ui.meta, { textAlign: 'center' }]}>Deneme sürümü: kayıtlar örnektir, değişiklikler yalnızca bu telefonda kalır.</Text> : null}
        </View>
      ) : null}

      <View style={s.actions}>
        <Button label={narrow ? '+ Portföy' : 'Portföy'} icon={narrow ? undefined : 'plus'} kind="primary" small={tiny} style={act} onPress={() => router.push('/ilan-formu')} />
        <Button label={narrow ? '+ Müşteri' : 'Müşteri'} icon={narrow ? undefined : 'plus'} small={tiny} style={act} onPress={() => router.push('/musteri-formu')} />
        <Button label={narrow ? '+ Randevu' : 'Randevu'} icon={narrow ? undefined : 'plus'} small={tiny} style={act} onPress={() => router.push('/randevu')} />
      </View>

      {syncError ? (
        <Card style={s.warn}>
          <Text style={[ui.body16, { fontSize: 15, color: colors.warn }]}>{syncError}</Text>
          <Button small label="Tekrar dene" onPress={retrySync} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
        </Card>
      ) : null}

      <View style={s.kpis}>
        <Kpi n={active.length} label={`Aktif portföy / ${state.listings.length}`} onPress={() => router.push('/portfoy')} />
        <Kpi n={state.clients.length} label={`Müşteri, ${hot} sıcak`} onPress={() => router.push('/musteriler')} />
        <Kpi n={best.length} label="Güçlü eşleşme" hot onPress={() => router.push('/eslesme')} />
        <Kpi n={open.length} label={late ? `Açık görev, ${late} gecikmiş` : 'Açık görev'} hot={late > 0} onPress={() => router.push('/gorevler')} />
      </View>
      <Card style={{ marginTop: 10 }}>
        <Text style={s.value}>{value}</Text>
        <Text style={ui.meta}>Aktif satılık portföy değeri</Text>
      </Card>
      {com.monthCount || com.unpaidCount ? (
        <View style={[s.kpis, { marginTop: 10 }]}>
          <View style={s.kpi}>
            <Text style={s.value}>{com.month || '0'}</Text>
            <Text style={ui.meta}>{`Bu ay komisyon, ${com.monthCount} kapanış`}</Text>
          </View>
          <Pressable
            style={({ pressed }) => [s.kpi, pressed && ui.pressed]}
            accessibilityRole="button"
            onPress={() => com.unpaidList[0] && router.push(`/portfoy/${com.unpaidList[0].id}`)}
          >
            <Text style={[s.value, com.unpaidCount ? { color: colors.brick } : null]}>{com.unpaid || '0'}</Text>
            <Text style={ui.meta}>{com.unpaidCount ? `Tahsil edilmemiş, ${com.unpaidCount} iş` : 'Tahsil edilmemiş komisyon yok'}</Text>
          </Pressable>
        </View>
      ) : null}

      <Section title="Bugünün programı" right={<Button small label="Takvim" onPress={() => router.push('/takvim')} />}>
        <Card>{todays.length ? todays.map((a) => <ApptRow key={a.id} a={a} />) : <Empty text="Bugün randevu yok." />}</Card>
      </Section>

      {calls.length > 0 && (
        <Section title={`Aranacak müşteriler (${calls.length})`} right={calls.length > 5 ? <Button small label="Tümü" onPress={() => router.push({ pathname: '/musteriler', params: { takip: '1' } })} /> : undefined}>
          <Card style={{ paddingVertical: 4 }}>{calls.slice(0, 5).map((f) => <FollowRow key={f.client.id} f={f} />)}</Card>
        </Section>
      )}

      {expiring.length > 0 && (
        <Section title={`Yetkisi bitiyor (${expiring.length})`}>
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

      <Section title="Önerilen eşleşmeler" right={<Button small label="Tümü" onPress={() => router.push('/eslesme')} />}>
        <Card style={{ paddingVertical: 4 }}>{best.length ? best.map((m) => <MatchRow key={m.client.id + m.listing.id} m={m} side="both" />) : <Empty text="Eşleşme bulunamadı." />}</Card>
      </Section>

      <Section title="Görevler">
        <Card style={{ paddingVertical: 4 }}>{open.length ? open.slice(0, 5).map((x) => <TaskRow key={x.id} t={x} />) : <Empty text="Açık görev yok." />}</Card>
      </Section>

      <Section title="Son hareketler">
        <Card style={{ paddingVertical: 4 }}>
          {state.log.slice(0, 6).map((x, i) => (
            <View key={x.t + ':' + i} style={s.log}>
              <Text style={[ui.body16, { flex: 1, fontSize: 15 }]}>{x.text}</Text>
              <Text style={ui.meta}>{x.by ? `${x.by} · ` : ''}{ago(x.t)}</Text>
            </View>
          ))}
          {!state.log.length && <Empty text="Henüz hareket yok." />}
        </Card>
      </Section>

      {state.sample && <Text style={[ui.meta, { marginTop: 18 }]}>Örnek verilerle açıldı. Ayarlar'dan silip kendi kayıtlarınızla başlayabilirsiniz.</Text>}
    </Screen>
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

const s = StyleSheet.create({
  brand: { alignItems: 'center', gap: 6, marginBottom: 10 },
  logo: { width: 200, height: 98 },
  warn: { backgroundColor: colors.warnBg, borderColor: colors.warnBg, marginBottom: 12 },
  actions: { flexDirection: 'row', gap: 8, marginBottom: 14, marginTop: 6 },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpi: { flexBasis: '47%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.line, padding: 14 },
  kpiN: { fontFamily: fonts.heavy, fontSize: 32, lineHeight: 36, letterSpacing: -0.6, color: colors.ink, fontVariant: ['tabular-nums'] },
  value: { fontFamily: fonts.heavy, fontSize: 24, letterSpacing: -0.4, color: colors.ink },
  log: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
});
