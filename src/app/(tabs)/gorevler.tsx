import { useState } from 'react';
import { View } from 'react-native';

import { TaskRow } from '../../components/rows';
import { Button, Card, DayPicker, Empty, Field, Screen, Section } from '../../components/ui';
import { today } from '../../lib/format';
import { useStore } from '../../state/Store';

export default function Tasks() {
  const { state, dispatch } = useStore();
  const [text, setText] = useState('');
  const [due, setDue] = useState(today());
  const open = state.tasks.filter((t) => !t.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const done = state.tasks.filter((t) => t.done);

  const add = () => {
    const v = text.trim();
    if (!v) return;
    dispatch({ type: 'addTask', text: v, due });
    setText('');
  };

  return (
    <Screen title="Görevler" subtitle={`${open.length} açık, ${done.length} tamamlandı`}>
      <Card>
        <Field label="Yeni görev" value={text} onChangeText={setText} placeholder="Örn. Villa için yetki belgesi al" returnKeyType="done" onSubmitEditing={add} />
        <DayPicker label="Son tarih" value={due} onChange={setDue} />
        <Button label="Görevi ekle" kind="primary" icon="plus" onPress={add} disabled={!text.trim()} />
      </Card>
      <Section title="Yapılacaklar">
        <Card style={{ paddingVertical: 4 }}>{open.length ? open.map((t) => <TaskRow key={t.id} t={t} />) : <Empty text="Hepsi bitti." />}</Card>
      </Section>
      {done.length > 0 && (
        <Section title="Tamamlananlar">
          <Card style={{ paddingVertical: 4 }}>
            {done.map((t) => <TaskRow key={t.id} t={t} />)}
          </Card>
        </Section>
      )}
      <View style={{ height: 8 }} />
    </Screen>
  );
}
