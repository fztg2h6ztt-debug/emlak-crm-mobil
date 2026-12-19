// Sesli emlak asistanı. Danışman görüşmeyi telefona anlatır; asistan müşteri kartını bulur,
// görüşme notunu, bütçe ve kriterleri, müşteri sıcaklığını ve takip görevini hazırlar, uygun ilanları arar.
// Hiçbir şey danışman "Onayla ve kaydet" demeden yazılmaz. Asistan silmez, mesaj göndermez, ödeme yapmaz.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Button, Card, Chips, Pill, Screen, st as ui } from '../components/ui';
import { NOTE_KINDS, type Client, type NoteKind } from '../data/types';
import { fdate, money, today } from '../lib/format';
import { parseSpeech } from '../lib/asistan/parse';
import { buildPlan, summary, type Plan } from '../lib/asistan/plan';
import { canListen, say, useListen } from '../lib/asistan/ses';
import { canAdd, FREE_LIMITS, usage } from '../lib/plan';
import { SHOW_PAID } from '../lib/storeRules';
import { useStore } from '../state/Store';
import { colors, fonts, radius } from '../theme';

const EXAMPLE = "Bugün Ahmet Bey ile görüştüm. 9 milyon TL bütçesi var. Başakşehir'de 3+1, tercihen site içerisinde daire arıyor. Eşiyle konuşup cuma günü dönüş yapacak.";
type Ready = Extract<Plan, { status: 'ready' }>;

