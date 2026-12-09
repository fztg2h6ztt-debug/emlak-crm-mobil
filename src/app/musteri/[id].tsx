import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { call, whatsapp } from '../../components/contact';
import { MatchRow } from '../../components/rows';
import { Button, Card, Empty, IconButton, Pill, Screen, Section, confirmDelete, st as ui } from '../../components/ui';
import { budget, fdate, today } from '../../lib/format';
import { matchesForClient } from '../../lib/match';
import { useStore } from '../../state/Store';
import { colors } from '../../theme';

export default function ClientDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, dispatch } = useStore();
  const c = state.clients.find((x) => x.id === id);
  if (!c) return <Screen title="Müşteri bulunamadı" back><Empty text="Bu kayıt silinmiş olabilir." /></Screen>;

  const matches = matchesForClient(c, state.listings);
  const appts = state.appts.filter((a) => a.clientId === c.id).sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  const facts: [string, string][] = [
    ['Tür', c.kind], ['Aradığı', [c.type, c.rooms].filter(Boolean).join(' ')], ['İlçe', c.district], ['Bütçe', budget(c.budMin, c.budMax, c.currency)],
    ['Son görüşme', c.last === today() ? 'Bugün' : fdate(c.last)], ['Kayıt', fdate(c.created)],
  ];
  const remove = () =>
    confirmDelete(`"${c.name}" silinecek. Randevuları kalır, yalnızca müşteriyle bağlantıları kalkar.`, () => {
      dispatch({ type: 'deleteClient', id: c.id });
      router.dismissTo('/musteriler');
    });

  return (
    <Screen
      title={c.name}
      back
      right={
        <View style={{ flexDirection: 'row' }}>
          <IconButton name="trash" label="Sil" color={colors.brick} onPress={remove} />
          <IconButton name="edit" label="Düzenle" color={colors.ink} onPress={() => router.push({ pathname: '/musteri-formu', params: { id: c.id } })} />
        </View>
      }
      footer={
        <>
          <Button label="Görüşüldü" icon="check" style={{ flex: 1 }} onPress={() => dispatch({ type: 'called', id: c.id })} disabled={c.last === today()} />
          <Button label="Randevu" icon="cal" kind="primary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/randevu', params: { clientId: c.id } })} />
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
            <Button small label="Ara" icon="phone" style={{ flex: 1 }} onPress={() => call(c.tel)} />
            <Button small label="WhatsApp" icon="chat" style={{ flex: 1 }} onPress={() => whatsapp(c.tel, `Merhaba ${c.name.split(' ')[0]},`)} />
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

      {(c.kind === 'Alıcı' || c.kind === 'Kiracı') && (
        <Section title="Uygun ilanlar">
          <Card style={{ paddingVertical: 4 }}>
            {matches.length ? matches.map((m) => <MatchRow key={m.listing.id} m={m} side="listing" />) : <Empty text="Uygun ilan yok. Kriterleri genişletmeyi önerin." />}
          </Card>
        </Section>
      )}

      <Section title="Randevular">
        <Card>
          {appts.length ? (
            appts.map((a) => (
              <Text key={a.id} style={[ui.meta, { paddingVertical: 4 }]} onPress={() => router.push({ pathname: '/randevu', params: { id: a.id } })}>
                {fdate(a.date)} {a.time} · {a.kind}
                {a.listingId ? ` · ${state.listings.find((l) => l.id === a.listingId)?.title ?? ''}` : ''}
                {a.done ? ' · yapıldı' : ''}
              </Text>
            ))
          ) : (
            <Empty text="Randevu yok." />
          )}
        </Card>
      </Section>
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginTop: 12 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  fact: { width: '50%', paddingRight: 8 },
});
