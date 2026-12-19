import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ApptRow } from '../../components/rows';
import { Button, Card, IconButton, MonthGrid, Screen, confirmDelete, st as ui } from '../../components/ui';
import { MONTHS, addDays, dayLabel, parseDay, today } from '../../lib/format';
import { useStore } from '../../state/Store';
import { colors, fonts } from '../../theme';
import { tx } from '../../lib/i18n';

export default function Calendar() {
  const { state, dispatch } = useStore();
  const t = today();
  const [picked, setPicked] = useState(t);
  const [month, setMonth] = useState(t.slice(0, 7));
  // Silme düzeninde her randevunun yanında sil düğmesi çıkar.
  const [del, setDel] = useState(false);
  const marks = useMemo(() => new Set(state.appts.map((a) => a.date)), [state.appts]);
  const from = addDays(-1);
  const to = addDays(30);
  const upcoming = state.appts.filter((a) => a.date >= from && a.date <= to);
  // Bugün her zaman görünür; diğer günler yalnızca randevu varsa.
  const days = Array.from(new Set([t, ...upcoming.map((a) => a.date)])).sort();
  const older = state.appts.filter((a) => a.date < from).sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  // 30 günden sonraki randevular da tarih sırasıyla listelenir.
  const later = state.appts.filter((a) => a.date > to).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const dayEv = state.appts.filter((a) => a.date === picked).sort((a, b) => a.time.localeCompare(b.time));
  const pd = parseDay(picked);
  const remove = (id: string) => confirmDelete(tx('Randevu silinecek.'), () => dispatch({ type: 'deleteAppt', id }));
  const row = (a: (typeof state.appts)[number], showDate?: boolean) => <ApptRow key={a.id} a={a} showDate={showDate} onDelete={del ? () => remove(a.id) : undefined} />;

  return (
    <Screen
      title={tx('Takvim')}
      subtitle={tx('Önümüzdeki 30 gün · {0} bekleyen randevu', { 0: upcoming.filter((a) => !a.done && a.date >= t).length })}
      right={
        <>
          {state.appts.length ? (
            <IconButton name={del ? 'check' : 'trash'} label={del ? tx('Silmeyi bitir') : tx('Randevu sil')} color={del ? colors.ink : colors.muted} onPress={() => setDel((d) => !d)} />
          ) : null}
          <IconButton name="plus" label={tx('Randevu ekle')} color={colors.brick} onPress={() => router.push({ pathname: '/randevu', params: { date: picked } })} />
        </>
      }
    >
      {del ? <Text style={[ui.meta, { marginBottom: 10, color: colors.brick }]}>{tx('Silmek istediğiniz randevunun yanındaki çarpıya dokunun. Bitince sağ üstteki onay işaretine basın.')}</Text> : null}
      <MonthGrid value={picked} onChange={setPicked} marks={marks} month={month} onMonth={setMonth} />
      <View style={s.pickedHead}>
        <Text style={s.dayLabel}>{picked === t ? tx('Bugün') : dayLabel(picked)} <Text style={s.dayDate}>{pd.getDate()} {tx(MONTHS[pd.getMonth()])} {pd.getFullYear()}</Text></Text>
        <Button small icon="plus" label={tx('Bu güne ekle')} onPress={() => router.push({ pathname: '/randevu', params: { date: picked } })} />
      </View>
      <Card style={{ paddingVertical: 4, marginBottom: 22 }}>
        {dayEv.length ? dayEv.map((a) => row(a)) : <Text style={[ui.meta, { paddingVertical: 10 }]}>{tx('Bu gün randevu yok.')}</Text>}
      </Card>

      <Text style={[ui.h2, { marginBottom: 10 }]}>{tx('Önümüzdeki 30 gün')}</Text>
      <Card style={{ paddingVertical: 4 }}>
        {days.map((d, i) => {
          const ev = upcoming.filter((a) => a.date === d).sort((a, b) => a.time.localeCompare(b.time));
          const dt = parseDay(d);
          return (
            <View key={d} style={[s.day, i > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
              <Text style={[s.dayLabel, d === t && { color: colors.brick }]}>
                {dayLabel(d)} <Text style={s.dayDate}>{dt.getDate()} {tx(MONTHS[dt.getMonth()])}</Text>
              </Text>
              {ev.length ? ev.map((a) => row(a)) : <Text style={[ui.meta, { paddingVertical: 6 }]}>{tx('Randevu yok')}</Text>}
            </View>
          );
        })}
      </Card>
      {later.length > 0 && (
        <View style={{ marginTop: 22 }}>
          <Text style={ui.h2}>{tx('Daha sonraki randevular')}</Text>
          <Card style={{ paddingVertical: 4, marginTop: 10 }}>
            {later.slice(0, 60).map((a) => row(a, true))}
          </Card>
        </View>
      )}
      {older.length > 0 && (
        <View style={{ marginTop: 22 }}>
          <Text style={ui.h2}>{tx('Geçmiş randevular')}</Text>
          <Card style={{ paddingVertical: 4, marginTop: 10 }}>
            {older.slice(0, 20).map((a) => row(a, true))}
          </Card>
        </View>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  day: { paddingVertical: 10 },
  pickedHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 14, marginBottom: 8 },
  dayLabel: { flex: 1, fontFamily: fonts.bold, fontSize: 16, color: colors.ink, marginBottom: 2 },
  dayDate: { fontFamily: fonts.regular, color: colors.muted, fontSize: 14 },
});
