import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { whatsapp } from '../components/contact';
import { PremiumLock } from '../components/Premium';
import { Button, Card, Empty, Pill, Screen, ScoreBar, st as ui } from '../components/ui';
import { alertWhy, offerText, type Alert } from '../lib/alerts';
import { dealText } from '../lib/deals';
import { budget, money } from '../lib/format';
import { markAlert, markAllSeen, useAlerts } from '../state/alerts';
import { useStore } from '../state/Store';
import { colors } from '../theme';
import { tx } from '../lib/i18n';

export default function Opportunities() {
  const { plan } = useStore();
  const { alerts, marks } = useAlerts();
  const premium = plan === 'premium';

  // Ekran açılınca yeni sayısı sıfırlanır; kartlar listede kalır.
  useEffect(() => {
    if (!premium || !alerts.length) return;
    const t = setTimeout(() => markAllSeen(alerts.map((a) => a.id)), 1500);
    return () => clearTimeout(t);
  }, [premium, alerts]);

  return (
    <Screen title={tx('Fırsat bildirimleri')} subtitle={tx('Kayıtlı müşterilerinize uygun, son 30 günde gelen portföyler')} back>
      {!premium ? (
        <>
          <PremiumLock
            title={alerts.length ? tx('{0} müşteriniz için uygun yeni portföy var', { 0: alerts.length }) : tx('Müşteriye uygun portföy gelince haber alın')}
            text={tx('Aylar önce bütçesini verdiği halde aranmayan müşterilere uygun ilan gelince bildirim ve tek dokunuşla WhatsApp mesajı Premium\'da.')}
          />
        </>
      ) : alerts.length ? (
        alerts.map((a) => <AlertCard key={a.id} a={a} isNew={!marks[a.id]} />)
      ) : (
        <Empty text={tx('Şimdilik yeni fırsat yok. Yeni portföy eklendikçe uygun müşteriler burada çıkar.')} />
      )}
    </Screen>
  );
}

function AlertCard({ a, isNew }: { a: Alert; isNew: boolean }) {
  const { state, dispatch } = useStore();
  const c = a.client, l = a.listing;
  const send = () => {
    whatsapp(c.tel, offerText(a, state.office));
    markAlert(a.id, 'sent');
    dispatch({ type: 'offerSent', clientName: c.name, listingTitle: l.title });
  };
  return (
    <Card style={[s.card, isNew && { borderColor: colors.brick }]}>
      <View style={s.top}>
        <View style={{ flex: 1 }}>
          <Text style={[ui.bold, { fontSize: 17 }]} numberOfLines={1}>{c.name}</Text>
          <Text style={[ui.meta, { color: a.quietDays >= 60 ? colors.brick : colors.muted }]}>{alertWhy(a)}</Text>
        </View>
        <ScoreBar score={a.score} />
      </View>
      <Text style={[ui.meta, { marginTop: 6 }]}>{tx('Arıyor:')} {[c.type, c.rooms, c.district, budget(c.budMin, c.budMax, c.currency)].filter(Boolean).join(' · ') || tx('kriter yok')}</Text>
      <View style={[ui.sep, { marginVertical: 10 }]} />
      <Text style={[ui.bold, { fontSize: 15 }]} numberOfLines={2}>{l.title}</Text>
      <Text style={ui.meta}>{[money(l.price, l.currency), l.rooms, [l.district, l.hood].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</Text>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
        {isNew ? <Pill label={tx('Yeni')} style={{ backgroundColor: colors.brickBg }} /> : null}
        {a.deal ? <Pill label={tx('Fırsat: {0}', { 0: dealText(a.deal) })} style={{ backgroundColor: colors.okBg }} /> : null}
      </View>
      <View style={s.actions}>
        {c.tel ? <Button small kind="primary" icon="chat" label={tx('WhatsApp\'tan sun')} style={{ flex: 1.4 }} onPress={send} /> : <Text style={[ui.meta, { flex: 1.4 }]}>{tx('Telefonu kayıtlı değil')}</Text>}
        <Button small label={tx('Müşteri')} style={{ flex: 1 }} onPress={() => router.push(`/musteri/${c.id}`)} />
        <Button small label={tx('Gizle')} style={{ flex: 0.8 }} onPress={() => markAlert(a.id, 'hidden')} />
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  card: { marginBottom: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actions: { flexDirection: 'row', gap: 6, marginTop: 12, alignItems: 'center' },
});
