import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { MatchRow } from '../components/rows';
import { Button, Card, Empty, Pill, Screen, st as ui } from '../components/ui';
import { budget } from '../lib/format';
import { matchesForClient } from '../lib/match';
import { useStore } from '../state/Store';

export default function Matching() {
  const { state } = useStore();
  const seekers = state.clients
    .filter((c) => c.kind === 'Alıcı' || c.kind === 'Kiracı')
    .map((c) => ({ c, ms: matchesForClient(c, state.listings) }))
    .sort((a, b) => (b.ms[0]?.score ?? 0) - (a.ms[0]?.score ?? 0));

  return (
    <Screen title="Talep ve portföy eşleştirme" subtitle="Bütçe, tip, oda ve ilçe uyumuna göre; %50 ve üzeri gösterilir." back>
      {seekers.length === 0 && <Empty text="Alıcı veya kiracı müşteri yok." />}
      {seekers.map(({ c, ms }) => (
        <Card key={c.id} style={{ marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={[ui.h2, { flexShrink: 1 }]} numberOfLines={1}>{c.name}</Text>
            <Pill label={c.heat} />
            <View style={{ flex: 1 }} />
            <Button small label="Kart" onPress={() => router.push(`/musteri/${c.id}`)} />
          </View>
          <Text style={[ui.meta, { marginTop: 4, marginBottom: 4 }]}>{[c.kind, c.type, c.rooms, c.district, budget(c.budMin, c.budMax, c.currency)].filter(Boolean).join(' · ')}</Text>
          {ms.length ? ms.map((m) => <MatchRow key={m.listing.id} m={m} side="listing" />) : <Empty text="Uygun ilan yok. Kriterleri genişletmeyi önerin." />}
        </Card>
      ))}
    </Screen>
  );
}
