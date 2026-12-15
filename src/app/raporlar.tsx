import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PremiumLock } from '../components/Premium';
import { Card, Empty, Screen, Section, st as ui } from '../components/ui';
import type { LogEntry } from '../data/types';
import { tl, today } from '../lib/format';
import { agentReport, monthlyReport } from '../lib/reports';
import { rowToLog, type Row } from '../lib/rows';
import { supabase } from '../lib/supabase';
import { useRates } from '../state/fx';
import { useStore } from '../state/Store';
import { colors, fonts } from '../theme';
import { tx } from '../lib/i18n';

const MONTHS_BACK = 6;

export default function Reports() {
  const { state, plan, cloud, members } = useStore();
  const rates = useRates();
  const [log, setLog] = useState<LogEntry[] | null>(null);
  const premium = plan === 'premium';
  const since = new Date();
  since.setMonth(since.getMonth() - MONTHS_BACK + 1, 1);
  since.setHours(0, 0, 0, 0);

  // Danışman performansı için son altı ayın hareketleri (ekranda yalnızca son 50'si tutulur).
  useEffect(() => {
    if (!premium || !cloud || !supabase) return;
    const names = Object.fromEntries(members.map((m) => [m.userId, m.name]));
    supabase
      .from('activity')
      .select('*')
      .gte('at', since.toISOString())
      .order('at', { ascending: false })
      .limit(5000)
      .then(({ data, error }) => setLog(error ? null : (data as Row[]).map((r) => rowToLog(r, names))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [premium, cloud, members]);

  if (!premium)
    return (
      <Screen title={tx('Raporlar')} back>
        <PremiumLock title={tx('Aylık satış ve danışman raporları')} text={tx('Kapanışlar, komisyon, yer göstermeler ve her danışmanın yaptıkları Premium\'da.')} />
      </Screen>
    );

  const { rows, missingFx } = monthlyReport(state, today(), rates, MONTHS_BACK);
  const agents = agentReport(log ?? state.log, since.getTime());
  const sum = rows.reduce((a, r) => ({ closed: a.closed + r.closed, volume: a.volume + r.volume, commission: a.commission + r.commission, shows: a.shows + r.shows }), { closed: 0, volume: 0, commission: 0, shows: 0 });

  return (
    <Screen title={tx('Raporlar')} subtitle={tx('Son {0} ay', { 0: MONTHS_BACK })} back>
      <View style={s.kpis}>
        <Kpi n={String(sum.closed)} label={tx('Kapanış')} />
        <Kpi n={String(sum.shows)} label={tx('Yer gösterme')} />
        <Kpi n={tl(sum.commission)} label={tx('Komisyon')} />
        <Kpi n={tl(sum.volume)} label={tx('Satış/kira hacmi')} />
      </View>
      {missingFx ? <Text style={[ui.meta, { marginTop: 8 }]}>{tx('Döviz kuru alınamadığı için dövizli kapanışlar toplama eklenmedi.')}</Text> : null}

      <Section title={tx('Aylara göre')}>
        <Card style={{ paddingVertical: 4 }}>
          <View style={[s.row, s.head]}>
            <Text style={[s.c1, s.h]}>{tx('Ay')}</Text>
            <Text style={[s.c, s.h]}>{tx('Kapanış')}</Text>
            <Text style={[s.c, s.h]}>{tx('Gösterme')}</Text>
            <Text style={[s.c, s.h]}>{tx('Yeni ilan')}</Text>
            <Text style={[s.c, s.h]}>{tx('Yeni müşteri')}</Text>
          </View>
          {rows.map((r) => (
            <View key={r.month} style={s.row}>
              <View style={s.c1}>
                <Text style={[ui.bold, { fontSize: 14 }]}>{r.label}</Text>
                {r.commission ? <Text style={[ui.meta, { fontSize: 12 }]}>{tl(r.commission)} {tx('komisyon')}</Text> : null}
              </View>
              <Text style={s.c}>{r.closed}</Text>
              <Text style={s.c}>{r.shows}</Text>
              <Text style={s.c}>{r.newListings}</Text>
              <Text style={s.c}>{r.newClients}</Text>
            </View>
          ))}
        </Card>
      </Section>

      <Section title={tx('Danışmanlar')}>
        <Card style={{ paddingVertical: 4 }}>
          {agents.length ? (
            agents.map((a) => (
              <View key={a.name} style={[s.row, { alignItems: 'flex-start' }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[ui.bold, { fontSize: 15 }]}>{a.name}</Text>
                  <Text style={ui.meta}>
                    {[`${a.listings} portföy`, `${a.clients} müşteri`, `${a.contacts} görüşme`, `${a.appts} randevu`, `${a.tasks} görev`, a.offers ? `${a.offers} fırsat mesajı` : ''].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <Text style={[s.c, { fontFamily: fonts.heavy, fontSize: 18 }]}>{a.total}</Text>
              </View>
            ))
          ) : (
            <Empty text={cloud && log === null ? tx('Yükleniyor…') : tx('Bu dönemde kayıtlı hareket yok.')} />
          )}
        </Card>
        <Text style={[ui.meta, { marginTop: 6 }]}>{tx('Uygulamadaki hareket kayıtlarından sayılır: eklenen portföy ve müşteri, görüşme notu, tamamlanan randevu ve görev, gönderilen fırsat mesajı.')}</Text>
      </Section>
    </Screen>
  );
}

function Kpi({ n, label }: { n: string; label: string }) {
  return (
    <View style={s.kpi}>
      <Text style={s.kpiN} numberOfLines={1} adjustsFontSizeToFit>{n}</Text>
      <Text style={ui.meta}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpi: { flexBasis: '47%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.line, padding: 14 },
  kpiN: { fontFamily: fonts.heavy, fontSize: 24, letterSpacing: -0.4, color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  head: { paddingVertical: 6 },
  h: { fontFamily: fonts.medium, fontSize: 12, color: colors.muted },
  c1: { flex: 1.6 },
  c: { flex: 1, textAlign: 'right', fontFamily: fonts.medium, fontSize: 15, color: colors.ink, fontVariant: ['tabular-nums'] },
});
