// Eşleşme: talepleri (alıcı, kiracı) portföyle karşılaştıran motor.
// Başlat'a basınca bütün talepler bütün aktif ve opsiyonlu ilanlarla yeniden karşılaştırılır;
// bir önceki çalışmadan bu yana çıkan eşleşmeler "Yeni" diye işaretlenir.
// Favoriler ve son çalışma bu telefonda saklanır (veritabanına yazılmaz).
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { whatsapp } from '../components/contact';
import { Icon } from '../components/Icon';
import { Button, Card, Chips, Empty, IconButton, Pill, ScoreBar, Screen, st as ui } from '../components/ui';
import { ago, budget, money } from '../lib/format';
import { favoriteMatches, matchesForClient, matchKey, matchReasons, runEngine, type EngineRun, type Match } from '../lib/match';
import { listingShareText } from '../lib/share';
import { usePref } from '../state/prefs';
import { useStore } from '../state/Store';
import { colors, fonts, radius } from '../theme';
import { tx } from '../lib/i18n';

const TABS = ['eslesmeler', 'musteri', 'favoriler'] as const;
type Tab = (typeof TABS)[number];

export default function Matching() {
  const { state } = useStore();
  const [tab, setTab] = useState<Tab>('eslesmeler');
  const [lastRun, setLastRun] = usePref<EngineRun | null>('match-engine-run', null);
  const [favs, setFavs] = usePref<string[]>('match-favorites', []);
  // Ekrana girildiğinde önceki çalışmaya göre sonuç gösterilir; Başlat yeni bir çalışma kaydeder.
  const [shownRun, setShownRun] = useState<EngineRun | null | undefined>(undefined);
  const base = shownRun === undefined ? lastRun : shownRun;
  const res = useMemo(() => runEngine(state.clients, state.listings, base), [state.clients, state.listings, base]);
  const [flash, setFlash] = useState('');

  const start = () => {
    const now = runEngine(state.clients, state.listings, lastRun);
    setShownRun(lastRun);
    setLastRun({ at: new Date().toISOString(), keys: now.matches.map(matchKey) });
    setFlash(
      now.matches.length
        ? `${now.seekers} talep, ${now.open} ilan karşılaştırıldı: ${now.matches.length} eşleşme${lastRun ? `, ${now.fresh.size} yeni` : ''}.`
        : `${now.seekers} talep, ${now.open} ilan karşılaştırıldı: eşleşme çıkmadı.`,
    );
    setTab('eslesmeler');
  };
  const favSet = new Set(favs);
  const toggleFav = (k: string) => setFavs((old) => (old.includes(k) ? old.filter((x) => x !== k) : [k, ...old].slice(0, 300)));
  const favList = favoriteMatches(favs, state.clients, state.listings);
  const send = (m: Match) =>
    m.client.tel && whatsapp(m.client.tel, `Merhaba ${m.client.name.split(' ')[0]}, size uygun olabilecek bir ilan:\n\n${listingShareText(m.listing, state.office)}`);

  const noSeekers = res.seekers === 0;

  return (
    <Screen title={tx('Eşleşme')} subtitle={tx('Talepleri portföyünüzle karşılaştırır: bütçe, tip, oda ve ilçe. %50 ve üzeri gösterilir.')} back right={<Button small label={tx('Harita')} icon="map" onPress={() => router.push("/harita?f=eslesen")} />}>
      <View style={s.engine}>
        <View style={s.engineIcon}>
          <Icon name="star" size={22} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.engineTitle}>{tx('Eşleşme motoru')}</Text>
          <Text style={s.engineMeta}>{lastRun ? tx('Son çalışma {0}', { 0: ago(Date.parse(lastRun.at)) }) : tx('Henüz çalıştırılmadı')}</Text>
        </View>
        <Button label={tx('Başlat')} kind="primary" icon="search" onPress={start} disabled={noSeekers} />
      </View>
      {flash ? <Text style={[ui.meta, { marginTop: 8 }]}>{flash}</Text> : null}

      {noSeekers ? (
        <Card style={s.empty}>
          <View style={s.emptyIcon}>
            <Icon name="users" size={30} color={colors.brick} />
          </View>
          <Text style={[ui.h2, { textAlign: 'center', marginTop: 12 }]}>{tx('Talep yok')}</Text>
          <Text style={[ui.meta, { textAlign: 'center', marginTop: 4 }]}>{tx('Eşleştirmek için alıcı ya da kiracı müşteri ekleyin; aradığı tip, oda, ilçe ve bütçeyi yazın.')}</Text>
          <Button label={tx('İlk talebi ekle')} icon="plus" kind="primary" style={{ marginTop: 14, alignSelf: 'center' }} onPress={() => router.push('/musteri-formu')} />
        </Card>
      ) : (
        <>
          <View style={{ marginTop: 14 }}>
            <Chips
              options={TABS}
              value={tab}
              onChange={(v) => v && setTab(v)}
              labels={{ eslesmeler: tx('Eşleşmeler ({0})', { 0: res.matches.length }), musteri: 'Müşteriye göre', favoriler: tx('Favoriler ({0})', { 0: favList.length }) }}
            />
          </View>

          {tab === 'eslesmeler' ? (
            <>
              {res.matches.length === 0 ? <Empty text={tx('Şu an tutan eşleşme yok. Taleplerde bütçe ya da ilçeyi genişletmeyi önerin.')} /> : null}
              {res.matches.map((m) => {
                const k = matchKey(m);
                return <MatchCard key={k} m={m} fresh={res.fresh.has(k)} fav={favSet.has(k)} onFav={() => toggleFav(k)} onSend={m.client.tel ? () => send(m) : undefined} />;
              })}
              {res.unmatched.length ? (
                <Card style={{ marginTop: 6 }}>
                  <Text style={ui.meta}>{tx('Uygun ilanı olmayan talepler')}</Text>
                  <Text style={[ui.bold, { fontSize: 15, marginTop: 4 }]}>{res.unmatched.map((c) => c.name).join(', ')}</Text>
                  <Text style={[ui.meta, { marginTop: 4 }]}>{tx('Müşteri kartında "sahibinden\'de ara" ile dışarıdaki ilanlara bakabilirsiniz.')}</Text>
                </Card>
              ) : null}
            </>
          ) : null}

          {tab === 'musteri' ? <ByClient onFav={toggleFav} favSet={favSet} onSend={send} /> : null}

          {tab === 'favoriler' ? (
            favList.length ? (
              favList.map((m) => {
                const k = matchKey(m);
                return <MatchCard key={k} m={m} fav onFav={() => toggleFav(k)} onSend={m.client.tel ? () => send(m) : undefined} />;
              })
            ) : (
              <Empty text={tx('Favori yok. Bir eşleşmedeki yıldıza dokunarak buraya ekleyin.')} />
            )
          ) : null}
        </>
      )}
    </Screen>
  );
}

