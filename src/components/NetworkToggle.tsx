// İlan sayfasında "Ofis ağında paylaş" anahtarı. Onay veren ofiste aktif ilanlar varsayılan olarak paylaşılır; burada tek tek kapatılır.
// Paylaşılınca diğer ofisler yalnızca ilan bilgisini görür: mal sahibi, tam adres, açıklama ve teklifler görünmez.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Switch, Text, View } from 'react-native';

import type { Listing } from '../data/types';
import { canUse } from '../lib/plan';
import { supabase } from '../lib/supabase';
import { loadNetworkSettings } from '../state/network';
import { useStore } from '../state/Store';
import { colors } from '../theme';
import { PremiumLock } from './Premium';
import { SHOW_PAID } from '../lib/storeRules';
import { Button, Card, Section, st as ui } from './ui';
import { tx } from '../lib/i18n';

export function NetworkToggle({ l }: { l: Listing }) {
  const { me, plan, dispatch } = useStore();
  const [optin, setOptin] = useState<boolean | null>(null);
  const officeId = me?.officeId;
  useEffect(() => {
    if (!officeId || !supabase) return;
    let live = true;
    loadNetworkSettings(officeId)
      .then((s) => live && setOptin(!!s?.optin))
      .catch(() => live && setOptin(false));
    return () => {
      live = false;
    };
  }, [officeId]);

  if (!me || !supabase) return null;
  // iPhone'da fiyat ve satın alma gösterilmez; Premium olmayan ofiste boş "Ofis ağı" başlığı kalmasın diye bölüm gizlenir.
  if (!canUse('network', plan) && !SHOW_PAID) return null;
  if (!canUse('network', plan))
    return (
      <Section title={tx('Ofis ağı')}>
        <PremiumLock compact title={tx('Ofisler arası portföy ağı')} text={tx('Bu ilanı onay veren ofislerle paylaşın.')} />
      </Section>
    );
  const active = l.status === 'Aktif' || l.status === 'Opsiyonlu';
  return (
    <Section title={tx('Ofis ağı')}>
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={[ui.bold, { fontSize: 15 }]}>{tx('Ofis ağında paylaş')}</Text>
          <Text style={ui.meta}>
            {optin === false
              ? tx('Önce Ayarlar\'dan ofisler arası paylaşımı açın.')
              : l.network
                ? active
                  ? tx('Paylaşılıyor. Diğer ofisler ilan bilgisini ve ofisinizin iletişim numarasını görür; mal sahibi ve tam adres görünmez.')
                  : tx('Paylaşım açık ama ilan aktif olmadığı için ağda görünmüyor.')
                : tx('Kapalı. Açarsanız yalnızca ilan bilgisi paylaşılır; mal sahibi, tam adres ve müşteri bilgisi paylaşılmaz.')}
          </Text>
        </View>
        <Switch
          value={!!l.network}
          disabled={!optin}
          onValueChange={(on) => dispatch({ type: 'setNetwork', listingId: l.id, on })}
          trackColor={{ true: colors.brick, false: colors.line }}
          accessibilityLabel={tx('Ofis ağında paylaş')}
        />
      </View>
      {optin === false && me.role === 'owner' ? <Button small label={tx('Ayarlar\'a git')} icon="gear" style={{ marginTop: 8 }} onPress={() => router.push('/ayarlar')} /> : null}
    </Card>
    </Section>
  );
}
