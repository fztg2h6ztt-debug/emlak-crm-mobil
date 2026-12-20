// Ofis ağındaki bir ilanın kartı: fotoğraf, bilgiler, paylaşan ofis, arama ve ortak satış talebi, şikayet ve engelleme.
// Ofis ağı ekranında ve Portföy > Bana paylaşılan sekmesinde kullanılır.
import { useState } from 'react';
import { Image, Linking, Text, View } from 'react-native';

import { call, whatsapp } from './contact';
import { Button, Card, Field, Pill, confirmDelete, st as ui } from './ui';
import { CAN_REPORT } from '../lib/storeRules';
import { REPORT_EMAIL } from '../config';
import { reportMailto } from '../lib/networkBlock';
import { money } from '../lib/format';
import { messageLeaks, networkGoldenVisa, networkMarket, parseShare, type NetworkListing } from '../lib/network';
import { sendRequest, useBlockedOffices } from '../state/network';
import { useStore } from '../state/Store';
import { colors } from '../theme';
import { tx } from '../lib/i18n';
import { useMarket } from '../lib/market';
import { useDesktop } from '../lib/desktop';

function RequestForm({ n, onDone }: { n: NetworkListing; onDone: (msg: string) => void }) {
  const { state } = useStore();
  const [share, setShare] = useState('50');
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const leak = messageLeaks(text, state.clients);
  const send = async () => {
    const p = parseShare(share);
    if (p == null) return setErr(tx('Komisyon payını 1 ile 100 arasında yazın.'));
    setBusy(true);
    setErr('');
    try {
      await sendRequest(n.id, p, text);
      onDone(`Talep ${n.officeName} ofisine gönderildi.`);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ marginTop: 10 }}>
      <Field label={tx('Teklif ettiğiniz komisyon payı (%)')} value={share} onChangeText={setShare} keyboardType="decimal-pad" placeholder={tx('Örn. 50')} />
      <Field label={tx('Mesaj (isteğe bağlı)')} value={text} onChangeText={setText} multiline maxLength={500} placeholder={tx('Örn. 3+1 arayan, bütçesi uygun bir alıcım var; bu hafta gösterebilir miyiz?')} />
      <Text style={[ui.meta, { marginBottom: 6, color: leak ? colors.brick : colors.muted }]}>
        {leak ? tx('{0} Müşteri bilgisini talep kabul edildikten sonra telefonda paylaşmanızı öneririm.', { 0: leak }) : tx('Müşterinizin adını ya da telefonunu yazmayın; talep kabul edilince iki ofis doğrudan görüşür.')}
      </Text>
      {err ? <Text style={[ui.meta, { color: colors.brick, marginBottom: 6 }]}>{err}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label={tx('Vazgeç')} style={{ flex: 1 }} onPress={() => onDone('')} />
        <Button label={busy ? tx('Gönderiliyor…') : tx('Talebi gönder')} kind="primary" style={{ flex: 1 }} disabled={busy} onPress={send} />
      </View>
    </View>
  );
}

/** Şikayet (e-posta) ve engelleme: Apple 1.2. Engellenen ofis bu cihazda bir daha görünmez. */
export function ModerationRow({ officeId, officeName, listing }: { officeId: string; officeName: string; listing?: { id: string; title: string } }) {
  const { block } = useBlockedOffices();
  const report = () =>
    Linking.openURL(reportMailto(REPORT_EMAIL, listing ? { kind: 'ilan', officeName, title: listing.title, id: listing.id } : { kind: 'ofis', officeName, id: officeId })).catch(() => {});
  const doBlock = () =>
    confirmDelete(tx('{0} engellenecek; ilanları ve talepleri bu cihazda bir daha görünmez. Ayarlardan geri alabilirsiniz.', { 0: officeName }), () => void block({ id: officeId, name: officeName }), 'Engelle');
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 18, marginTop: 10 }}>
      {CAN_REPORT ? <Text style={[ui.meta, { textDecorationLine: 'underline' }]} onPress={report} accessibilityRole="button">{tx('Şikayet et')}</Text> : null}
      <Text style={[ui.meta, { textDecorationLine: 'underline' }]} onPress={doBlock} accessibilityRole="button">{tx('Ofisi engelle')}</Text>
    </View>
  );
}

export function NetworkCard({ n, mine, open, onOpen, onDone }: { n: NetworkListing; mine: number; open: boolean; onOpen: () => void; onDone: (m: string) => void }) {
  const photo = n.photos[0];
  // Bilgisayarda fotoğraf kart boyunca gerilmez; en fazla 480 px genişlikte durur.
  const desktop = useDesktop();
  const market = useMarket();
  const abroad = networkMarket(n) !== market;
  const gv = networkGoldenVisa(n);
  // Başka ülkedeki ofise yazarken ortak dil İngilizce; aynı ülkede kendi dilimiz.
  const waText = abroad
    ? `Hello, I am writing about your listing "${n.title}" shared on the ValenCRM office network.`
    : tx('Merhaba, ofisler arası ağda paylaştığınız "{0}" ilanı hakkında yazıyorum.', { 0: n.title });
  return (
    <Card style={{ marginBottom: 10 }}>
      {photo ? <Image source={{ uri: photo }} style={{ height: desktop ? 240 : 150, width: '100%', maxWidth: desktop ? 480 : undefined, borderRadius: 8, marginBottom: 8 }} accessibilityIgnoresInvertColors /> : null}
      <Text style={[ui.bold, { fontSize: 16 }]}>{n.title}</Text>
      <Text style={ui.meta}>{[tx(n.deal), tx(n.type), n.rooms, n.gross ? `${n.gross} m²` : '', [n.district, n.hood].filter(Boolean).join(' / ')].filter(Boolean).join(' · ')}</Text>
      <Text style={[ui.bold, { fontSize: 16, marginTop: 4 }]}>{money(n.price, n.currency)}{n.deal === 'Kiralık' ? tx(' /ay') : ''}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
        <Text style={[ui.meta, { flex: 1 }]}>{tx('Paylaşan:')} <Text style={ui.bold}>{n.officeName}</Text></Text>
        {mine ? <Pill label={tx('{0} müşterinize uygun', { 0: mine })} /> : null}
      </View>
      {gv ? <Pill label={tx('Golden Visa\'ya uygun görünüyor')} style={{ alignSelf: 'flex-start', marginTop: 6 }} /> : null}
      {n.officeTel ? (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <Button small label={tx('Ara')} icon="phone" style={{ flex: 1 }} onPress={() => call(n.officeTel)} />
          <Button small label={tx('WhatsApp')} icon="chat" style={{ flex: 1 }} onPress={() => whatsapp(n.officeTel, waText)} />
        </View>
      ) : null}
      {open ? <RequestForm n={n} onDone={onDone} /> : <Button small label={tx('Ortak satış talebi')} icon="link" kind="primary" style={{ marginTop: 8 }} onPress={onOpen} />}
      <ModerationRow officeId={n.officeId} officeName={n.officeName} listing={{ id: n.id, title: n.title }} />
    </Card>
  );
}