function ByClient({ onFav, favSet, onSend }: { onFav: (k: string) => void; favSet: Set<string>; onSend: (m: Match) => void }) {
  const { state } = useStore();
  const seekers = state.clients
    .filter((c) => c.kind === 'Alıcı' || c.kind === 'Kiracı')
    .map((c) => ({ c, ms: matchesForClient(c, state.listings) }))
    .sort((a, b) => (b.ms[0]?.score ?? 0) - (a.ms[0]?.score ?? 0));
  return (
    <>
      {seekers.map(({ c, ms }) => (
        <Card key={c.id} style={{ marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={[ui.h2, { flexShrink: 1 }]} numberOfLines={1}>{c.name}</Text>
            <Pill label={c.heat} />
            <View style={{ flex: 1 }} />
            <Button small label={tx('Kart')} onPress={() => router.push(`/musteri/${c.id}`)} />
          </View>
          <Text style={[ui.meta, { marginTop: 4, marginBottom: 4 }]}>{[c.kind, c.type, c.rooms, c.district, budget(c.budMin, c.budMax, c.currency)].filter(Boolean).join(' · ')}</Text>
          {ms.length ? (
            ms.map((m) => {
              const k = matchKey(m);
              return (
                <View key={k} style={s.row}>
                  <Pressable style={{ flex: 1 }} onPress={() => router.push(`/portfoy/${m.listing.id}`)} accessibilityRole="button">
                    <Text style={[ui.bold, { fontSize: 15 }]} numberOfLines={2}>{m.listing.title}</Text>
                    <Text style={ui.meta} numberOfLines={1}>{[money(m.listing.price, m.listing.currency), m.listing.rooms, m.listing.district].filter(Boolean).join('  ·  ')}</Text>
                  </Pressable>
                  <ScoreBar score={m.score} />
                  <IconButton name="star" label={favSet.has(k) ? tx('Favoriden çıkar') : tx('Favorilere ekle')} color={favSet.has(k) ? colors.warn : colors.muted} onPress={() => onFav(k)} />
                  {c.tel ? <IconButton name="chat" label={tx('WhatsApp\'tan gönder')} color={colors.ink} onPress={() => onSend(m)} /> : null}
                </View>
              );
            })
          ) : (
            <Empty text={tx('Uygun ilan yok. Kriterleri genişletmeyi önerin.')} />
          )}
        </Card>
      ))}
    </>
  );
}

function MatchCard({ m, fresh, fav, onFav, onSend }: { m: Match; fresh?: boolean; fav: boolean; onFav: () => void; onSend?: () => void }) {
  const { client: c, listing: l } = m;
  return (
    <Card style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {fresh ? (
              <View style={s.new}>
                <Text style={s.newText}>{tx('Yeni')}</Text>
              </View>
            ) : null}
            <Text style={[ui.bold, { fontSize: 15, flexShrink: 1 }]} numberOfLines={1}>{c.name}</Text>
          </View>
          <Pressable onPress={() => router.push(`/portfoy/${l.id}`)} accessibilityRole="button">
            <Text style={[ui.body16, { fontSize: 15, marginTop: 2 }]} numberOfLines={2}>{l.title}</Text>
          </Pressable>
          <Text style={[ui.meta, { marginTop: 2 }]} numberOfLines={1}>{money(l.price, l.currency)}</Text>
        </View>
        <ScoreBar score={m.score} />
      </View>
      <View style={s.reasons}>
        {matchReasons(c, l).map((r) => (
          <View key={r} style={[s.reason, /\(istenen|aşıyor|altında|başka/.test(r) && s.reasonOff]}>
            <Text style={[s.reasonText, /\(istenen|aşıyor|altında|başka/.test(r) && { color: colors.warn }]}>{r}</Text>
          </View>
        ))}
      </View>
      <View style={s.actions}>
        <Button small label={tx('Müşteri')} icon="users" onPress={() => router.push(`/musteri/${c.id}`)} style={{ flex: 1 }} />
        {onSend ? <Button small label={tx('Gönder')} icon="chat" onPress={onSend} style={{ flex: 1 }} /> : null}
        <IconButton name="star" label={fav ? tx('Favoriden çıkar') : tx('Favorilere ekle')} color={fav ? colors.warn : colors.muted} onPress={onFav} />
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  engine: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14 },
  engineIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brick, alignItems: 'center', justifyContent: 'center' },
  engineTitle: { fontFamily: fonts.bold, fontSize: 17, color: colors.ink },
  engineMeta: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted, marginTop: 2 },
  empty: { marginTop: 16, alignItems: 'stretch', paddingVertical: 24 },
  emptyIcon: { alignSelf: 'center', width: 64, height: 64, borderRadius: 32, backgroundColor: colors.brickBg, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  new: { backgroundColor: colors.ok, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  newText: { color: '#fff', fontFamily: fonts.bold, fontSize: 11 },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  reason: { backgroundColor: colors.okBg, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  reasonOff: { backgroundColor: colors.warnBg },
  reasonText: { fontFamily: fonts.medium, fontSize: 12, color: colors.ok },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
});
