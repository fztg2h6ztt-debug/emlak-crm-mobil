import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { Answer } from '../components/Answer';
import { Hero, HeroLink } from '../components/Hero';
import { Button, Empty, Field, Section, st as ui } from '../components/ui';
import { BUSY } from '../data/types';
import { ymd } from '../lib/format';
import { byTime, samePhone } from '../lib/slots';
import { useNow, useStore } from '../state/Store';

/** Müşterinin bu telefondan aldığı randevular; her birinde Geliyorum / Gelemiyorum. */
export default function Mine() {
  const { state } = useStore();
  const now = useNow();
  const [phone, setPhone] = useState(state.me.phone);
  const digits = phone.replace(/\D/g, '');
  const mine = digits.length >= 10 ? state.appts.filter((a) => samePhone(a.phone, phone)).sort(byTime) : [];
  const upcoming = mine.filter((a) => a.date >= ymd(now) && (BUSY.includes(a.status) || a.status === 'iptal' || a.status === 'red'));
  return (
    <View style={ui.screen}>
      <Hero title="Randevularım" subtitle={state.settings.salonName} small right={<HeroLink label="Yeni randevu" onPress={() => router.replace('/')} />} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Section title="Telefon numaranız">
          <Field label="Randevu alırken yazdığınız numara" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="0532 123 45 67" />
        </Section>
        {digits.length < 10 ? (
          <Empty text="Numaranızı yazınca randevularınız burada görünür." />
        ) : upcoming.length ? (
          <View style={{ gap: 10 }}>
            {upcoming.map((a) => <Answer key={a.id} id={a.id} />)}
          </View>
        ) : (
          <>
            <Empty text="Bu numarayla yaklaşan randevu yok." />
            <Button label="Randevu al" kind="primary" onPress={() => router.replace('/')} />
          </>
        )}
        <Text style={[ui.meta, { marginTop: 20, fontSize: 12 }]}>Deneme için örnek numara: 0505 000 00 06</Text>
      </ScrollView>
    </View>
  );
}
