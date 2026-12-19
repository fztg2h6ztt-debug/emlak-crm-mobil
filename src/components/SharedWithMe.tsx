// Portföy'deki "Bana paylaşılan" sekmesi: ofis ağına onay veren diğer ofislerin paylaştığı ilanlar.
// Ofis ağı ekranındaki listeyle aynı kartlar; talep gönderme ve WhatsApp da buradan yapılır.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text } from 'react-native';

import { clientsForNetworkListing } from '../lib/network';
import { useNetwork } from '../state/network';
import { useStore } from '../state/Store';
import { colors } from '../theme';
import { tx } from '../lib/i18n';
import { NetworkCard } from './NetworkCard';
import { Button, Card, Empty, Field, st as ui } from './ui';

export function SharedWithMe() {
  const { state, me } = useStore();
  const net = useNetwork();
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState('');
  const [msg, setMsg] = useState('');
  const shown = useMemo(() => {
    const t = q.trim().toLocaleLowerCase('tr');
    return net.listings
      .filter((n) => !t || `${n.title} ${n.district} ${n.hood} ${n.officeName}`.toLocaleLowerCase('tr').includes(t))
      .map((n) => ({ n, mine: clientsForNetworkListing(n, state.clients).length }))
      .sort((a, b) => b.mine - a.mine || b.n.created.localeCompare(a.n.created));
  }, [net.listings, q, state.clients]);

  if (!me) return null;
  if (!net.allowed)
    return <Empty text={tx('Ofisler arası portföy ağı bu ofiste açık değil.')} />;
  if (net.settings && !net.settings.optin)
    return (
      <Card>
        <Text style={[ui.bold, { fontSize: 16 }]}>{tx('Ofis ağına katılmadınız')}</Text>
        <Text style={[ui.meta, { marginTop: 4, marginBottom: 10 }]}>
          {me.role === 'owner'
            ? tx('Ayarlar\'dan ofisler arası paylaşıma onay verince diğer ofislerin paylaştığı ilanlar burada listelenir.')
            : tx('Ofis sahibi Ayarlar\'dan ofisler arası paylaşımı açınca diğer ofislerin ilanları burada listelenir.')}
        </Text>
        {me.role === 'owner' ? <Button label={tx('Ayarlar\'da aç')} kind="primary" icon="gear" onPress={() => router.push('/ayarlar')} /> : null}
      </Card>
    );
  return (
    <>
      <Text style={[ui.meta, { marginBottom: 8 }]}>
        {tx('Onay veren diğer ofislerin paylaştığı {0} ilan.', { 0: net.listings.length })}
      </Text>
      {net.error ? <Text style={[ui.meta, { color: colors.brick, marginBottom: 8 }]}>{net.error}</Text> : null}
      {msg ? <Text style={[ui.meta, { color: colors.ok, marginBottom: 8 }]}>{msg}</Text> : null}
      <Field label={tx('Ara')} value={q} onChangeText={setQ} placeholder={tx('Başlık, mahalle ya da ofis adı')} />
      {shown.length ? (
        shown.map(({ n, mine }) => (
          <NetworkCard
            key={n.id}
            n={n}
            mine={mine}
            open={openId === n.id}
            onOpen={() => { setOpenId(n.id); setMsg(''); }}
            onDone={(m) => { setOpenId(''); if (m) { setMsg(m); net.refresh(); } }}
          />
        ))
      ) : (
        <Empty text={net.loading ? tx('Yükleniyor…') : tx('Şu an size paylaşılan ilan yok. Diğer ofisler ilan paylaşınca burada görünür.')} />
      )}
      <Button small label={net.loading ? tx('Yükleniyor') : tx('Yenile')} onPress={net.refresh} disabled={net.loading} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
    </>
  );
}
