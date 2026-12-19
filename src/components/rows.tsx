import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Appointment, Client, Listing, Task } from '../data/types';
import { budget, fdate, money, today } from '../lib/format';
import { assigneeLabel, teamChoices } from '../lib/tasks';
import type { Match } from '../lib/match';
import type { FollowUp } from '../lib/office';
import { call, whatsapp } from './contact';
import { useStore } from '../state/Store';
import { colors, fonts, radius } from '../theme';
import { FxLine } from './Fx';
import { PhotoViewer } from './PhotoViewer';
import { listingPhotos } from '../lib/rows';
import { ListingPhoto } from './HouseArt';
import { Icon } from './Icon';
import { Chips, IconButton, Pill, ScoreBar, st as ui } from './ui';
import { tx } from '../lib/i18n';
import { dealLabel } from '../lib/features';

export function ListingCard({ l, deal }: { l: Listing; deal?: string }) {
  const pics = listingPhotos(l);
  const [viewing, setViewing] = useState<number | null>(null);
  return (
    <>
    <Pressable onPress={() => router.push(`/portfoy/${l.id}`)} style={({ pressed }) => [s.card, pressed && ui.pressed]} accessibilityRole="button" accessibilityLabel={`${l.title}, ${money(l.price, l.currency)}`}>
      <View>
        {pics.length ? (
          <Pressable onPress={() => setViewing(0)} accessibilityRole="button" accessibilityLabel={tx('{0}, fotoğrafı büyüt', { 0: l.title })}>
            <ListingPhoto listing={l} height={170} />
          </Pressable>
        ) : (
          <ListingPhoto listing={l} height={170} />
        )}
        {pics.length > 1 ? (
          <View style={s.count} pointerEvents="none">
            <Text style={s.countText}>{pics.length} {tx('fotoğraf')}</Text>
          </View>
        ) : null}
        <View style={[s.tag, l.deal === 'Kiralık' && { backgroundColor: colors.brick }]}>
          <Text style={s.tagText}>{tx(dealLabel(l))}</Text>
        </View>
        <Pill label={l.status} style={s.status} />
        {deal ? (
          <View style={s.deal}>
            <Text style={s.dealText}>{tx('Fırsat ·')} {deal}</Text>
          </View>
        ) : null}
      </View>
      <View style={{ padding: 14, gap: 3 }}>
        <Text style={s.price}>
          {money(l.price, l.currency)}
          {l.deal === 'Kiralık' ? <Text style={s.perMonth}> {tx('/ay')}</Text> : null}
        </Text>
        <FxLine amount={l.price} cur={l.currency} style={{ fontSize: 13 }} />
        <Text style={s.title} numberOfLines={2}>{l.title}</Text>
        <Text style={ui.meta}>{[tx(l.type), l.rooms, (l.net ?? l.gross) ? `${l.net ?? l.gross} m²` : '', [l.district, l.hood].filter(Boolean).join(', ')].filter(Boolean).join('  ·  ')}</Text>
      </View>
    </Pressable>
    <PhotoViewer photos={pics} index={viewing} onClose={() => setViewing(null)} title={l.title} />
    </>
  );
}

export function ApptRow({ a, showDate, onDelete }: { a: Appointment; showDate?: boolean; onDelete?: () => void }) {
  const { state, dispatch } = useStore();
  const c = state.clients.find((x) => x.id === a.clientId);
  const l = state.listings.find((x) => x.id === a.listingId);
  return (
    <View style={[s.ev, a.done && { opacity: 0.5 }]}>
      <Text style={s.time} numberOfLines={1}>{a.time}</Text>
      <Pressable style={{ flex: 1 }} onPress={() => router.push({ pathname: '/randevu', params: { id: a.id } })} accessibilityRole="button">
        <Text style={[ui.bold, { fontSize: 16 }, a.done && { textDecorationLine: 'line-through' }]}>
          {tx(a.kind)}
          {c ? <Text style={{ fontFamily: fonts.regular }}> · {c.name}</Text> : null}
        </Text>
        {(l || a.note || showDate) ? (
          <Text style={ui.meta} numberOfLines={2}>{[showDate ? fdate(a.date) : '', l?.title, a.note].filter(Boolean).join(' — ')}</Text>
        ) : null}
      </Pressable>
      {a.kind === 'Yer gösterme' && l ? (
        <IconButton
          name="doc"
          label={tx('Yer gösterme belgesi')}
          color={a.done ? colors.ink : colors.muted}
          onPress={() => router.push({ pathname: '/belge', params: { kind: 'gosterme', listingId: l.id, clientId: a.clientId, day: a.date, time: a.time } })}
        />
      ) : null}
      {onDelete ? (
        <IconButton name="close" label={tx('Randevuyu sil')} color={colors.brick} onPress={onDelete} />
      ) : (
        <IconButton name="check" label={a.done ? tx('Geri al') : tx('Tamamlandı')} color={a.done ? colors.ok : colors.muted} onPress={() => dispatch({ type: 'toggleAppt', id: a.id })} />
      )}
    </View>
  );
}

