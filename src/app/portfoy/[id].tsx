import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { call, shareText, whatsapp } from '../../components/contact';
import { ListingPhoto } from '../../components/HouseArt';
import { MatchRow } from '../../components/rows';
import { Button, Card, Empty, IconButton, Pill, Screen, Section, confirmDelete, st as ui } from '../../components/ui';
import { fdate, money } from '../../lib/format';
import { matchesForListing } from '../../lib/match';
import { listingShareText } from '../../lib/share';
import { useStore } from '../../state/Store';
import { colors, fonts } from '../../theme';

export default function ListingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, dispatch } = useStore();
  const l = state.listings.find((x) => x.id === id);
  if (!l) return <Screen title="İlan bulunamadı" back><Empty text="Bu ilan silinmiş olabilir." /></Screen>;

  const matches = matchesForListing(l, state.clients);
  const appts = state.appts.filter((a) => a.listingId === l.id).sort((a, b) => b.date.localeCompare(a.date));
  const facts: [string, string | number | undefined][] = [
    ['Tip', l.type], ['Oda', l.rooms], ['Brüt / net', `${l.gross ?? '—'} / ${l.net ?? '—'} m²`], ['Kat', l.floor], ['Bina yaşı', l.age],
    ['Isıtma', l.heat], ['Konum', [l.hood, l.district, l.city].filter(Boolean).join(', ')], ['Eklenme', fdate(l.created)],
  ];
  const text = listingShareText(l, state.office);
  const shownTo = new Set(state.appts.filter((a) => a.listingId === l.id && a.done && a.kind === 'Yer gösterme').map((a) => a.clientId));
  const remove = () =>
    confirmDelete(`"${l.title}" silinecek. Bu ilana bağlı randevular kalır, yalnızca ilanla bağlantıları kalkar.`, () => {
      dispatch({ type: 'deleteListing', id: l.id });
      router.dismissTo('/portfoy');
    });

  return (
    <Screen
      title={l.title}
      back
      right={
        <View style={{ flexDirection: 'row' }}>
          <IconButton name="trash" label="Sil" color={colors.brick} onPress={remove} />
          <IconButton name="edit" label="Düzenle" color={colors.ink} onPress={() => router.push({ pathname: '/ilan-formu', params: { id: l.id } })} />
        </View>
      }
      footer={
        <>
          <Button label="Paylaş" icon="share" style={{ flex: 1 }} onPress={() => shareText(text)} />
          <Button label="Randevu" icon="cal" kind="primary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/randevu', params: { listingId: l.id } })} />
        </>
      }
    >
      <View style={s.photo}>
        <ListingPhoto listing={l} height={220} />
      </View>
      <View style={s.priceRow}>
        <Text style={s.price}>
          {money(l.price, l.currency)}
          {l.deal === 'Kiralık' ? <Text style={{ fontSize: 15, fontFamily: fonts.medium }}> /ay</Text> : null}
        </Text>
        <Pill label={l.deal} />
        <Pill label={l.status} />
      </View>
      {l.gross && l.deal === 'Satılık' && l.type !== 'Arsa' ? <Text style={ui.meta}>m² başına {money(Math.round(l.price / l.gross), l.currency)} (brüt)</Text> : null}

      <Card style={{ marginTop: 14 }}>
        <View style={s.facts}>
          {facts.filter(([, v]) => v !== '' && v != null).map(([k, v]) => (
            <View key={k} style={s.fact}>
              <Text style={ui.meta}>{k}</Text>
              <Text style={[ui.bold, { fontSize: 15 }]}>{String(v)}</Text>
            </View>
          ))}
        </View>
        {l.desc ? <Text style={[ui.body16, { marginTop: 12 }]}>{l.desc}</Text> : null}
      </Card>

      {(l.owner || l.ownerTel) && (
        <Section title="Mal sahibi">
          <Card>
            <Text style={[ui.bold, { fontSize: 16 }]}>{l.owner || 'İsimsiz'}</Text>
            {l.ownerTel ? <Text style={ui.meta}>{l.ownerTel}</Text> : null}
            {l.ownerTel ? (
              <View style={s.contactRow}>
                <Button small label="Ara" icon="phone" style={{ flex: 1 }} onPress={() => call(l.ownerTel)} />
                <Button small label="WhatsApp" icon="chat" style={{ flex: 1 }} onPress={() => whatsapp(l.ownerTel)} />
              </View>
            ) : null}
          </Card>
        </Section>
      )}

      <Section title="İlgilenebilecek müşteriler">
        <Card style={{ paddingVertical: 4 }}>
          {matches.length ? (
            matches.map((m) => (
              <MatchRow
                key={m.client.id}
                m={m}
                side="client"
                onSend={m.client.tel ? () => whatsapp(m.client.tel, `Merhaba ${m.client.name.split(' ')[0]}, size uygun olabilecek bir ilan:\n\n${text}`) : undefined}
                shown={shownTo.has(m.client.id) ? 'Bu ilan gösterildi' : undefined}
              />
            ))
          ) : (
            <Empty text="Eşleşen müşteri yok." />
          )}
        </Card>
      </Section>

      {appts.length > 0 && (
        <Section title="Bu ilanın randevuları">
          <Card>
            {appts.map((a) => (
              <Text key={a.id} style={[ui.meta, { paddingVertical: 4 }]}>
                {fdate(a.date)} {a.time} · {a.kind} · {state.clients.find((c) => c.id === a.clientId)?.name ?? '—'}{a.done ? ' · yapıldı' : ''}
              </Text>
            ))}
          </Card>
        </Section>
      )}

      <Section title="İlan metni">
        <Card>
          <Text style={[ui.body16, { fontSize: 14 }]} selectable>{text}</Text>
          <View style={s.contactRow}>
            <Button small label="WhatsApp'ta gönder" icon="chat" style={{ flex: 1 }} onPress={() => whatsapp('', text)} />
          </View>
        </Card>
      </Section>
    </Screen>
  );
}

const s = StyleSheet.create({
  photo: { borderRadius: 12, overflow: 'hidden', marginTop: 6 },
  priceRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  price: { fontFamily: fonts.heavy, fontSize: 28, letterSpacing: -0.6, color: colors.ink, marginRight: 4 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  fact: { width: '50%', paddingRight: 8 },
  contactRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
});
