// İlan sayfasında "Ofis ağında paylaş" anahtarı. Varsayılan kapalı; her ilan tek tek açılır.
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
import { Button, Card, Section, st as ui } from './ui';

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
  if (!canUse('network', plan))
    return (
      <Section title="Ofis ağı">
        <PremiumLock compact title="Ofisler arası portföy ağı" text="Bu ilanı onay veren ofislerle paylaşın." />
      </Section>
    );
  const active = l.status === 'Aktif' || l.status === 'Opsiyonlu';
  return (
    <Section title="Ofis ağı">
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={[ui.bold, { fontSize: 15 }]}>Ofis ağında paylaş</Text>
          <Text style={ui.meta}>
            {optin === false
              ? 'Önce Ayarlar\'dan ofisler arası paylaşımı açın.'
              : l.network
                ? active
                  ? 'Paylaşılıyor. Diğer ofisler ilan bilgisini ve ofisinizin iletişim numarasını görür; mal sahibi ve tam adres görünmez.'
                  : 'Paylaşım açık ama ilan aktif olmadığı için ağda görünmüyor.'
                : 'Kapalı. Açarsanız yalnızca ilan bilgisi paylaşılır; mal sahibi, tam adres ve müşteri bilgisi paylaşılmaz.'}
          </Text>
        </View>
        <Switch
          value={!!l.network}
          disabled={!optin}
          onValueChange={(on) => dispatch({ type: 'setNetwork', listingId: l.id, on })}
          trackColor={{ true: colors.brick, false: colors.line }}
          accessibilityLabel="Ofis ağında paylaş"
        />
      </View>
      {optin === false && me.role === 'owner' ? <Button small label="Ayarlar'a git" icon="gear" style={{ marginTop: 8 }} onPress={() => router.push('/ayarlar')} /> : null}
    </Card>
    </Section>
  );
}
