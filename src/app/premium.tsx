import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Button, Card, Chips, Screen, Section, st as ui } from '../components/ui';
import { fdate } from '../lib/format';
import { FEATURES, FREE_LIMITS, PRICES, usage } from '../lib/plan';
import { PRIVACY_URL, TERMS_URL } from '../config';
import type { Period } from '../lib/iap';
import { restorePurchases, startPurchase } from '../lib/purchase';
import { APPLE_IAP, SHOW_NETWORK, SHOW_PAID } from '../lib/storeRules';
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
  const [busy, setBusy] = useState(false);
  // iPhone'da fiyat App Store'dan gelir (vergiler dahil, Apple'ın gösterdiği haliyle).
  const [store, setStore] = useState<Partial<Record<Period, { displayPrice?: string }>> | null>(APPLE_IAP ? null : {});
  useEffect(() => {
    if (!APPLE_IAP) return;
    let live = true;
    import('../lib/iap').then((m) => m.getPremiumProducts()).then((p) => { if (live) setStore(p); }).catch(() => { if (live) setStore({}); });
    return () => { live = false; };
  }, []);
  const features = FEATURES.filter((f) => SHOW_NETWORK || f.key !== 'network');
  const storePrice = store?.[period]?.displayPrice;
  const canBuy = !APPLE_IAP || !!store?.[period];
  const u = usage(state.listings, state.clients);
  const owner = !cloud || me?.role === 'owner';
  const premium = plan === 'premium';
  const perMonth = period === 'yearly' ? Math.round(PRICES.yearly / 12) : PRICES.monthly;

  const buy = async () => {
    setMsg(''); setBusy(true);
    const r = await startPurchase(period, me?.userId);
    setBusy(false); setMsg(r.message);
  };
  const restore = async () => {
    setMsg(''); setBusy(true);
    const r = await restorePurchases();
    setBusy(false); setMsg(r.message);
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
          {features.map((f) => (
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
              {storePrice ?? `${nf.format(period === 'yearly' ? PRICES.yearly : PRICES.monthly)} TL`}
              <Text style={s.per}>{period === 'yearly' ? ' /yıl' : ' /ay'}</Text>
            </Text>
            <Text style={ui.meta}>{period === 'yearly' && !storePrice ? `Aylık ${nf.format(perMonth)} TL'ye gelir. ` : ''}Ofis başına; danışman sayısı sınırsız. İstediğiniz an iptal edebilirsiniz.</Text>
            {owner ? (
              <Button label={busy ? 'Bekleyin…' : "Premium'a geç"} kind="primary" icon="star" style={{ marginTop: 14 }} onPress={buy} disabled={busy || !canBuy} />
            ) : (
              <Text style={[ui.bold, { marginTop: 14 }]}>Premium'a ofis sahibi geçebilir.</Text>
            )}
            {APPLE_IAP && store && !store[period] ? <Text style={[ui.meta, { marginTop: 10 }]}>Abonelik şu an App Store'dan alınamıyor. Biraz sonra tekrar deneyin.</Text> : null}
            {msg ? <Text style={[ui.body16, { marginTop: 10, color: colors.warn }]}>{msg}</Text> : null}
            {APPLE_IAP ? <AppleTerms period={period} onRestore={owner ? restore : undefined} busy={busy} /> : null}
          </Card>
        </Section>
      )}
      {APPLE_IAP && premium && owner ? (
        <Card>
          <Text style={ui.meta}>Aboneliğinizi iPhone'da Ayarlar &gt; Apple hesabınız &gt; Abonelikler bölümünden yönetebilir ya da iptal edebilirsiniz.</Text>
          <Button small label="Aboneliği yönet" style={{ marginTop: 10 }} onPress={() => Linking.openURL('https://apps.apple.com/account/subscriptions')} />
        </Card>
      ) : null}
    </Screen>
  );
}

/** Apple'ın abonelik ekranında istediği bilgiler: süre, otomatik yenileme, iptal, koşullar ve gizlilik bağlantıları. */
function AppleTerms({ period, onRestore, busy }: { period: Period; onRestore?: () => void; busy: boolean }) {
  return (
    <View style={{ marginTop: 14, gap: 8 }}>
      <Text style={[ui.meta, { lineHeight: 19 }]}>
        Emlak CRM Premium, {period === 'yearly' ? '1 yıllık' : '1 aylık'} otomatik yenilenen bir aboneliktir. Ödeme, satın almayı onayladığınızda Apple hesabınızdan alınır. Dönem bitmeden en az 24 saat önce iptal etmezseniz abonelik aynı süre ve fiyatla yenilenir. Aboneliğinizi Ayarlar &gt; Apple hesabınız &gt; Abonelikler bölümünden yönetebilir ya da iptal edebilirsiniz.
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
        <Text style={s.link} onPress={() => Linking.openURL(TERMS_URL)} accessibilityRole="link">Kullanım Koşulları</Text>
        <Text style={s.link} onPress={() => Linking.openURL(PRIVACY_URL)} accessibilityRole="link">Gizlilik Politikası</Text>
      </View>
      {onRestore ? <Button small label="Satın alımları geri yükle" onPress={onRestore} disabled={busy} /> : null}
    </View>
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
  link: { fontFamily: fonts.bold, fontSize: 14, color: colors.brick, textDecorationLine: 'underline' },
});