export function TaskRow({ t }: { t: Task }) {
  const { dispatch, members, me, plan } = useStore();
  const [pick, setPick] = useState(false);
  const late = !t.done && !!t.due && t.due < today();
  // Görev atama Premium'da; ücretsizde var olan atamalar görünür ama yenisi yapılamaz.
  const team = plan === 'premium' ? teamChoices(members, me?.userId) : { ids: [], labels: {} };
  const who = assigneeLabel(t, members, me?.userId);
  return (
    <View style={s.taskWrap}>
    <View style={s.task}>
      <Pressable
        onPress={() => dispatch({ type: 'toggleTask', id: t.id })}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: t.done }}
        style={s.taskHit}
        hitSlop={4}
      >
        <View style={[s.box, t.done && s.boxOn]}>{t.done ? <Icon name="check" size={16} color="#fff" strokeWidth={3} /> : null}</View>
        <View style={{ flex: 1 }}>
          <Text style={[s.taskText, t.done && { textDecorationLine: 'line-through', color: colors.muted }]}>{t.text}</Text>
          {who ? <Text style={[ui.meta, t.to === me?.userId && { color: colors.brick }]}>{who}</Text> : null}
        </View>
      </Pressable>
      <Text style={[s.due, late && { color: colors.brick, fontFamily: fonts.bold }]}>{t.due === today() ? tx('Bugün') : fdate(t.due)}</Text>
      {team.ids.length && !t.done ? <IconButton name="users" label={tx('Görevi birine ata')} onPress={() => setPick((v) => !v)} /> : null}
      <IconButton name="close" label={tx('Sil')} onPress={() => dispatch({ type: 'deleteTask', id: t.id })} />
    </View>
    {pick ? (
      <Chips
        label={tx('Kim yapacak?')}
        options={team.ids}
        labels={team.labels}
        value={t.to ?? ''}
        allowEmpty
        onChange={(v) => {
          const m = members.find((x) => x.userId === v);
          dispatch({ type: 'assignTask', id: t.id, to: v || undefined, toName: m && v !== me?.userId ? m.name : undefined });
          setPick(false);
        }}
      />
    ) : null}
    </View>
  );
}

/** Aranma zamanı gelen müşteri: ara, WhatsApp ya da görüşüldü işareti. */
export function FollowRow({ f }: { f: FollowUp }) {
  const { dispatch } = useStore();
  const c = f.client;
  const when = c.last ? (f.days === 0 ? 'bugün görüşüldü' : `${f.days} gündür görüşülmedi`) : 'hiç görüşülmedi';
  return (
    <View style={s.follow}>
      <Pressable style={{ flex: 1 }} onPress={() => router.push(`/musteri/${c.id}`)} accessibilityRole="button">
        <Text style={[ui.bold, { fontSize: 15 }]} numberOfLines={1}>{c.name}</Text>
        <Text style={ui.meta} numberOfLines={1}>{[c.heat, c.kind, when].join(' · ')}</Text>
      </Pressable>
      {c.tel ? <IconButton name="phone" label={tx('{0} adlı müşteriyi ara', { 0: c.name })} color={colors.ink} onPress={() => call(c.tel)} /> : null}
      {c.tel ? <IconButton name="chat" label={tx('{0} adlı müşteriye WhatsApp', { 0: c.name })} color={colors.ink} onPress={() => whatsapp(c.tel, `Merhaba ${c.name.split(' ')[0]},`)} /> : null}
      <IconButton name="check" label={tx('Görüşüldü')} color={colors.ok} onPress={() => dispatch({ type: 'called', id: c.id })} />
    </View>
  );
}

/** Eşleşme satırı. side, satırda hangi tarafın gösterileceğini seçer. onSend verilirse yanında WhatsApp düğmesi çıkar. */
export function MatchRow({ m, side, onSend, shown }: { m: Match; side: 'both' | 'listing' | 'client'; onSend?: () => void; shown?: string }) {
  const { client: c, listing: l } = m;
  const go = () => (side === 'client' ? router.push(`/musteri/${c.id}`) : router.push(`/portfoy/${l.id}`));
  return (
    <Pressable onPress={go} style={({ pressed }) => [s.match, pressed && ui.pressed]} accessibilityRole="button">
      <View style={{ flex: 1 }}>
        <Text style={[ui.bold, { fontSize: 15 }]} numberOfLines={2}>
          {side === 'both' ? `${c.name} → ${l.title}` : side === 'client' ? c.name : l.title}
        </Text>
        <Text style={ui.meta} numberOfLines={1}>{matchMeta(c, l, side)}</Text>
        {shown ? <Text style={[ui.meta, { color: colors.ok }]}>{shown}</Text> : null}
      </View>
      <ScoreBar score={m.score} />
      {onSend ? <IconButton name="chat" label={tx('WhatsApp\'tan gönder')} color={colors.ink} onPress={onSend} /> : null}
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
  deal: { position: 'absolute', bottom: 10, left: 10, backgroundColor: colors.ok, borderRadius: 6, paddingHorizontal: 9, paddingVertical: 3 },
  dealText: { color: '#fff', fontFamily: fonts.bold, fontSize: 12 },
  count: { position: 'absolute', bottom: 10, right: 10, backgroundColor: 'rgba(20,18,16,0.72)', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  countText: { color: '#fff', fontFamily: fonts.medium, fontSize: 12 },
  price: { fontFamily: fonts.heavy, fontSize: 22, letterSpacing: -0.4, color: colors.ink },
  perMonth: { fontFamily: fonts.medium, fontSize: 14 },
  title: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink, lineHeight: 21 },
  ev: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 8 },
  time: { fontFamily: fonts.heavy, fontSize: 19, width: 64, color: colors.ink, fontVariant: ['tabular-nums'] },
  taskWrap: { borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  task: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  taskHit: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.brick, borderColor: colors.brick },
  taskText: { fontFamily: fonts.regular, fontSize: 16, color: colors.ink },
  due: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  follow: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  match: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
});
