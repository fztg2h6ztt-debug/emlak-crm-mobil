import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text } from 'react-native';

import { whatsapp } from '../components/contact';
import { Picker } from '../components/Picker';
import { Button, Chips, DayPicker, Field, Screen, confirmDelete, st as ui } from '../components/ui';
import { APPT_KINDS, type Appointment } from '../data/types';
import { isTime, today, uid } from '../lib/format';
import { apptReminderText } from '../lib/office';
import { useStore } from '../state/Store';
import { colors } from '../theme';

const TIMES = ['09:00', '10:00', '10:30', '11:00', '12:00', '13:30', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'];

export default function AppointmentForm() {
  const p = useLocalSearchParams<{ id?: string; clientId?: string; listingId?: string }>();
  const { state, dispatch } = useStore();
  const existing = p.id ? state.appts.find((a) => a.id === p.id) : undefined;
  const [f, setF] = useState<Appointment>(
    existing ?? { id: uid(), date: today(), time: '10:00', kind: 'Yer gösterme', clientId: p.clientId ?? '', listingId: p.listingId ?? '', note: '', done: false },
  );
  const [error, setError] = useState('');
  const set = <K extends keyof Appointment>(k: K, v: Appointment[K]) => setF((o) => ({ ...o, [k]: v }));

  const save = () => {
    if (!isTime(f.time)) return setError('Saati SS:DD biçiminde yazın, örn. 14:30.');
    dispatch({ type: 'saveAppt', appt: f });
    router.back();
  };
  const remove = () =>
    confirmDelete('Randevu silinecek.', () => {
      dispatch({ type: 'deleteAppt', id: f.id });
      router.back();
    });

  const client = state.clients.find((c) => c.id === f.clientId);
  const clients = [...state.clients].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  const listings = state.listings.filter((l) => l.status === 'Aktif' || l.status === 'Opsiyonlu' || l.id === f.listingId);

  return (
    <Screen
      title={existing ? 'Randevuyu düzenle' : 'Yeni randevu'}
      back
      footer={
        <>
          {existing ? <Button label="Sil" icon="trash" kind="danger" onPress={remove} /> : null}
          <Button label="Kaydet" kind="primary" style={{ flex: 1 }} onPress={save} />
        </>
      }
    >
      <Chips label="Tür" options={APPT_KINDS} value={f.kind as never} onChange={(v) => v && set('kind', v)} />
      <DayPicker label="Tarih" value={f.date} onChange={(v) => set('date', v)} />
      <Field label="Saat" value={f.time} onChangeText={(v) => set('time', v)} placeholder="14:30" keyboardType="numbers-and-punctuation" maxLength={5} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} style={{ marginTop: -6, marginBottom: 14 }}>
        {TIMES.map((t) => (
          <Pressable key={t} onPress={() => set('time', t)} style={[ui.chip, f.time === t && ui.chipOn]}>
            <Text style={[ui.chipText, f.time === t && { color: '#fff' }]}>{t}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <Text style={ui.label}>Müşteri</Text>
      <Picker
        items={clients.map((c) => ({ id: c.id, title: c.name, sub: [c.kind, c.tel].filter(Boolean).join(' · ') }))}
        value={f.clientId}
        onChange={(v) => set('clientId', v)}
        empty="Müşteri yok"
      />
      <Text style={ui.label}>Portföy</Text>
      <Picker
        items={listings.map((l) => ({ id: l.id, title: l.title, sub: [l.deal, l.district].join(' · ') }))}
        value={f.listingId}
        onChange={(v) => set('listingId', v)}
        empty="Aktif portföy yok"
      />
      <Field label="Not" value={f.note} onChangeText={(v) => set('note', v)} multiline />
      {client?.tel && isTime(f.time) ? (
        <Button
          small
          label="Müşteriye WhatsApp'tan hatırlat"
          icon="chat"
          style={{ alignSelf: 'flex-start', marginBottom: 14 }}
          onPress={() => whatsapp(client.tel, apptReminderText(f, client, state.listings.find((l) => l.id === f.listingId), state.office))}
        />
      ) : null}
      {error ? <Text style={[ui.bold, { color: colors.brick }]}>{error}</Text> : null}
    </Screen>
  );
}
