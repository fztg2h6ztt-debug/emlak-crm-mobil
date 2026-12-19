// Ofis ağı onayı ofis düzeyindedir; diğer ofisler yalnızca tek tek "Ofis ağında paylaş" açılmış ilanları görür.
// Onay verip hiç ilan paylaşmamış ofis, diğerlerinin kendisini göremediğini anlamıyordu. Bu kart kaç ilanın paylaşıldığını
// söyler ve onayla aktif ilanların hepsini birden paylaşır.
import { Text } from 'react-native';

import { confirmDelete, Button, Card, st as ui } from './ui';
import { useStore } from '../state/Store';
import { colors } from '../theme';
import { tx } from '../lib/i18n';

const open = (s: string) => s === 'Aktif' || s === 'Opsiyonlu';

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
          ? tx('Diğer ofisler şu an ilanlarınızı göremiyor. Onay vermek yetmez; her ilanın sayfasında "Ofis ağında paylaş"ı açın ya da aşağıdan hepsini paylaşın.')
          : tx('Diğer ofisler yalnızca paylaştığınız ilanları görür.')}
      </Text>
      {left > 0 ? <Button small label={tx('Aktif ilanların hepsini paylaş ({0})', { 0: left })} style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={shareAll} /> : null}
    </Card>
  );
}
