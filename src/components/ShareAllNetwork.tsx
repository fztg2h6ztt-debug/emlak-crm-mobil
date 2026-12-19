// Ofis ağı onayı verilince aktif ilanlar ağa düşer (onay = paylaşım). Eski onaylarda ilanlar tek tek açılıyordu;
// Onay verip hiç ilan paylaşmamış ofis, diğerlerinin kendisini göremediğini anlamıyordu. Bu kart kaç ilanın paylaşıldığını
// söyler ve onayla aktif ilanların hepsini birden paylaşır.
import { Text, View } from 'react-native';

import { confirmDelete, Button, Card, st as ui } from './ui';
import { useStore } from '../state/Store';
import { usePref, setPrefNow } from '../state/prefs';
import { useNetworkOptin } from '../state/network';
import { canUse } from '../lib/plan';
import { SHOW_NETWORK } from '../lib/storeRules';
import { colors } from '../theme';
import { tx } from '../lib/i18n';

const open = (s: string) => s === 'Aktif' || s === 'Opsiyonlu';
const askKey = (office: string) => `network-share-asked-v1:${office}`;

/** Onay verilince ya da soruya cevap verilince tek seferlik soru bir daha çıkmaz. */
export function markShareAsked(office: string) {
  setPrefNow(askKey(office), true);
}

/**
 * Eski onaylar yalnız ağa katılmaktı; o ofislerin ilanları sessizce paylaşılmaz.
 * Ofis sahibine bir kez sorulur: "Aktif ilanlarınızın hepsi ofis ağında paylaşılsın mı?"
 */
export function NetworkShareAsk() {
  const { state, dispatch, me, plan } = useStore();
  const optin = useNetworkOptin();
  const [asked, setAsked, ready] = usePref<boolean>(askKey(me?.officeId ?? '-'), false);
  if (!me || me.role !== 'owner' || !SHOW_NETWORK || !canUse('network', plan)) return null;
  if (!ready || asked || optin !== true) return null;
  const left = state.listings.filter((l) => open(l.status) && !l.network);
  if (!left.length) return null;
  const answer = (yes: boolean) => {
    if (yes) for (const l of left) dispatch({ type: 'setNetwork', listingId: l.id, on: true });
    setAsked(true);
  };
  return (
    <Card style={{ marginBottom: 12 }}>
      <Text style={[ui.bold, { fontSize: 15 }]}>{tx('Aktif ilanlarınızın hepsi ofis ağında paylaşılsın mı?')}</Text>
      <Text style={[ui.meta, { marginTop: 4 }]}>
        {tx('Ofis ağına onay verdiniz ama {0} aktif ilanınız paylaşılmamış, diğer ofisler bunları göremiyor. Yalnızca ilan bilgisi paylaşılır; mal sahibi, tam adres ve müşteri bilgisi görünmez.', { 0: left.length })}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <Button small kind="primary" label={tx('Hepsini paylaş')} onPress={() => answer(true)} />
        <Button small label={tx('Hayır')} onPress={() => answer(false)} />
      </View>
    </Card>
  );
}

export function ShareAllNetwork({ compact }: { compact?: boolean }) {
  const { state, dispatch, me } = useStore();
  if (!me) return null;
  const active = state.listings.filter((l) => open(l.status));
  const shared = active.filter((l) => l.network).length;
  const left = active.length - shared;
  if (!active.length) return null;
  const shareAll = () =>
    confirmDelete(
      tx('{0} aktif ilan ofis ağında paylaşılacak. Diğer ofisler yalnızca ilan bilgisini görür; mal sahibi, tam adres ve müşteri bilgisi görünmez.', { 0: left }),
      () => {
        for (const l of active) if (!l.network) dispatch({ type: 'setNetwork', listingId: l.id, on: true });
      },
      tx('Paylaş'),
    );
  return (
    <Card style={{ marginBottom: compact ? 10 : 0, marginTop: compact ? 0 : 10 }}>
      <Text style={[ui.bold, { fontSize: 15 }]}>{tx('Ağda paylaşılan ilanınız: {0} / {1}', { 0: shared, 1: active.length })}</Text>
      <Text style={[ui.meta, { marginTop: 2 }, shared === 0 && { color: colors.brick }]}>
        {shared === 0
          ? tx('Diğer ofisler şu an ilanlarınızı göremiyor. Aşağıdan hepsini paylaşabilirsiniz.')
          : tx('Diğer ofisler yalnızca paylaştığınız ilanları görür.')}
      </Text>
      {left > 0 ? <Button small label={tx('Aktif ilanların hepsini paylaş ({0})', { 0: left })} style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={shareAll} /> : null}
    </Card>
  );
}
