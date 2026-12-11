import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Answer } from '../components/Answer';
import { whatsapp } from '../components/contact';
import { Hero, HeroLink } from '../components/Hero';
import { Button, Card, Empty, Field, Pill, Section, st as ui } from '../components/ui';
import { STATUS_LABEL, type Appt } from '../data/types';
import { DAYS_SHORT, addDays, dayLabel, fdate, parseDay } from '../lib/format';
import { requestText } from '../lib/messages';
import { freeSlots, hoursFor } from '../lib/slots';
import { useNow, useStore } from '../state/Store';
import { colors, fonts, radius } from '../theme';

const tl = (n?: number) => (n ? `${n.toLocaleString('tr-TR')} TL` : '');

/** Müşteri sayfası: hizmet, gün, boş saat, bilgiler, talep. */
export default function Book() {
  const { r } = useLocalSearchParams<{ r?: string }>();
  const { state, request } = useStore();
  const now = useNow();
  const [svcId, setSvc] = useState(state.services[0]?.id ?? '');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [name, setName] = useState(state.me.name);
  const [phone, setPhone] = useState(state.me.phone);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState<Appt | null>(null);

  const svc = state.services.find((s) => s.id === svcId);
  const days = useMemo(() => Array.from({ length: state.settings.daysAhead }, (_, i) => addDays(i, now)), [state.settings.daysAhead, now]);
  const freeBy = useMemo(() => Object.fromEntries(days.map((d) => [d, svc ? freeSlots(state, d, svc.minutes, now) : []])), [days, svc, state, now]);
  const day = date && freeBy[date]?.length ? date : days.find((d) => freeBy[d]?.length) ?? '';
  const slots = day ? freeBy[day] : [];
  const slot = slots.includes(time) ? time : '';

  if (r)
    return (
      <View style={ui.screen}>
        <Hero title={state.settings.salonName} subtitle="Randevu hatırlatması" />
        <ScrollView contentContainerStyle={{ padding: 18 }}>
          <Answer id={String(r)} />
          <Button label="Randevularım" onPress={() => router.replace('/randevularim')} style={{ marginTop: 12 }} />
        </ScrollView>
      </View>
    );

  const send = () => {
    setErr('');
    if (!svc || !day || !slot) return setErr('Lütfen hizmet, gün ve saat seçin.');
    if (name.trim().length < 2) return setErr('Adınızı yazın.');
    if (phone.replace(/\D/g, '').length < 10) return setErr('WhatsApp numaranızı yazın (ör. 0532 123 45 67).');
    const a = request({ date: day, start: slot, serviceId: svc.id, name, phone, note });
    if (!a) return setErr('Bu saat az önce doldu. Lütfen başka bir saat seçin.');
    setDone(a);
    setTime('');
    setNote('');
  };

  const groups = [
    ['Sabah', slots.filter((t) => t < '12:00')],
    ['Öğleden sonra', slots.filter((t) => t >= '12:00' && t < '17:00')],
    ['Akşam', slots.filter((t) => t >= '17:00')],
  ] as const;

  return (
    <View style={ui.screen}>
      <Hero
        title={state.settings.salonName}
        subtitle="Boş saatlerden birini seçin, randevu talebiniz salona iletilsin."
        right={
          <>
            <HeroLink label="Randevularım" onPress={() => router.push('/randevularim')} />
            <HeroLink label="Salon paneli (deneme)" onPress={() => router.push('/salon')} />
          </>
        }
      />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {done ? (
          <Card style={{ marginTop: 18, borderColor: colors.ok }}>
            <Pill label={STATUS_LABEL[done.status]} />
            <Text style={[ui.h2, { marginTop: 10 }]}>Talebiniz alındı</Text>
            <Text style={[ui.body16, { marginTop: 4 }]}>
              {dayLabel(done.date)}, {fdate(done.date)} · {done.start} · {state.services.find((s) => s.id === done.serviceId)?.name}
            </Text>
            <Text style={[ui.meta, { marginTop: 6 }]}>
              {done.status === 'talep' ? 'Salon onaylayınca WhatsApp\'tan haber verilecek. ' : ''}Randevudan 1 saat önce WhatsApp'tan hatırlatma gelir; oradan onaylayabilir ya da iptal edebilirsiniz.
            </Text>
            <View style={{ gap: 8, marginTop: 12 }}>
              {state.settings.salonPhone ? (
                <Button label="Salona WhatsApp'tan da yaz" icon="chat" onPress={() => whatsapp(state.settings.salonPhone, requestText(done, state.services.find((s) => s.id === done.serviceId)))} />
              ) : null}
              <Button label="Randevularım" onPress={() => router.push('/randevularim')} />
              <Button label="Yeni randevu" kind="primary" onPress={() => setDone(null)} />
            </View>
          </Card>
        ) : (
          <>
            <Section title="1. Hizmet">
              <View style={{ gap: 8 }}>
                {state.services.map((s) => {
                  const on = s.id === svcId;
                  return (
                    <Pressable key={s.id} onPress={() => setSvc(s.id)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[st.svc, on && st.svcOn]}>
                      <Text style={[st.svcName, on && { color: '#fff' }]}>{s.name}</Text>
                      <Text style={[st.svcMeta, on && { color: colors.darkMuted }]}>{s.minutes} dk{s.price ? ` · ${tl(s.price)}` : ''}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </Section>

            <Section title="2. Gün">
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {days.map((d) => {
                  const closed = !hoursFor(state, d)?.open;
                  const n = freeBy[d]?.length ?? 0;
                  const on = d === day;
                  const off = closed || n === 0;
                  return (
                    <Pressable key={d} disabled={off} onPress={() => { setDate(d); setTime(''); }} accessibilityRole="radio" accessibilityState={{ selected: on, disabled: off }} style={[st.day, on && st.dayOn, off && { opacity: 0.45 }]}>
                      <Text style={[st.dayW, on && { color: colors.darkMuted }]}>{d === days[0] ? 'Bugün' : DAYS_SHORT[parseDay(d).getDay()]}</Text>
                      <Text style={[st.dayN, on && { color: '#fff' }]}>{parseDay(d).getDate()}</Text>
                      <Text style={[st.dayF, on && { color: colors.darkMuted }]}>{closed ? 'Kapalı' : n ? `${n} boş` : 'Dolu'}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </Section>

            <Section title={`3. Saat${day ? ` · ${dayLabel(day)}, ${fdate(day)}` : ''}`}>
              {!slots.length ? <Empty text="Önümüzdeki günlerde boş saat yok." /> : groups.map(([g, list]) =>
                list.length ? (
                  <View key={g} style={{ marginBottom: 10 }}>
                    <Text style={[ui.meta, { marginBottom: 6 }]}>{g}</Text>
                    <View style={st.grid}>
                      {list.map((t) => (
                        <Pressable key={t} onPress={() => setTime(t)} accessibilityRole="radio" accessibilityState={{ selected: t === slot }} style={[st.slot, t === slot && st.dayOn]}>
                          <Text style={[st.slotT, t === slot && { color: '#fff' }]}>{t}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null,
              )}
            </Section>

            <Section title="4. Bilgileriniz">
              <Field label="Ad soyad" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
              <Field label="WhatsApp numaranız" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" placeholder="0532 123 45 67" />
              <Field label="Not (isteğe bağlı)" value={note} onChangeText={setNote} placeholder="Örn. kısa kesim, yanlar 2 numara" />
              {err ? <Text style={[ui.meta, { color: colors.red, marginBottom: 10 }]}>{err}</Text> : null}
              <Button label={slot ? `${fdate(day)} ${slot} için talep gönder` : 'Randevu talebi gönder'} kind="primary" onPress={send} />
            </Section>
          </>
        )}
        <Text style={[ui.meta, { marginTop: 24, textAlign: 'center', fontSize: 12 }]}>Deneme sürümü: kayıtlar yalnızca bu telefonda tutulur. Fiyatlar ve kişiler örnektir.</Text>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  svc: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 52, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  svcOn: { backgroundColor: colors.dark, borderColor: colors.dark },
  svcName: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink, flexShrink: 1 },
  svcMeta: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  day: { width: 64, paddingVertical: 8, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center' },
  dayOn: { backgroundColor: colors.dark, borderColor: colors.dark },
  dayW: { fontFamily: fonts.medium, fontSize: 12, color: colors.muted },
  dayN: { fontFamily: fonts.heavy, fontSize: 20, color: colors.ink },
  dayF: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  slot: { width: '23.5%', minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  slotT: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink, fontVariant: ['tabular-nums'] },
});
