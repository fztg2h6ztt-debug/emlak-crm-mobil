import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Button, Card, Chips, Screen, Section, st as ui } from '../components/ui';
import { fdate } from '../lib/format';
import { FEATURES, FREE_LIMITS, priceLabel, pricesFor, usage } from '../lib/plan';
import { useMarket } from '../lib/market';
import { APP_TERMS_URL, PRIVACY_URL, TERMS_URL } from '../config';
import { sellerLine } from '../lib/legal';
import type { Period } from '../lib/iap';
import { restorePurchases, startPurchase } from '../lib/purchase';
import { APPLE_IAP, SHOW_NETWORK, SHOW_PAID } from '../lib/storeRules';
import { useStore } from '../state/Store';
import { colors, fonts } from '../theme';
import { tx } from '../lib/i18n';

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
  const PRICES = pricesFor(useMarket());
  const perMonth = period === 'yearly' ? Math.round((PRICES.yearly / 12) * 100) / 100 : PRICES.monthly;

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
    <Screen title={premium ? tx('Ofisiniz Premium') : tx('Premium\'a geç')} subtitle={premium ? (me?.planUntil ? tx('{0} tarihine kadar', { 0: fdate(me.planUntil.slice(0, 10)) }) : tx('Tüm özellikler açık')) : tx('Ekibinizle daha çok satış, daha az unutulan müşteri')} back>
      {!premium && (
        <Card>
          <Text style={[ui.bold, { fontSize: 16, marginBottom: 8 }]}>{tx('Ücretsiz sürümde kullanımınız')}</Text>
          <Meter label={tx('Aktif portföy')} used={u.listings} max={FREE_LIMITS.listings} />
          <Meter label={tx('Müşteri')} used={u.clients} max={FREE_LIMITS.clients} />
          <Text style={[ui.meta, { marginTop: 4 }]}>{tx('Ücretsizde ofis tek kişiliktir. Satılan, kiralanan ve pasif ilanlar sayılmaz.')}</Text>
        </Card>
      )}

      <Section title={tx('Premium\'da neler var')}>
        <Card style={{ gap: 14 }}>
          {features.map((f) => (
            <View key={f.key} style={s.feat}>
              <View style={s.tick}>
                <Icon name={premium ? 'check' : 'star'} size={14} color="#fff" strokeWidth={2.6} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[ui.bold, { fontSize: 16 }]}>{tx(f.title)}</Text>
                <Text style={[ui.meta, { marginTop: 2, lineHeight: 20 }]}>{tx(f.text)}</Text>
              </View>
            </View>
          ))}
        </Card>
      </Section>

      {!premium && (
        <Section title={tx('Fiyat')}>
          <Card>
            <Chips
              options={['monthly', 'yearly'] as const}
              labels={{ monthly: 'Aylık', yearly: 'Yıllık (2 ay bedava)' }}
              value={period}
              onChange={(v) => setPeriod(v || 'yearly')}
            />
            <Text style={s.price}>
              {storePrice ?? priceLabel(period === 'yearly' ? PRICES.yearly : PRICES.monthly, PRICES.cur)}
              <Text style={s.per}>{period === 'yearly' ? tx(' /yıl') : tx(' /ay')}</Text>
            </Text>
            <Text style={ui.meta}>{period === 'yearly' && !storePrice ? (PRICES.cur === 'EUR' ? tx('Ayda {0} €\'ya gelir. ', { 0: perMonth.toLocaleString('el-GR', { maximumFractionDigits: 2 }) }) : tx('Aylık {0} TL\'ye gelir. ', { 0: nf.format(perMonth) })) : ''}{tx('Ofis başına; danışman sayısı sınırsız. Otomatik yenilemeyi istediğiniz an kapatabilirsiniz.')}</Text>
            {APPLE_IAP ? <AppleTerms period={period} /> : null}
            {owner ? (
              <Button label={busy ? tx('Bekleyin…') : tx('Premium\'a geç')} kind="primary" icon="star" style={{ marginTop: 14 }} onPress={buy} disabled={busy || !canBuy} />
            ) : (
              <Text style={[ui.bold, { marginTop: 14 }]}>{tx('Premium\'a ofis sahibi geçebilir.')}</Text>
            )}
            {APPLE_IAP && store && !store[period] ? <Text style={[ui.meta, { marginTop: 10 }]}>{tx('Abonelik şu an App Store\'dan alınamıyor. Biraz sonra tekrar deneyin.')}</Text> : null}
            {msg ? <Text style={[ui.body16, { marginTop: 10, color: colors.warn }]}>{msg}</Text> : null}
            {APPLE_IAP && owner ? <Button small label={tx('Satın alımları geri yükle')} onPress={restore} disabled={busy} style={{ marginTop: 10 }} /> : null}
          </Card>
        </Section>
      )}
      {APPLE_IAP && premium && owner ? (
        <Card>
          <Text style={ui.meta}>{tx('Aboneliğinizi iPhone\'da Ayarlar &gt; Apple hesabınız &gt; Abonelikler bölümünden yönetebilir ya da iptal edebilirsiniz.')}</Text>
          <Button small label={tx('Aboneliği yönet')} style={{ marginTop: 10 }} onPress={() => Linking.openURL('https://apps.apple.com/account/subscriptions')} />
        </Card>
      ) : null}
    </Screen>
  );
}

/** Apple'ın abonelik ekranında istediği bilgiler: süre, otomatik yenileme, iptal, koşullar ve gizlilik bağlantıları. */
function AppleTerms({ period }: { period: Period }) {
  return (
    <View style={{ marginTop: 14, gap: 8 }}>
      <Text style={[ui.body16, { lineHeight: 22 }]}>
        {tx('Emlak CRM Premium,')} {period === 'yearly' ? tx('1 yıllık') : tx('1 aylık')} {tx('otomatik yenilenen bir aboneliktir. Ödeme, satın almayı onayladığınızda Apple hesabınızdan alınır. Dönem bitmeden en az 24 saat önce iptal etmezseniz abonelik aynı süre ve fiyatla yenilenir. Aboneliğinizi Ayarlar &gt; Apple hesabınız &gt; Abonelikler bölümünden yönetebilir ya da iptal edebilirsiniz.')}
      </Text>
      <Text style={[ui.meta, { lineHeight: 19 }]}>
        {tx('Premium satın aldığınız anda kullanıma açılan elektronik bir hizmettir; Mesafeli Sözleşmeler Yönetmeliği m. 15 gereği cayma hakkı kullanılamaz. İade talepleri {0} üzerinden, mağazanın iade kurallarına göre yapılır.', { 0: 'App Store' })}
      </Text>
      <Text style={[ui.meta, { lineHeight: 19 }]} selectable>{tx('Hizmeti sunan: {0}', { 0: sellerLine() })}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
        <Text style={s.link} onPress={() => Linking.openURL(TERMS_URL)} accessibilityRole="link">{tx('Apple Kullanım Sözleşmesi (EULA)')}</Text>
        <Text style={s.link} onPress={() => Linking.openURL(APP_TERMS_URL)} accessibilityRole="link">{tx('Kullanım Koşulları')}</Text>
        <Text style={s.link} onPress={() => Linking.openURL(PRIVACY_URL)} accessibilityRole="link">{tx('Gizlilik Politikası')}</Text>
      </View>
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
