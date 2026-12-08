import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Appointment, Client, Listing, Task } from '../data/types';
import { budget, fdate, money, today } from '../lib/format';
import type { Match } from '../lib/match';
import { useStore } from '../state/Store';
import { colors, fonts, radius } from '../theme';
import { ListingPhoto } from './HouseArt';
import { Icon } from './Icon';
import { IconButton, Pill, ScoreBar, st as ui } from './ui';

export function ListingCard({ l }: { l: Listing }) {
  return (
    <Pressable onPress={() => router.push(`/portfoy/${l.id}`)} style={({ pressed }) => [s.card, pressed && ui.pressed]} accessibilityRole="button" accessibilityLabel={`${l.title}, ${money(l.price, l.currency)}`}>
      <View>
        <ListingPhoto listing={l} height={170} />
        <View style={[s.tag, l.deal === 'Kiralık' && { backgroundColor: colors.brick }]}>
          <Text style={s.tagText}>{l.deal}</Text>
        </View>
        <Pill label={l.status} style={s.status} />
      </View>
      <View style={{ padding: 14, gap: 3 }}>
        <Text style={s.price}>
          {money(l.price, l.currency)}
          {l.deal === 'Kiralık' ? <Text style={s.perMonth}> /ay</Text> : null}
        </Text>
        <Text style={s.title} numberOfLines={2}>{l.title}</Text>
        <Text style={ui.meta}>{[l.type, l.rooms, (l.net ?? l.gross) ? `${l.net ?? l.gross} m²` : '', [l.district, l.hood].filter(Boolean).join(', ')].filter(Boolean).join('  ·  ')}</Text>
      </View>
    </Pressable>
  );
}

export function ApptRow({ a, showDate }: { a: Appointment; showDate?: boolean }) {
  const { state, dispatch } = useStore();
  const c = state.clients.find((x) => x.id === a.clientId);
  const l = state.listings.find((x) => x.id === a.listingId);
  return (
    <View style={[s.ev, a.done && { opacity: 0.5 }]}>
      <Text style={s.time} numberOfLines={1}>{a.time}</Text>
      <Pressable style={{ flex: 1 }} onPress={() => router.push({ pathname: '/randevu', params: { id: a.id } })} accessibilityRole="button">
        <Text style={[ui.bold, { fontSize: 16 }, a.done && { textDecorationLine: 'line-through' }]}>
          {a.kind}
          {c ? <Text style={{ fontFamily: fonts.regular }}> · {c.name}</Text> : null}
        </Text>
        {(l || a.note || showDate) ? (
          <Text style={ui.meta} numberOfLines={2}>{[showDate ? fdate(a.date) : '', l?.title, a.note].filter(Boolean).join(' — ')}</Text>
        ) : null}
      </Pressable>
      <IconButton name="check" label={a.done ? 'Geri al' : 'Tamamlandı'} color={a.done ? colors.ok : colors.muted} onPress={() => dispatch({ type: 'toggleAppt', id: a.id })} />
    </View>
  );
}

export function TaskRow({ t }: { t: Task }) {
  const { dispatch } = useStore();
  const late = !t.done && !!t.due && t.due < today();
  return (
    <View style={s.task}>
      <Pressable
        onPress={() => dispatch({ type: 'toggleTask', id: t.id })}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: t.done }}
        style={s.taskHit}
        hitSlop={4}
      >
        <View style={[s.box, t.done && s.boxOn]}>{t.done ? <Icon name="check" size={16} color="#fff" strokeWidth={3} /> : null}</View>
        <Text style={[s.taskText, t.done && { textDecorationLine: 'line-through', color: colors.muted }]}>{t.text}</Text>
      </Pressable>
      <Text style={[s.due, late && { color: colors.brick, fontFamily: fonts.bold }]}>{t.due === today() ? 'Bugün' : fdate(t.due)}</Text>
      <IconButton name="close" label="Sil" onPress={() => dispatch({ type: 'deleteTask', id: t.id })} />
    </View>
  );
}

/** Eşleşme satırı. side, satırda hangi tarafın gösterileceğini seçer. */
export function MatchRow({ m, side }: { m: Match; side: 'both' | 'listing' | 'client' }) {
  const { client: c, listing: l } = m;
  const go = () => (side === 'client' ? router.push(`/musteri/${c.id}`) : router.push(`/portfoy/${l.id}`));
  return (
    <Pressable onPress={go} style={({ pressed }) => [s.match, pressed && ui.pressed]} accessibilityRole="button">
      <View style={{ flex: 1 }}>
        <Text style={[ui.bold, { fontSize: 15 }]} numberOfLines={2}>
          {side === 'both' ? `${c.name} → ${l.title}` : side === 'client' ? c.name : l.title}
        </Text>
        <Text style={ui.meta} numberOfLines={1}>{matchMeta(c, l, side)}</Text>
      </View>
      <ScoreBar score={m.score} />
    </Pressable>
  );
}

const matchMeta = (c: Client, l: Listing, side: string) =>
  side === 'client' ? [c.tel, budget(c.budMin, c.budMax, c.currency)].filter(Boolean).join('  ·  ') : [money(l.price, l.currency), l.rooms, l.district].filter(Boolean).join('  ·  ');

const s = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, overflow: 'hidden', marginBottom: 14 },
  tag: { position: 'absolute', top: 10, left: 10, backgroundColor: colors.dark, borderRadius: 6, paddingHorizontal: 9, paddingVertical: 3 },
  tagText: { color: '#fff', fontFamily: fonts.bold, fontSize: 13 },
  status: { position: 'absolute', top: 10, right: 10 },
  price: { fontFamily: fonts.heavy, fontSize: 22, letterSpacing: -0.4, color: colors.ink },
  perMonth: { fontFamily: fonts.medium, fontSize: 14 },
  title: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink, lineHeight: 21 },
  ev: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 8 },
  time: { fontFamily: fonts.heavy, fontSize: 19, width: 64, color: colors.ink, fontVariant: ['tabular-nums'] },
  task: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  taskHit: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.brick, borderColor: colors.brick },
  taskText: { flex: 1, fontFamily: fonts.regular, fontSize: 16, color: colors.ink },
  due: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  match: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
});