export default function Asistan() {
  const { state, dispatch, plan: tier } = useStore();
  const [text, setText] = useState('');
  const [plan, setPlan] = useState<Plan | null>(null);
  const [noteKind, setNoteKind] = useState<NoteKind>('Telefon');
  const [withTask, setWithTask] = useState(true);
  const [saved, setSaved] = useState<Ready | null>(null);
  const [usedVoice, setUsedVoice] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const voice = useListen((t) => setText(t));
  const listenOk = useMemo(() => canListen(), []);

  const reset = () => {
    setPlan(null);
    setSaved(null);
    setError('');
    setSearch('');
  };

  const understand = (opts: { clientId?: string; createNew?: boolean } = {}) => {
    if (voice.listening) voice.stop();
    const t = text.trim();
    if (!t) return setError('Önce görüşmeyi anlatın ya da yazın.');
    setError('');
    setSaved(null);
    if (opts.createNew && !canAdd('client', tier, usage(state.listings, state.clients))) {
      return setError(SHOW_PAID ? `Ücretsiz sürümde en çok ${FREE_LIMITS.clients} müşteri kaydedilebilir. Yeni kart için Premium'a geçebilir ya da var olan bir kartı seçebilirsiniz.` : `En çok ${FREE_LIMITS.clients} müşteri kaydedilebilir. Var olan bir kartı seçebilirsiniz.`);
    }
    const p = buildPlan(parseSpeech(t), state.clients, state.listings, today(), opts);
    setPlan(p);
    if (p.status === 'ready') {
      setNoteKind(p.note.kind);
      setWithTask(!!p.task);
    }
  };

  const save = (p: Ready) => {
    const note = { ...p.note, kind: noteKind };
    // "Not" seçildiyse gerçek bir görüşme sayılmaz; son görüşme tarihi eskisi gibi kalır.
    const orig = state.clients.find((c) => c.id === p.client.id);
    const client: Client = noteKind === 'Not' ? { ...p.client, last: orig?.last ?? p.client.last } : p.client;
    dispatch({ type: 'saveClient', client });
    dispatch({ type: 'addNote', clientId: client.id, note });
    if (withTask && p.task) dispatch({ type: 'addTask', text: p.task.text, due: p.task.due });
    const done = { ...p, task: withTask ? p.task : undefined };
    setSaved(done);
    setPlan(null);
    setText('');
    if (usedVoice) say(summary(done));
  };

  const mic = () => {
    if (voice.listening) return voice.stop();
    reset();
    setUsedVoice(true);
    voice.start(text);
  };

  return (
    <Screen title="Asistan" subtitle="Görüşmeyi anlatın. Kartı, notu, görevi ve uygun ilanları hazırlarım; siz onaylamadan kaydetmem." back>
      <Card>
        <View style={s.micRow}>
          {listenOk ? (
            <Pressable
              onPress={mic}
              accessibilityRole="button"
              accessibilityLabel={voice.listening ? 'Dinlemeyi bitir' : 'Konuşarak anlat'}
              style={({ pressed }) => [s.mic, voice.listening && s.micOn, pressed && { opacity: 0.8 }]}
            >
              <Icon name="mic" size={30} color="#fff" />
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }}>
            <Text style={ui.h2}>{voice.listening ? 'Dinliyorum…' : listenOk ? 'Konuşmak için dokunun' : 'Görüşmeyi yazın'}</Text>
            <Text style={ui.meta}>
              {voice.listening
                ? 'Bitince mikrofona yeniden dokunun.'
                : listenOk
                  ? 'Kimle görüştüğünüzü, bütçesini, ne aradığını ve ne zaman döneceğini söyleyin.'
                  : 'Bu cihazda konuşma tanıma yok; yazarak da aynı işi yapar.'}
            </Text>
          </View>
        </View>
        <TextInput
          value={text}
          onChangeText={(v) => {
            setText(v);
            if (plan) setPlan(null);
          }}
          multiline
          placeholder={`Örnek: ${EXAMPLE}`}
          placeholderTextColor={colors.darkMuted}
          style={s.input}
          accessibilityLabel="Görüşme"
        />
        {voice.error ? <Text style={s.err}>{voice.error}</Text> : null}
        {error ? <Text style={s.err}>{error}</Text> : null}
        <View style={s.actions}>
          <Button label="Anla" icon="search" kind="primary" onPress={() => understand()} disabled={!text.trim()} style={{ flex: 1 }} />
          {!text ? <Button label="Örneği dene" onPress={() => setText(EXAMPLE)} /> : <Button label="Temizle" onPress={() => (setText(''), reset())} />}
        </View>
      </Card>

      {plan?.status === 'pick' ? <PickClient plan={plan} clients={state.clients} search={search} setSearch={setSearch} onPick={(id) => understand({ clientId: id })} onNew={() => understand({ createNew: true })} /> : null}

      {plan?.status === 'ready' ? (
        <>
          <Card style={s.block}>
            <Text style={ui.h2}>{plan.isNew ? `Yeni kart: ${plan.client.name}` : `${plan.client.name} kartı`}</Text>
            <Text style={ui.meta}>{plan.isNew ? 'Bu adla kayıtlı müşteri yoktu; yeni kart açılacak. Telefonunu sonra ekleyebilirsiniz.' : 'Kaydedince şunlar değişecek:'}</Text>
            {plan.changes.length ? (
              plan.changes.map((c) => (
                <View key={c.label} style={s.change}>
                  <Text style={s.changeLabel}>{c.label}</Text>
                  <Text style={s.changeText}>
                    {c.from && !plan.isNew ? <Text style={s.from}>{c.from}  →  </Text> : null}
                    {c.to}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={[ui.meta, { marginTop: 8 }]}>Kartta değişecek bilgi yok; yalnız not eklenecek.</Text>
            )}
            <View style={s.heat}>
              <Pill label={plan.parsed.heat.value} />
              <Text style={[ui.meta, { flex: 1 }]}>{plan.parsed.heat.reasons.length ? `Sıcaklık: ${plan.parsed.heat.reasons.join(', ')}.` : 'Sıcaklık için yeterli bilgi yok.'}</Text>
            </View>
          </Card>

          <Card style={s.block}>
            <Text style={ui.h2}>Görüşme notu</Text>
            <Text style={[s.noteText]}>{plan.note.text}</Text>
            <Chips label="Görüşme şekli" options={NOTE_KINDS} value={noteKind} onChange={(v) => v && setNoteKind(v)} />
          </Card>

          {plan.task ? (
            <Card style={s.block}>
              <Pressable onPress={() => setWithTask((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: withTask }} style={s.taskRow}>
                <View style={[s.box, withTask && s.boxOn]}>{withTask ? <Icon name="check" size={16} color="#fff" /> : null}</View>
                <View style={{ flex: 1 }}>
                  <Text style={s.changeText}>{plan.task.text}</Text>
                  <Text style={ui.meta}>
                    {fdate(plan.task.due)}
                    {plan.task.defaulted ? ', gün söylenmediği için 3 gün sonraya koydum' : ''}
                  </Text>
                </View>
              </Pressable>
            </Card>
          ) : null}

          <MatchList plan={plan} title={plan.matches.length ? `Uygun ilanlar (${plan.matches.length})` : 'Uygun ilan yok'} />

          <View style={s.actions}>
            <Button label="Onayla ve kaydet" icon="check" kind="primary" onPress={() => save(plan)} style={{ flex: 1 }} />
            <Button label="Vazgeç" onPress={reset} />
          </View>
        </>
      ) : null}

      {saved ? (
        <>
          <Card style={[s.block, s.done]}>
            <Text style={ui.h2}>Kaydedildi</Text>
            <Text style={ui.meta}>{summary(saved)}</Text>
            <View style={s.actions}>
              <Button label="Kartı aç" icon="users" onPress={() => router.push(`/musteri/${saved.client.id}`)} style={{ flex: 1 }} />
              <Button label="Yeni görüşme" icon="mic" onPress={reset} />
            </View>
          </Card>
          <MatchList plan={saved} title={saved.matches.length ? `${saved.client.name} için uygun ilanlar` : 'Şu an uygun ilan yok'} />
        </>
      ) : null}
    </Screen>
  );
}

function PickClient({ plan, clients, search, setSearch, onPick, onNew }: {
  plan: Extract<Plan, { status: 'pick' }>; clients: Client[]; search: string; setSearch: (v: string) => void; onPick: (id: string) => void; onNew: () => void;
}) {
  const q = search.trim().toLocaleLowerCase('tr');
  const list = plan.candidates.length ? plan.candidates : q ? clients.filter((c) => c.name.toLocaleLowerCase('tr').includes(q)).slice(0, 8) : [];
  const title =
    plan.reason === 'many' ? `${plan.parsed.name ?? 'Bu adda'} birden çok müşteri var. Hangisi?` : plan.reason === 'none' ? `${plan.parsed.name} adına kart bulamadım.` : 'Kimle görüştüğünüzü anlayamadım.';
  return (
    <Card style={s.block}>
      <Text style={ui.h2}>{title}</Text>
      {plan.reason !== 'many' ? (
        <TextInput value={search} onChangeText={setSearch} placeholder="Var olan kartı adıyla arayın" placeholderTextColor={colors.darkMuted} style={[s.input, { minHeight: 44, marginTop: 10 }]} />
      ) : null}
      {list.map((c) => (
        <Pressable key={c.id} onPress={() => onPick(c.id)} accessibilityRole="button" style={({ pressed }) => [s.pick, pressed && { opacity: 0.7 }]}>
          <View style={{ flex: 1 }}>
            <Text style={s.changeText}>{c.name}</Text>
            <Text style={ui.meta}>{[c.kind, c.district, c.rooms, c.last ? `son görüşme ${fdate(c.last)}` : ''].filter(Boolean).join(' · ')}</Text>
          </View>
          <Icon name="chevron" size={18} color={colors.muted} />
        </Pressable>
      ))}
      <Button label={plan.parsed.name ? `${plan.parsed.name} için yeni kart aç` : 'Yeni kart aç'} icon="plus" onPress={onNew} style={{ marginTop: 12 }} />
    </Card>
  );
}

function MatchList({ plan, title }: { plan: Ready; title: string }) {
  return (
    <Card style={s.block}>
      <Text style={ui.h2}>{title}</Text>
      {!plan.matches.length ? <Text style={ui.meta}>Portföyde bu bütçe ve kriterlere uyan aktif ilan yok. Yeni ilan girildiğinde Eşleşme sekmesi gösterir.</Text> : null}
      {plan.matches.slice(0, 8).map((m) => (
        <Pressable key={m.listing.id} onPress={() => router.push(`/portfoy/${m.listing.id}`)} accessibilityRole="button" style={({ pressed }) => [s.pick, pressed && { opacity: 0.7 }]}>
          <View style={{ flex: 1 }}>
            <Text style={s.changeText} numberOfLines={1}>{m.listing.title}</Text>
            <Text style={ui.meta}>{[money(m.listing.price, m.listing.currency), m.listing.rooms, m.listing.district].filter(Boolean).join(' · ')}</Text>
            {m.site ? <Pill label="Site içinde" style={{ marginTop: 4 }} /> : null}
          </View>
          <Text style={s.score}>%{m.score}</Text>
        </Pressable>
      ))}
    </Card>
  );
}

const s = StyleSheet.create({
  micRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  mic: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.brick, alignItems: 'center', justifyContent: 'center' },
  micOn: { backgroundColor: colors.solid },
  input: { marginTop: 14, minHeight: 120, textAlignVertical: 'top', fontFamily: fonts.regular, fontSize: 16, color: colors.ink, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, padding: 12 },
  err: { marginTop: 8, fontFamily: fonts.medium, fontSize: 14, color: colors.brick },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  block: { marginTop: 12 },
  change: { marginTop: 10, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  changeLabel: { fontFamily: fonts.medium, fontSize: 13, color: colors.muted },
  changeText: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink, marginTop: 2 },
  from: { fontFamily: fonts.regular, color: colors.muted, textDecorationLine: 'line-through' },
  heat: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  noteText: { fontFamily: fonts.regular, fontSize: 15, color: colors.ink, marginTop: 6, marginBottom: 12, lineHeight: 21 },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.brick, borderColor: colors.brick },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, marginTop: 6 },
  score: { fontFamily: fonts.heavy, fontSize: 18, color: colors.brick },
  done: { borderColor: colors.brick },
});
