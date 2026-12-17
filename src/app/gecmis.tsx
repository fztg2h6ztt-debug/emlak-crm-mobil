// Değişiklik geçmişi: bir ilanda ya da müşteride kim, ne zaman, hangi bilgiyi neyden neye değiştirdi.
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Empty, Screen, st as ui } from '../components/ui';
import { fetchHistory, whenText, type HistoryResult, type HistoryTable } from '../lib/history';
import { tx } from '../lib/i18n';
import { useStore } from '../state/Store';
import { colors, fonts } from '../theme';

const OP_TEXT = { insert: 'Kaydı ekledi', update: 'Değiştirdi', delete: 'Kaydı sildi' } as const;

export default function History() {
  const { tbl, id } = useLocalSearchParams<{ tbl: string; id: string }>();
  const table: HistoryTable = tbl === 'clients' ? 'clients' : 'listings';
  const { cloud, me, members, state } = useStore();
  const names = useMemo(() => Object.fromEntries(members.map((m) => [m.userId, m.name])), [members]);
  const [res, setRes] = useState<HistoryResult | null>(null);

  const rec = table === 'clients' ? state.clients.find((c) => c.id === id) : state.listings.find((l) => l.id === id);
  const title = rec ? ('title' in rec ? rec.title : rec.name) : '';

  const load = useCallback(() => {
    if (!id) return;
    setRes(null);
    fetchHistory(table, String(id), names).then(setRes);
  }, [table, id, names]);

  useEffect(() => {
    if (cloud && me) load();
  }, [cloud, me, load]);

  const body = () => {
    if (!cloud || !me) return <Empty text={tx('Değişiklik geçmişi ortak ofis hesabında tutulur. Bu cihazdaki kayıtlar için geçmiş yok.')} />;
    if (!res) return <Empty text={tx('Yükleniyor…')} />;
    if (res.state === 'kapali') return <Empty text={tx('Değişiklik geçmişi henüz açılmadı.')} />;
    if (res.state === 'cevrimdisi')
      return (
        <Card>
          <Text style={ui.body16}>{tx('Geçmiş internet bağlantısı gelince görünür.')}</Text>
          <Button small label={tx('Yeniden dene')} onPress={load} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
        </Card>
      );
    if (res.state === 'hata')
      return (
        <Card>
          <Text style={ui.body16}>{tx('Geçmiş alınamadı: {0}', { 0: res.message })}</Text>
          <Button small label={tx('Yeniden dene')} onPress={load} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
        </Card>
      );
    if (!res.entries.length) return <Empty text={tx('Bu kayıtta henüz bir değişiklik yok.')} />;
    return res.entries.map((e) => (
      <Card key={e.id} style={{ marginBottom: 10 }}>
        <Text style={s.who}>
          {e.by} · {tx(OP_TEXT[e.op])}
        </Text>
        <Text style={ui.meta}>{whenText(e.at)}</Text>
        {e.changes.map((c) => (
          <View key={c.field} style={s.row}>
            <Text style={s.field}>{c.label}</Text>
            <Text style={s.val}>
              <Text style={s.old}>{c.old}</Text>
              {'  →  '}
              <Text style={s.new}>{c.new}</Text>
            </Text>
          </View>
        ))}
      </Card>
    ));
  };

  return (
    <Screen title={tx('Değişiklik geçmişi')} subtitle={title || undefined} back>
      {body()}
    </Screen>
  );
}

const s = StyleSheet.create({
  who: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  row: { marginTop: 8 },
  field: { fontFamily: fonts.medium, fontSize: 13, color: colors.muted },
  val: { fontFamily: fonts.regular, fontSize: 15, color: colors.ink, marginTop: 2 },
  old: { color: colors.muted, textDecorationLine: 'line-through' },
  new: { color: colors.ink },
});
