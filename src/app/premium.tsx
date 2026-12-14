import { Redirect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Button, Card, Chips, Screen, Section, st as ui } from '../components/ui';
import { fdate } from '../lib/format';
import { FEATURES, FREE_LIMITS, PRICES, usage } from '../lib/plan';
import { startPurchase } from '../lib/purchase';
import { SHOW_PAID } from '../lib/storeRules';
import { useStore } from '../state/Store';
import { colors, fonts } from '../theme';

const nf = new Intl.NumberFormat('tr-TR');

// Telefon uygulamasında üyelik ve fiyat ekranı yok (Apple 3.1.1); bağlantıyla gelinirse Panel'e döner.
export default function PremiumRoute() {
  return SHOW_PAID ? <PremiumScreen /> : <Redirect href="/" />;
}

function PremiumScreen() {
  const { plan, me, cloud, state } = useStore();
  const [period, setPeriod] = useState<'monthly' | 'yearly'>('yearly');
  const [msg, setMsg] = useState('');
  const u = usage(state.listings, state.clients);
  const owner = !cloud || me?.role === 'owner';
  const premium = plan === 'premium';
  const perMonth = period === 'yearly' ? Math.round(PRICES.yearly / 12) : PRICES.monthly;

  const buy = async () => {
    setMsg('');
    const r = await startPurchase(period);
    setMsg(r.message);
  };

  return (
    <Screen title={premium ? 'Ofisiniz Premium' : "Premium'a geç"} subtitle={premium ? (me?.planUntil ? `${fdate(me.planUntil.slice(0, 10))} tarihine kadar` : 'Tüm özellikler açık') : 'Ekibinizle daha çok satış, daha az unutulan müşteri'} back>
      {!premium && (
        <Card>
          <Text style={[ui.bold, { fontSize: 16, marginBottom: 8 }]}>Ücretsiz sürümde kullanımınız</Text>
          <Meter label="Aktif portföy" used={u.listings} max={FREE_LIMITS.listings} />
          <Meter label="Müşteri" used={u.clients} max={FREE_LIMITS.clients} />
          <Text style={[ui.meta, { marginTop: 4 }]}>Ücretsizde ofis tek kişiliktir. Satılan, kiralanan ve pasif ilanlar sayılmaz.</Text>
        </Card>
      )}

      <Section title="Premium'da neler var">
        <Card style={{ gap: 14 }}>
          {FEATURES.map((f) => (
            <View key={f.key} style={s.feat}>
              <View style={s.tick}>
                <Icon name={premium ? 'check' : 'star'} size={14} color="#fff" strokeWidth={2.6} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[ui.bold, { fontSize: 16 }]}>{f.title}</Text>
                <Text style={[ui.meta, { marginTop: 2, lineHeight: 20 }]}>{f.text}</Text>
              </View>
            </View>
          ))}
        </Card>
      </Section>

      {!premium && (
        <Section title="Fiyat">
          <Card>
            <Chips
              options={['monthly', 'yearly'] as const}
              labels={{ monthly: 'Aylık', yearly: 'Yıllık (2 ay bedava)' }}
              value={period}
              onChange={(v) => setPeriod(v || 'yearly')}
            />
            <Text style={s.price}>
              {nf.format(period === 'yearly' ? PRICES.yearly : PRICES.monthly)} TL
              <Text style={s.per}>{period === 'yearly' ? ' /yıl' : ' /ay'}</Text>
            </Text>
            <Text style={ui.meta}>{period === 'yearly' ? `Aylık ${nf.format(perMonth)} TL'ye gelir. ` : ''}Ofis başına; danışman sayısı sınırsız. İstediğiniz an iptal edebilirsiniz.</Text>
            {owner ? (
              <Button label="Premium'a geç" kind="primary" icon="star" style={{ marginTop: 14 }} onPress={buy} />
            ) : (
              <Text style={[ui.bold, { marginTop: 14 }]}>Premium'a ofis sahibi geçebilir.</Text>
            )}
            {msg ? <Text style={[ui.body16, { marginTop: 10, color: colors.warn }]}>{msg}</Text> : null}
          </Card>
        </Section>
      )}
    </Screen>
  );
}

function Meter({ label, used, max }: { label: string; used: number; max: number }) {
  const pct = Math.min(100, Math.round((used / max) * 100));
  const full = used >= max;
  return (
    <View style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={ui.body16}>{label}</Text>
        <Text style={[ui.bold, full && { color: colors.brick }]}>{used} / {max}</Text>
      </View>
      <View style={ui.bar}>
        <View style={[ui.barFill, { width: `${pct}%` }]} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  feat: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  tick: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.brick, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  price: { fontFamily: fonts.heavy, fontSize: 32, letterSpacing: -0.6, color: colors.ink, marginTop: 12 },
  per: { fontFamily: fonts.medium, fontSize: 16 },
});
