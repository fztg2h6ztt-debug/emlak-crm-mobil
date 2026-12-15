// Müşteri sayfasında "Ağdaki uygun portföyler": eşleştirme telefonda yapılır, müşterinin bilgisi başka ofise gitmez.
import { router } from 'expo-router';
import { Text, View } from 'react-native';

import type { Client } from '../data/types';
import { money } from '../lib/format';
import { networkMatchesForClient } from '../lib/network';
import { useNetwork } from '../state/network';
import { call, whatsapp } from './contact';
import { Button, Card, Pill, Section, st as ui } from './ui';
import { tx } from '../lib/i18n';

export function NetworkMatches({ c }: { c: Client }) {
  const net = useNetwork();
  if (!net.allowed || !net.settings?.optin) return null;
  const found = networkMatchesForClient(c, net.listings).slice(0, 5);
  if (!found.length) return null;
  return (
    <Section title={tx('Ağdaki uygun portföyler')}>
      <Card>
        {found.map(({ listing: n, score }) => (
          <View key={n.id} style={{ paddingVertical: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={[ui.bold, { flex: 1, fontSize: 15 }]} numberOfLines={2}>{n.title}</Text>
              <Pill label={`%${score}`} />
            </View>
            <Text style={ui.meta}>{[money(n.price, n.currency), n.rooms, [n.district, n.hood].filter(Boolean).join(' / ')].filter(Boolean).join(' · ')}</Text>
            <Text style={ui.meta}>{tx('Paylaşan:')} {n.officeName}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              {n.officeTel ? <Button small label={tx('Ofisi ara')} icon="phone" style={{ flex: 1 }} onPress={() => call(n.officeTel)} /> : null}
              {n.officeTel ? <Button small label={tx('WhatsApp')} icon="chat" style={{ flex: 1 }} onPress={() => whatsapp(n.officeTel, `Merhaba, ofisler arası ağda paylaştığınız "${n.title}" ilanı hakkında yazıyorum.`)} /> : null}
            </View>
          </View>
        ))}
        <Button small label={tx('Ofis ağında aç')} icon="link" style={{ marginTop: 6 }} onPress={() => router.push('/ag')} />
      </Card>
    </Section>
  );
}
