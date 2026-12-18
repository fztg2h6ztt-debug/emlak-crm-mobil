import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../../components/Icon';
import { Chips, Empty, IconButton, Pill, st as ui } from '../../components/ui';
import { CLIENT_HEAT, CLIENT_KINDS, type Client } from '../../data/types';
import { budget, fdate, lower, today } from '../../lib/format';
import { matchesForClient } from '../../lib/match';
import { followUps } from '../../lib/office';
import { useStore } from '../../state/Store';
import { colors, fonts } from '../../theme';
import { tx } from '../../lib/i18n';

export default function Clients() {
  const { state } = useStore();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<string>('');
  const [heat, setHeat] = useState<string>('');
  const p = useLocalSearchParams<{ takip?: string }>();
  const [follow, setFollow] = useState(p.takip === '1');
  useEffect(() => {
    if (p.takip === '1') setFollow(true);
  }, [p.takip]);
  const due = useMemo(() => followUps(state.clients, today()), [state.clients]);

  const list = useMemo(() => {
    const k = lower(q.trim());
    const base = follow ? due.map((f) => f.client) : state.clients;
    return base.filter((c) => (!kind || c.kind === kind) && (!heat || c.heat === heat) && (!k || lower([c.name, c.tel, c.district, c.note].join(' ')).includes(k)));
  }, [state.clients, due, follow, q, kind, heat]);

  return (
    <View style={ui.screen}>
      <View style={[ui.head, { paddingTop: insets.top + 10 }]}>
        <View style={{ flex: 1 }}>
          <Text style={ui.title}>{tx('Müşteriler')}</Text>
          <Text style={ui.subtitle}>{state.clients.length} {tx('kayıt ·')} {state.clients.filter((c) => c.heat === 'Sıcak').length} {tx('sıcak')}</Text>
        </View>
        <IconButton name="plus" label={tx('Müşteri ekle')} color={colors.brick} onPress={() => router.push('/musteri-formu')} />
      </View>
      <FlatList
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
        data={list}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ marginBottom: 4 }}>
            <View style={s.search}>
              <Icon name="search" size={18} color={colors.muted} />
              <TextInput value={q} onChangeText={setQ} placeholder={tx('İsim, telefon, ilçe, not')} placeholderTextColor={colors.darkMuted} style={s.searchInput} accessibilityLabel={tx('Ara')} />
            </View>
            <View style={{ height: 12 }} />
            <Chips options={CLIENT_KINDS} value={kind as never} onChange={setKind} allowEmpty />
            <Chips options={CLIENT_HEAT} value={heat as never} onChange={setHeat} allowEmpty />
            <Chips options={['Aranacaklar'] as const} value={follow ? 'Aranacaklar' : ''} onChange={(v) => setFollow(!!v)} allowEmpty labels={{ Aranacaklar: tx('Aranacaklar ({0})', { 0: due.length }) }} />
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        renderItem={({ item }) => <ClientRow c={item} />}
        ListEmptyComponent={<Empty text={state.clients.length ? tx('Bu filtrelere uyan müşteri yok.') : tx('Henüz müşteri yok. Sağ üstteki + ile ekleyin.')} />}
      />
    </View>
  );
}

function ClientRow({ c }: { c: Client }) {
  const { state } = useStore();
  const n = matchesForClient(c, state.listings).length;
  const wants = [c.type, c.rooms, c.district].filter(Boolean).join(', ');
  return (
    <Pressable onPress={() => router.push(`/musteri/${c.id}`)} style={({ pressed }) => [s.row, pressed && ui.pressed]} accessibilityRole="button">
      <View style={s.avatar}>
        <Text style={s.avatarText}>{initials(c.name)}</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={[ui.bold, { fontSize: 16, flexShrink: 1 }]} numberOfLines={1}>{c.name}</Text>
          <Pill label={c.heat} />
        </View>
        <Text style={ui.meta} numberOfLines={1}>{[c.kind, wants].filter(Boolean).join(' · ')}</Text>
        <Text style={ui.meta} numberOfLines={1}>{[budget(c.budMin, c.budMax, c.currency), c.last && `Son görüşme ${fdate(c.last)}`].filter(Boolean).join(' · ')}</Text>
      </View>
      {n > 0 && (
        <View style={s.badge}>
          <Text style={s.badgeText}>{n}</Text>
          <Text style={s.badgeSub}>{tx('ilan')}</Text>
        </View>
      )}
    </Pressable>
  );
}

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toLocaleUpperCase('tr')).join('');

const s = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 12, minHeight: 46 },
  searchInput: { flex: 1, fontSize: 16, color: colors.ink, paddingVertical: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.line, padding: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.dark, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontFamily: fonts.bold, fontSize: 15 },
  badge: { alignItems: 'center', minWidth: 40 },
  badgeText: { fontFamily: fonts.heavy, fontSize: 20, color: colors.brick },
  badgeSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
});
