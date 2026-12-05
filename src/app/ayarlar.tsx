import { useState } from 'react';
import { Text, View } from 'react-native';

import { shareText } from '../components/contact';
import { Button, Card, Field, Screen, Section, confirmDelete, st as ui } from '../components/ui';
import { parseBackup, useStore } from '../state/Store';
import { colors } from '../theme';

export default function Settings() {
  const { state, dispatch } = useStore();
  const [office, setOffice] = useState(state.office);
  const [saved, setSaved] = useState(false);
  const [backup, setBackup] = useState('');
  const [msg, setMsg] = useState('');

  const saveOffice = () => {
    dispatch({ type: 'setOffice', office: { name: office.name.trim() || 'Emlak Ofisi', agent: office.agent.trim(), tel: office.tel.trim() } });
    setSaved(true);
  };
  const doImport = () => {
    const s = parseBackup(backup);
    if (!s) return setMsg('Geçersiz yedek metni.');
    dispatch({ type: 'import', state: s });
    setBackup('');
    setMsg(`Yedek yüklendi: ${s.listings.length} ilan, ${s.clients.length} müşteri.`);
  };

  return (
    <Screen title="Ayarlar ve yedek" back>
      <Card>
        <Field label="Ofis adı" value={office.name} onChangeText={(v) => { setOffice({ ...office, name: v }); setSaved(false); }} />
        <Field label="Danışman adı" value={office.agent} onChangeText={(v) => { setOffice({ ...office, agent: v }); setSaved(false); }} />
        <Field label="Ofis telefonu" value={office.tel} onChangeText={(v) => { setOffice({ ...office, tel: v }); setSaved(false); }} keyboardType="phone-pad" />
        <Text style={[ui.meta, { marginBottom: 12 }]}>Bu bilgiler paylaşılan ilan metninin altına eklenir.</Text>
        <Button label={saved ? 'Kaydedildi' : 'Kaydet'} kind="primary" onPress={saveOffice} disabled={saved} />
      </Card>

      <Section title="Yedekleme">
        <Card>
          <Text style={[ui.body16, { marginBottom: 12 }]}>
            Kayıtlar bu telefonda saklanır: {state.listings.length} ilan, {state.clients.length} müşteri, {state.appts.length} randevu, {state.tasks.length} görev.
            Telefon değiştirirken yedeği kendinize gönderin, yeni telefonda buraya yapıştırın.
          </Text>
          <Button label="Yedeği paylaş" icon="share" onPress={() => shareText(JSON.stringify(state))} />
          <View style={{ height: 14 }} />
          <Field label="Yedek metnini yapıştırın" value={backup} onChangeText={setBackup} multiline placeholder='{"office":…}' />
          <Button label="Yedeği yükle" onPress={doImport} disabled={!backup.trim()} />
          {msg ? <Text style={[ui.bold, { marginTop: 10, color: msg.startsWith('Geçersiz') ? colors.brick : colors.ok }]}>{msg}</Text> : null}
        </Card>
      </Section>

      <Section title="Veriler">
        <Card style={{ gap: 10 }}>
          <Button label="Örnek verileri yükle" onPress={() => confirmDelete('Mevcut kayıtların yerine örnek veriler gelecek.', () => dispatch({ type: 'loadSample' }))} />
          <Button label="Tüm verileri sil" kind="danger" icon="trash" onPress={() => confirmDelete('Tüm ilan, müşteri, randevu ve görevler silinecek.', () => dispatch({ type: 'clearAll' }))} />
        </Card>
      </Section>
    </Screen>
  );
}
