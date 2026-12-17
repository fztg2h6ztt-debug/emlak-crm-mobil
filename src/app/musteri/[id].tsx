import { router, useLocalSearchParams } from 'expo-router';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { call, whatsapp } from '../../components/contact';
import { ClientNotes } from '../../components/ClientNotes';
import { NetworkMatches } from '../../components/NetworkMatches';
import { MatchRow } from '../../components/rows';
import { Button, Card, Empty, IconButton, Pill, Screen, Section, confirmDelete, st as ui } from '../../components/ui';
import { budget, fdate, today } from '../../lib/format';
import { matchesForClient } from '../../lib/match';
import { shownListings } from '../../lib/office';
import { listingShareText, sahibindenSearch } from '../../lib/share';
import { SHOW_NETWORK } from '../../lib/storeRules';
import { useStore } from '../../state/Store';
import { colors } from '../../theme';
import { tx } from '../../lib/i18n';
import { useHomeIl } from '../../lib/region';

export default function ClientDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, dispatch, cloud, me } = useStore();
  const c = state.clients.find((x) => x.id === id);
  const { il: homeIl } = useHomeIl(state.listings.map((l) => l.city));
  if (!c) return <Screen title={tx('Müşteri bulunamadı')} back><Empty text={tx('Bu kayıt silinmiş olabilir.')} /></Screen>;

  const matches = matchesForClient(c, state.listings);
  const sb = sahibindenSearch(c, homeIl);
  const shown = shownListings(c.id, state.appts);
  const shownOn = new Map(shown.map((x) => [x.listingId, x.date]));
  const sendTo = (listingId: string) => {
    const l = state.listings.find((x) => x.id === listingId);
    if (l && c.tel) whatsapp(c.tel, `Merhaba ${c.name.split(' ')[0]}, size uygun olabilecek bir ilan:\n\n${listingShareText(l, state.office)}`);
  };
  const appts = state.appts.filter((a) => a.clientId === c.id).sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  const facts: [string, string][] = [
    ['Tür', c.kind], ['Aradığı', [c.type, c.rooms].filter(Boolean).join(' ')], ['İlçe', c.district], ['Bütçe', budget(c.budMin, c.budMax, c.currency)],
    ['Son görüşme', c.last === today() ? 'Bugün' : fdate(c.last)], ['Kayıt', fdate(c.created)],
  ];
  const remove = () =>
    confirmDelete(tx('"{0}" silinecek. Randevuları kalır, yalnızca müşteriyle bağlantıları kalkar.', { 0: c.name }), () => {
      dispatch({ type: 'deleteClient', id: c.id });
      router.dismissTo('/musteriler');
    });

  return (
    <Screen
      title={c.name}
      back
      right={
        <View style={{ flexDirection: 'row' }}>
          <IconButton name="trash" label={tx('Sil')} color={colors.brick} onPress={remove} />
          <IconButton name="edit" label={tx('Düzenle')} color={colors.ink} onPress={() => router.push({ pathname: '/musteri-formu', params: { id: c.id } })} />
        </View>
      }
      footer={
        <>
          <Button label={tx('Görüşüldü')} icon="check" style={{ flex: 1 }} onPress={() => dispatch({ type: 'called', id: c.id })} disabled={c.last === today()} />
          <Button label={tx('Randevu')} icon="cal" kind="primary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/randevu', params: { clientId: c.id } })} />
        </>
      }
    >
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
        <Pill label={c.heat} />
        <Pill label={c.kind} />
      </View>
      {c.tel ? (
        <Card style={{ marginTop: 14 }}>
          <Text style={[ui.bold, { fontSize: 18 }]} selectable>{c.tel}</Text>
          <View style={s.row}>
            <Button small label={tx('Ara')} icon="phone" style={{ flex: 1 }} onPress={() => call(c.tel)} />
            <Button small label={tx('WhatsApp')} icon="chat" style={{ flex: 1 }} onPress={() => whatsapp(c.tel, `Merhaba ${c.name.split(' ')[0]},`)} />
          </View>
        </Card>
      ) : null}

      <Card style={{ marginTop: 10 }}>
        <View style={s.facts}>
          {facts.filter(([, v]) => v).map(([k, v]) => (
            <View key={k} style={s.fact}>
              <Text style={ui.meta}>{k}</Text>
              <Text style={[ui.bold, { fontSize: 15 }]}>{v}</Text>
            </View>
          ))}
        </View>
        {c.note ? <Text style={[ui.body16, { marginTop: 12 }]}>{c.note}</Text> : null}
      </Card>

      <ClientNotes c={c} />

      {(c.kind === 'Alıcı' || c.kind === 'Kiracı') && (
        <Section title={tx('Uygun ilanlar')}>
          <Card style={{ paddingVertical: 4 }}>
            {matches.length ? (
              matches.map((m) => (
                <MatchRow
                  key={m.listing.id}
                  m={m}
                  side="listing"
                  onSend={c.tel ? () => sendTo(m.listing.id) : undefined}
                  shown={shownOn.has(m.listing.id) ? `Gösterildi, ${fdate(shownOn.get(m.listing.id))}` : undefined}
                />
              ))
            ) : (
              <Empty text={tx('Uygun ilan yok. Kriterleri genişletmeyi önerin.')} />
            )}
          </Card>
          {sb ? (
            <Card style={{ marginTop: 10 }}>
              <Text style={ui.meta}>{tx('sahibinden\'de bu isteklerle ara')}</Text>
              <Text style={[ui.bold, { fontSize: 15, marginTop: 4 }]}>{sb.used.join(' · ')}</Text>
              {sb.skipped.length ? <Text style={[ui.meta, { marginTop: 4 }]}>{tx('Aramaya konamadı:')} {sb.skipped.join(', ')}</Text> : null}
              <View style={s.row}>
                <Button small label={tx('sahibinden\'de ara')} icon="link" style={{ flex: 1 }} onPress={() => Linking.openURL(sb.url)} />
              </View>
            </Card>
          ) : null}
        </Section>
      )}

      {SHOW_NETWORK && (c.kind === 'Alıcı' || c.kind === 'Kiracı') ? <NetworkMatches c={c} /> : null}

      {shown.length > 0 && (
        <Section title={tx('Gösterilen ilanlar ({0})', { 0: shown.length })}>
          <Card>
            {shown.map((x) => {
              const l = state.listings.find((y) => y.id === x.listingId);
              return (
                <Text key={x.listingId} style={[ui.meta, { paddingVertical: 4 }]} onPress={l ? () => router.push(`/portfoy/${l.id}`) : undefined}>
                  {fdate(x.date)} · {l ? `${l.title} · ${l.status}` : tx('Silinmiş ilan')}
                </Text>
              );
            })}
          </Card>
        </Section>
      )}

      <Section title={tx('Randevular')}>
        <Card>
          {appts.length ? (
            appts.map((a) => (
              <Text key={a.id} style={[ui.meta, { paddingVertical: 4 }]} onPress={() => router.push({ pathname: '/randevu', params: { id: a.id } })}>
                {fdate(a.date)} {a.time} · {tx(a.kind)}
                {a.listingId ? ` · ${state.listings.find((l) => l.id === a.listingId)?.title ?? ''}` : ''}
                {a.done ? tx(' · yapıldı') : ''}
              </Text>
            ))
          ) : (
            <Empty text={tx('Randevu yok.')} />
          )}
        </Card>
      </Section>

      {cloud && me ? (
        <Section title={tx('Değişiklik geçmişi')}>
          <Card>
            <Text style={[ui.meta, { marginBottom: 8 }]}>{tx('Bu kayıtta kimin, ne zaman, hangi bilgiyi değiştirdiğini gösterir.')}</Text>
            <Button small label={tx('Geçmişi aç')} icon="doc" onPress={() => router.push({ pathname: '/gecmis', params: { tbl: 'clients', id: c.id } })} />
          </Card>
        </Section>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginTop: 12 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  fact: { width: '50%', paddingRight: 8 },
});
