import { useState } from 'react';
import { View } from 'react-native';

import { PremiumLock } from '../../components/Premium';
import { TaskRow } from '../../components/rows';
import { Button, Card, Chips, DayPicker, Empty, Field, Screen, Section } from '../../components/ui';
import { today } from '../../lib/format';
import { myTasks, teamChoices } from '../../lib/tasks';
import { useStore } from '../../state/Store';
import { tx } from '../../lib/i18n';

export default function Tasks() {
  const { state, dispatch, members, me, plan } = useStore();
  const [text, setText] = useState('');
  const [due, setDue] = useState(today());
  const premium = plan === 'premium';
  const team = premium ? teamChoices(members, me?.userId) : { ids: [] as string[], labels: {} as Record<string, string> };
  const [to, setTo] = useState<string>('');
  const [scope, setScope] = useState<'mine' | 'all' | ''>('mine');
  const shown = team.ids.length && scope === 'mine' ? myTasks(state.tasks, me?.userId) : state.tasks;
  const open = shown.filter((t) => !t.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const done = shown.filter((t) => t.done);

  const add = () => {
    const v = text.trim();
    if (!v) return;
    const m = members.find((x) => x.userId === to);
    dispatch({ type: 'addTask', text: v, due, to: to || undefined, toName: m && to !== me?.userId ? m.name : undefined });
    setText('');
    setTo('');
  };

  return (
    <Screen title={tx('Görevler')} subtitle={tx('{0} açık, {1} tamamlandı', { 0: open.length, 1: done.length })}>
      <Card>
        <Field label={tx('Yeni görev')} value={text} onChangeText={setText} placeholder={tx('Örn. Villa için yetki belgesi al')} returnKeyType="done" onSubmitEditing={add} />
        <DayPicker label={tx('Son tarih')} value={due} onChange={setDue} />
        {team.ids.length ? <Chips label={tx('Kim yapacak?')} options={team.ids} labels={team.labels} value={to} onChange={setTo} allowEmpty /> : null}
        <Button label={tx('Görevi ekle')} kind="primary" icon="plus" onPress={add} disabled={!text.trim()} />
      </Card>
      {!premium && members.length > 1 ? (
        <View style={{ marginTop: 12 }}>
          <PremiumLock compact title={tx('Görevi danışmana atayın')} text={tx('Görev atama ve kişiye göre görev listesi Premium\'da.')} />
        </View>
      ) : null}
      {team.ids.length ? (
        <View style={{ marginTop: 14 }}>
          <Chips options={['mine', 'all'] as const} labels={{ mine: 'Bana ait olanlar', all: 'Tüm ofis' }} value={scope} onChange={(v) => setScope(v || 'mine')} />
        </View>
      ) : null}
      <Section title={tx('Yapılacaklar')}>
        <Card style={{ paddingVertical: 4 }}>{open.length ? open.map((t) => <TaskRow key={t.id} t={t} />) : <Empty text={tx('Hepsi bitti.')} />}</Card>
      </Section>
      {done.length > 0 && (
        <Section title={tx('Tamamlananlar')}>
          <Card style={{ paddingVertical: 4 }}>
            {done.map((t) => <TaskRow key={t.id} t={t} />)}
          </Card>
        </Section>
      )}
      <View style={{ height: 8 }} />
    </Screen>
  );
}
