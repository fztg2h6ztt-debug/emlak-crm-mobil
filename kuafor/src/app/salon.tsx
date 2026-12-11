import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { call, whatsapp } from '../components/contact';
import { Hero, HeroLink } from '../components/Hero';
import { Button, Card, Chips, DayPicker, Empty, Field, Pill, Section, confirmDelete, st as ui } from '../components/ui';
import { STATUS_LABEL, type Appt } from '../data/types';
import { DAYS, ago, dayLabel, fdate, isTime, ymd } from '../lib/format';
import { appUrl, approvedText, declinedText, reminderText } from '../lib/messages';
import { apptTime, byTime, dayGrid, dueReminders, freeSlots, toMin, toTime } from '../lib/slots';
import { useNow, useStore } from '../state/Store';
import { colors, fonts, radius } from '../theme';

type Tab = 'bugun' | 'takvim' | 'ayarlar';

/** Kuaförün tarafı: talepler, hatırlatmalar, takvim, çalışma saatleri. */
export default function Salon() {
  const [tab, setTab] = useState<Tab>('bugun');
  const { state } = useStore();
  const pending = state.appts.filter((a) => a.status === 'talep').length;
  return (
    <View style={ui.screen}>
      <Hero title="Salon paneli" subtitle={state.settings.salonName} small right={<HeroLink label="Müşteri sayfası" onPress={() => router.replace('/')} />} />
      <View style={st.tabs}>
        {([['bugun', `Bugün${pending ? ` (${pending})` : ''}`], ['takvim', 'Takvim'], ['ayarlar', 'Saatler ve ayarlar']] as const).map(([k, l]) => (
          <Pressable key={k} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} style={[st.tab, tab === k && st.tabOn]}>
            <Text style={[st.tabT, tab === k && { color: '#fff' }]} numberOfLines={1}>{l}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {tab === 'bugun' ? <Today /> : tab === 'takvim' ? <Calendar /> : <SettingsTab />}
      </ScrollView>
    </View>
  );
}

function useActions() {
  const { state, setStatus, markReminded } = useStore();
  const salon = state.settings.salonName;
  const svc = (a: Appt) => state.services.find((s) => s.id === a.serviceId);
  return {
    svc,
    approve: (a: Appt) => { setStatus(a.id, 'onay'); whatsapp(a.phone, approvedText(a, svc(a), salon)); },
    decline: (a: Appt) => confirmDelete(`${a.name} için ${fdate(a.date)} ${a.start} talebi reddedilsin mi? Saat yeniden boşa düşer.`, () => { setStatus(a.id, 'red'); whatsapp(a.phone, declinedText(a, salon)); }, 'Reddet'),
    remind: (a: Appt) => { markReminded(a.id); whatsapp(a.phone, reminderText(a, salon)); },
  };
}

function ApptRow({ a, now, actions = true }: { a: Appt; now: Date; actions?: boolean }) {
  const { setStatus } = useStore();
  const act = useActions();
  const started = apptTime(a) <= now.getTime();
  const left = Math.round((apptTime(a) - now.getTime()) / 60000);
  return (
    <Card style={{ marginBottom: 8 }}>
      <View style={st.rowTop}>
        <Text style={st.time}>{a.start}</Text>
        <View style={{ flex: 1 }}>
          <Text style={ui.bold} numberOfLines={1}>{a.name}</Text>
          <Text style={ui.meta} numberOfLines={1}>{act.svc(a)?.name}{a.date !== ymd(now) ? ` · ${dayLabel(a.date)} ${fdate(a.date)}` : ''}{!started && left < 180 ? ` · ${left} dk sonra` : ''}</Text>
        </View>
        <Pill label={STATUS_LABEL[a.status]} />
      </View>
      {a.note ? <Text style={[ui.meta, { marginTop: 6 }]}>Not: {a.note}</Text> : null}
      {actions && (
        <View style={st.acts}>
          {a.status === 'talep' && <Button small kind="primary" label="Onayla" icon="check" onPress={() => act.approve(a)} />}
          {a.status === 'talep' && <Button small kind="danger" label="Reddet" onPress={() => act.decline(a)} />}
          {a.status === 'onay' && !started && <Button small label="Hatırlat" icon="bell" onPress={() => act.remind(a)} />}
          {['onay', 'hatirlatildi', 'geliyor'].includes(a.status) && started && <Button small label="Geldi" icon="check" onPress={() => setStatus(a.id, 'geldi')} />}
          {['onay', 'hatirlatildi', 'geliyor'].includes(a.status) && started && <Button small label="Gelmedi" onPress={() => setStatus(a.id, 'gelmedi')} />}
          <Button small label="Ara" icon="phone" onPress={() => call(a.phone)} />
        </View>
      )}
    </Card>
  );
}

function Today() {
  const { state } = useStore();
  const now = useNow();
  const act = useActions();
  const today = ymd(now);
  const due = dueReminders(state.appts, now.getTime());
  const requests = state.appts.filter((a) => a.status === 'talep').sort(byTime);
  const todays = state.appts.filter((a) => a.date === today && !['talep', 'red', 'iptal'].includes(a.status)).sort(byTime);
  const freed = state.appts.filter((a) => a.status === 'iptal' && a.answeredAt && now.getTime() - a.answeredAt < 86_400_000 && a.date >= today).sort(byTime);
  const free = freeSlots(state, today, 30, now).length;
  return (
    <>
      <View style={st.stats}>
        <Stat n={requests.length} label="Bekleyen talep" />
        <Stat n={todays.length} label="Bugün randevu" />
        <Stat n={free} label="Bugün boş 30 dk" />
      </View>

      {due.length ? (
        <Section title="Hatırlatma zamanı">
          <Text style={[ui.meta, { marginBottom: 8 }]}>Başlamasına 1 saat ya da daha az kalan onaylı randevular. Dokununca WhatsApp hazır mesajla açılır, siz gönderirsiniz.</Text>
          {due.map((a) => (
            <Card key={a.id} style={{ marginBottom: 8, borderColor: colors.warn }}>
              <View style={st.rowTop}>
                <Text style={st.time}>{a.start}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={ui.bold}>{a.name}</Text>
                  <Text style={ui.meta}>{act.svc(a)?.name} · {Math.max(0, Math.round((apptTime(a) - now.getTime()) / 60000))} dk sonra</Text>
                </View>
              </View>
              <Button kind="primary" icon="chat" label="WhatsApp'tan hatırlat" onPress={() => act.remind(a)} style={{ marginTop: 10 }} />
            </Card>
          ))}
        </Section>
      ) : null}

      <Section title="Onay bekleyen talepler">
        {requests.length ? requests.map((a) => <ApptRow key={a.id} a={a} now={now} />) : <Empty text="Bekleyen talep yok." />}
      </Section>

      <Section title="Bugünkü randevular">
        {todays.length ? todays.map((a) => <ApptRow key={a.id} a={a} now={now} />) : <Empty text={state.hours[now.getDay()]?.open ? 'Bugün randevu yok.' : 'Bugün salon kapalı.'} />}
      </Section>

      {freed.length ? (
        <Section title="İptal eden müşteriler">
          {freed.map((a) => (
            <Card key={a.id} style={{ marginBottom: 8 }}>
              <Text style={ui.bold}>{a.name} gelemeyecek</Text>
              <Text style={ui.meta}>{dayLabel(a.date)} {a.start} yeniden boş · {ago(a.answeredAt!, now.getTime())}</Text>
            </Card>
          ))}
        </Section>
      ) : null}
    </>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={st.stat}>
      <Text style={st.statN}>{n}</Text>
      <Text style={st.statL}>{label}</Text>
    </View>
  );
}

function Calendar() {
  const { state, addBlock, removeBlock } = useStore();
  const now = useNow();
  const [date, setDate] = useState(ymd(now));
  const grid = dayGrid(state, date, now);
  const step = state.settings.step;
  const h = state.hours[new Date(date + 'T12:00').getDay()];
  const dayAppts = state.appts.filter((a) => a.date === date && (a.status === 'iptal' || a.status === 'red')).sort(byTime);
  return (
    <>
      <View style={{ marginTop: 16 }}>
        <DayPicker label="Gün" value={date} onChange={setDate} />
      </View>
      {!h?.open ? (
        <Empty text={`${DAYS[new Date(date + 'T12:00').getDay()]} günleri salon kapalı. Saatler ve ayarlar sekmesinden açabilirsiniz.`} />
      ) : (
        <>
          <Text style={[ui.meta, { marginBottom: 8 }]}>Boş bir saate dokunarak kapatabilirsiniz (izin, özel iş). Kapalı saate dokununca yeniden açılır.</Text>
          {grid.map((c) =>
            c.kind === 'appt' && c.appt ? (
              <ApptRow key={c.start} a={c.appt} now={now} />
            ) : (
              <Pressable
                key={c.start}
                disabled={c.kind === 'past' || c.kind === 'break'}
                onPress={() => (c.kind === 'block' && c.block ? removeBlock(c.block.id) : addBlock({ date, start: c.start, end: toTime(toMin(c.start) + step), note: 'Kapalı' }))}
                accessibilityRole="button"
                style={[st.cell, c.kind === 'block' && { backgroundColor: colors.lineSoft }, (c.kind === 'past' || c.kind === 'break') && { opacity: 0.5 }]}
              >
                <Text style={st.cellT}>{c.start}</Text>
                <Text style={[ui.meta, c.kind === 'free' && { color: colors.ok }]}>
                  {c.kind === 'free' ? 'Boş · kapatmak için dokunun' : c.kind === 'block' ? `${c.block?.note || 'Kapalı'} · açmak için dokunun` : c.kind === 'break' ? 'Ara' : 'Geçti'}
                </Text>
              </Pressable>
            ),
          )}
          {dayAppts.length ? (
            <Section title="Bu gün iptal olanlar">
              {dayAppts.map((a) => <ApptRow key={a.id} a={a} now={now} actions={false} />)}
            </Section>
          ) : null}
        </>
      )}
    </>
  );
}

function TimeBox({ value, onChange, label }: { value?: string; onChange: (v: string) => void; label: string }) {
  const [v, setV] = useState(value ?? '');
  const ok = !v || isTime(v);
  return (
    <TextInput
      value={v}
      onChangeText={setV}
      onBlur={() => (isTime(v) || v === '' ? onChange(v) : setV(value ?? ''))}
      placeholder="--:--"
      placeholderTextColor={colors.darkMuted}
      accessibilityLabel={label}
      keyboardType="numbers-and-punctuation"
      maxLength={5}
      style={[st.timeBox, !ok && { borderColor: colors.red }]}
    />
  );
}

function SettingsTab() {
  const { state, setHours, setSettings, setService, reset } = useStore();
  const s = state.settings;
  const order = [1, 2, 3, 4, 5, 6, 0];
  const link = appUrl();
  return (
    <>
      <Section title="Çalışma saatleri">
        <Text style={[ui.meta, { marginBottom: 8 }]}>Açılış, kapanış ve öğle arası. Müşteri yalnızca bu saatlerdeki boşlukları görür.</Text>
        {order.map((w) => {
          const h = state.hours[w];
          return (
            <Card key={w} style={{ marginBottom: 8, paddingVertical: 10 }}>
              <View style={st.rowTop}>
                <Text style={[ui.bold, { width: 92 }]}>{DAYS[w]}</Text>
                <Pressable onPress={() => setHours(w, { open: !h.open })} accessibilityRole="switch" accessibilityState={{ checked: h.open }} style={[st.toggle, h.open && st.toggleOn]}>
                  <Text style={[st.toggleT, h.open && { color: '#fff' }]}>{h.open ? 'Açık' : 'Kapalı'}</Text>
                </Pressable>
              </View>
              {h.open && (
                <View style={st.hoursRow}>
                  <TimeBox label={`${DAYS[w]} açılış`} value={h.start} onChange={(v) => v && setHours(w, { start: v })} />
                  <Text style={ui.meta}>–</Text>
                  <TimeBox label={`${DAYS[w]} kapanış`} value={h.end} onChange={(v) => v && setHours(w, { end: v })} />
                  <Text style={[ui.meta, { marginLeft: 6 }]}>Ara</Text>
                  <TimeBox label={`${DAYS[w]} ara başlangıcı`} value={h.breakStart} onChange={(v) => setHours(w, { breakStart: v || undefined })} />
                  <Text style={ui.meta}>–</Text>
                  <TimeBox label={`${DAYS[w]} ara bitişi`} value={h.breakEnd} onChange={(v) => setHours(w, { breakEnd: v || undefined })} />
                </View>
              )}
            </Card>
          );
        })}
      </Section>

      <Section title="Randevu kuralları">
        <Chips label="Saat aralığı" options={['15', '30'] as const} labels={{ 15: '15 dakika', 30: '30 dakika' }} value={String(s.step) as '15' | '30'} onChange={(v) => v && setSettings({ step: Number(v) })} />
        <Chips label="Müşteri kaç gün ilerisini görsün" options={['7', '14', '30'] as const} labels={{ 7: '7 gün', 14: '14 gün', 30: '30 gün' }} value={String(s.daysAhead) as '7' | '14' | '30'} onChange={(v) => v && setSettings({ daysAhead: Number(v) })} />
        <Chips label="Talepler" options={['onay', 'oto'] as const} labels={{ onay: 'Ben onaylayayım', oto: 'Otomatik onaylansın' }} value={s.autoApprove ? 'oto' : 'onay'} onChange={(v) => v && setSettings({ autoApprove: v === 'oto' })} />
      </Section>

      <Section title="Hizmetler">
        {state.services.map((x) => (
          <Card key={x.id} style={{ marginBottom: 8, paddingVertical: 10 }}>
            <Text style={ui.bold}>{x.name}</Text>
            <View style={st.hoursRow}>
              <Text style={ui.meta}>Süre</Text>
              <Chips options={['15', '30', '45', '60'] as const} value={String(x.minutes) as '15'} onChange={(v) => v && setService(x.id, { minutes: Number(v) })} />
            </View>
            <View style={st.hoursRow}>
              <Text style={ui.meta}>Fiyat (TL)</Text>
              <TextInput defaultValue={x.price ? String(x.price) : ''} keyboardType="number-pad" onEndEditing={(e) => setService(x.id, { price: Number(e.nativeEvent.text.replace(/\D/g, '')) || undefined })} onBlur={(e: any) => setService(x.id, { price: Number(String(e?.target?.value ?? x.price ?? '').replace(/\D/g, '')) || undefined })} style={[st.timeBox, { width: 90 }]} accessibilityLabel={`${x.name} fiyatı`} />
            </View>
          </Card>
        ))}
      </Section>

      <Section title="WhatsApp">
        <Field label="Salonun WhatsApp numarası" defaultValue={s.salonPhone} onEndEditing={(e) => setSettings({ salonPhone: e.nativeEvent.text })} onBlur={(e: any) => e?.target?.value !== undefined && setSettings({ salonPhone: e.target.value })} keyboardType="phone-pad" placeholder="0532 123 45 67" />
        <Text style={ui.meta}>Yazılırsa müşteri, talebinden sonra salona WhatsApp'tan da yazabilir. Onay, ret ve hatırlatma mesajları bu telefondaki WhatsApp'ı hazır metinle açar; gönder tuşuna siz basarsınız.</Text>
      </Section>

      {link ? (
        <Section title="Müşteri bağlantısı">
          <Card>
            <Text style={[ui.body16, { fontSize: 14 }]} selectable>{link}/</Text>
            <Text style={[ui.meta, { marginTop: 6 }]}>Instagram profiline ya da WhatsApp durumuna koyulabilir. Deneme sürümünde talepler yalnızca bu telefonda görünür.</Text>
          </Card>
        </Section>
      ) : null}

      <Section title="Deneme verileri">
        <Button label="Örnek verilere dön" kind="danger" onPress={() => confirmDelete('Bu telefondaki tüm randevular ve ayarlar silinip örnek veriler yeniden yüklensin mi?', reset, 'Sıfırla')} />
      </Section>
    </>
  );
}

const st = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 6, paddingHorizontal: 18, paddingTop: 14 },
  tab: { flex: 1, minHeight: 40, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  tabOn: { backgroundColor: colors.dark, borderColor: colors.dark },
  tabT: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
  stats: { flexDirection: 'row', gap: 8, marginTop: 16 },
  stat: { flex: 1, backgroundColor: colors.dark, borderRadius: radius.md, padding: 12 },
  statN: { fontFamily: fonts.heavy, fontSize: 26, color: '#fff' },
  statL: { fontFamily: fonts.regular, fontSize: 12, color: colors.darkMuted },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  time: { fontFamily: fonts.heavy, fontSize: 18, color: colors.ink, width: 56, fontVariant: ['tabular-nums'] },
  acts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  cell: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 12, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, borderStyle: 'dashed', backgroundColor: colors.surface, marginBottom: 6 },
  cellT: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink, width: 52, fontVariant: ['tabular-nums'] },
  toggle: { marginLeft: 'auto', paddingHorizontal: 14, minHeight: 34, borderRadius: 999, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
  toggleOn: { backgroundColor: colors.ok, borderColor: colors.ok },
  toggleT: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted },
  hoursRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  timeBox: { width: 62, minHeight: 38, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, textAlign: 'center', fontFamily: fonts.medium, fontSize: 15, color: colors.ink, backgroundColor: colors.surface },
});
