import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { ApptRow } from '../../components/rows';
import { Card, IconButton, Screen, st as ui } from '../../components/ui';
import { MONTHS, addDays, dayLabel, parseDay, today } from '../../lib/format';
import { useStore } from '../../state/Store';
import { colors, fonts } from '../../theme';
import { tx } from '../../lib/i18n';

export default function Calendar() {
  const { state } = useStore();
  const t = today();
  const from = addDays(-1);
  const to = addDays(30);
  const upcoming = state.appts.filter((a) => a.date >= from && a.date <= to);
  // Bugün her zaman görünür; diğer günler yalnızca randevu varsa.
  const days = Array.from(new Set([t, ...upcoming.map((a) => a.date)])).sort();
  const older = state.appts.filter((a) => a.date < from).sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  const later = state.appts.filter((a) => a.date > to).length;

  return (
    <Screen
      title={tx('Takvim')}
      subtitle={tx('Önümüzdeki 30 gün · {0} bekleyen randevu', { 0: upcoming.filter((a) => !a.done && a.date >= t).length })}
      right={<IconButton name="plus" label={tx('Randevu ekle')} color={colors.brick} onPress={() => router.push('/randevu')} />}
    >
      <Card style={{ paddingVertical: 4 }}>
        {days.map((d, i) => {
          const ev = upcoming.filter((a) => a.date === d).sort((a, b) => a.time.localeCompare(b.time));
          const dt = parseDay(d);
          return (
            <View key={d} style={[s.day, i > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
              <Text style={[s.dayLabel, d === t && { color: colors.brick }]}>
                {dayLabel(d)} <Text style={s.dayDate}>{dt.getDate()} {tx(MONTHS[dt.getMonth()])}</Text>
              </Text>
              {ev.length ? ev.map((a) => <ApptRow key={a.id} a={a} />) : <Text style={[ui.meta, { paddingVertical: 6 }]}>{tx('Randevu yok')}</Text>}
            </View>
          );
        })}
      </Card>
      {later > 0 && <Text style={[ui.meta, { marginTop: 10 }]}>{tx('30 günden sonra')} {later} {tx('randevu daha var.')}</Text>}
      {older.length > 0 && (
        <View style={{ marginTop: 22 }}>
          <Text style={ui.h2}>{tx('Geçmiş randevular')}</Text>
          <Card style={{ paddingVertical: 4, marginTop: 10 }}>
            {older.slice(0, 20).map((a) => <ApptRow key={a.id} a={a} showDate />)}
          </Card>
        </View>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  day: { paddingVertical: 10 },
  dayLabel: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink, marginBottom: 2 },
  dayDate: { fontFamily: fonts.regular, color: colors.muted, fontSize: 14 },
});
