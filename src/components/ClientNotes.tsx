import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { NOTE_KINDS, type Client, type NoteKind } from '../data/types';
import { addDays, fdate, today, uid } from '../lib/format';
import { useStore } from '../state/Store';
import { colors } from '../theme';
import { Button, Card, Chips, Empty, Field, IconButton, Section, confirmDelete, st as ui } from './ui';
import { tx } from '../lib/i18n';

const SHOW = 5;

/** Müşteri sayfasındaki görüşme notu geçmişi: yeni not yazma ve eski notları okuma. */
export function ClientNotes({ c }: { c: Client }) {
  const { dispatch } = useStore();
  const [text, setText] = useState('');
  const [kind, setKind] = useState<NoteKind>('Telefon');
  const [day, setDay] = useState<'Bugün' | 'Dün'>('Bugün');
  const [all, setAll] = useState(false);
  const notes = c.notes ?? [];
  const list = all ? notes : notes.slice(0, SHOW);
  const t = today();

  const add = () => {
    const v = text.trim();
    if (!v) return;
    dispatch({ type: 'addNote', clientId: c.id, note: { id: uid(), date: day === 'Dün' ? addDays(-1) : t, kind, text: v } });
    setText('');
    setDay('Bugün');
  };
  const remove = (noteId: string) => confirmDelete(tx('Bu görüşme notu silinecek.'), () => dispatch({ type: 'deleteNote', clientId: c.id, noteId }));

  return (
    <Section title={notes.length ? tx('Görüşme notları ({0})', { 0: notes.length }) : tx('Görüşme notları')}>
      <Card>
        <Field label={tx('Yeni not')} value={text} onChangeText={setText} placeholder={tx('Ne konuşuldu, sonraki adım ne?')} multiline maxLength={2000} />
        <Chips options={NOTE_KINDS} value={kind} onChange={(v) => v && setKind(v)} />
        <View style={s.row}>
          <Chips options={['Bugün', 'Dün'] as const} value={day} onChange={(v) => v && setDay(v)} />
          <Button small label={tx('Notu kaydet')} icon="plus" kind="primary" onPress={add} disabled={!text.trim()} style={{ marginLeft: 'auto' }} />
        </View>
      </Card>
      {notes.length ? (
        <Card style={{ marginTop: 10, paddingVertical: 4 }}>
          {list.map((n) => (
            <View key={n.id} style={s.note}>
              <View style={{ flex: 1 }}>
                <Text style={ui.meta}>{[n.date === t ? 'Bugün' : `${fdate(n.date)} ${n.date.slice(0, 4)}`, n.kind, n.by].filter(Boolean).join(' · ')}</Text>
                <Text style={[ui.body16, { fontSize: 15, marginTop: 2 }]} selectable>{n.text}</Text>
              </View>
              <IconButton name="trash" label={tx('Notu sil')} color={colors.muted} onPress={() => remove(n.id)} />
            </View>
          ))}
          {notes.length > SHOW ? (
            <Button small label={all ? tx('Daha az göster') : tx('Tümünü göster ({0})', { 0: notes.length })} onPress={() => setAll(!all)} style={{ alignSelf: 'flex-start', marginVertical: 8 }} />
          ) : null}
        </Card>
      ) : (
        <Card style={{ marginTop: 10 }}><Empty text={tx('Henüz görüşme notu yok.')} /></Card>
      )}
    </Section>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
});
