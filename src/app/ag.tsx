// Ağ sekmesi: ofisler arası portföy ağı.
// Üç bölüm: ağdaki portföyler (kim paylaştı, iletişim, ortak satış talebi), onay veren işletmeler ve talepler.
// Başka ofisten yalnızca ilan bilgisi ve ofisin paylaşmayı seçtiği iletişim numarası görünür.
import { Redirect, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, Linking, Text, View } from 'react-native';

import { call, whatsapp } from '../components/contact';
import { PremiumLock } from '../components/Premium';
import { Button, Card, Chips, Empty, Field, Pill, Screen, SearchSelect, Section, confirmDelete, st as ui } from '../components/ui';
import { BRAND } from '../brand';
import { CAN_REPORT, SHOW_NETWORK } from '../lib/storeRules';
import { REPORT_EMAIL } from '../config';
import { reportMailto } from '../lib/networkBlock';
import { fdate, money } from '../lib/format';
import { clientsForNetworkListing, messageLeaks, networkGoldenVisa, networkMarket, parseShare, type NetworkListing, type NetworkRequest } from '../lib/network';
import { answerRequest, sendRequest, useBlockedOffices, useNetwork } from '../state/network';
import { useStore } from '../state/Store';
import { colors } from '../theme';
import { getLang, tx } from '../lib/i18n';
import { useMarket, type Market } from '../lib/market';
import { ShareAllNetwork } from '../components/ShareAllNetwork';

const TABS = ['portfoy', 'isletme', 'talep'] as const;
const TAB_LABELS = { portfoy: 'Ağdaki portföyler', isletme: 'Onay veren işletmeler', talep: 'Talepler' };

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
function ModerationRow({ officeId, officeName, listing }: { officeId: string; officeName: string; listing?: { id: string; title: string } }) {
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

function BlockedList() {
  const { blocked, unblock } = useBlockedOffices();
  if (!blocked.length) return null;
  return (
    <Section title={tx('Engellediğiniz ofisler')}>
      {blocked.map((b) => (
        <Card key={b.id || b.name} style={{ marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={[ui.bold, { flex: 1 }]}>{b.name || tx('Ofis')}</Text>
          <Button small label={tx('Engeli kaldır')} onPress={() => void unblock(b.id)} />
        </Card>
      ))}
    </Section>
  );
}

function NetworkCard({ n, mine, open, onOpen, onDone }: { n: NetworkListing; mine: number; open: boolean; onOpen: () => void; onDone: (m: string) => void }) {
  const photo = n.photos[0];
  const market = useMarket();
  const abroad = networkMarket(n) !== market;
  const gv = networkGoldenVisa(n);
  // Başka ülkedeki ofise yazarken ortak dil İngilizce; aynı ülkede kendi dilimiz.
  const waText = abroad
    ? `Hello, I am writing about your listing "${n.title}" shared on the Emlak CRM office network.`
    : tx('Merhaba, ofisler arası ağda paylaştığınız "{0}" ilanı hakkında yazıyorum.', { 0: n.title });
  return (
    <Card style={{ marginBottom: 10 }}>
      {photo ? <Image source={{ uri: photo }} style={{ height: 150, borderRadius: 8, marginBottom: 8 }} accessibilityIgnoresInvertColors /> : null}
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

function RequestCard({ r, onChange }: { r: NetworkRequest; onChange: (m: string) => void }) {
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const act = async (s: 'Kabul' | 'Ret' | 'İptal') => {
    setBusy(true);
    setErr('');
    try {
      await answerRequest(r.id, s, reply);
      onChange(s === 'Kabul' ? 'Talep kabul edildi; karşı ofis sizi arayabilir.' : s === 'Ret' ? 'Talep reddedildi.' : 'Talep geri çekildi.');
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const pending = r.status === 'Bekliyor';
  return (
    <Card style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={[ui.bold, { flex: 1, fontSize: 15 }]}>{r.listingTitle}</Text>
        <Pill label={r.status} />
      </View>
      <Text style={ui.meta}>
        {r.incoming ? tx('{0}{1} ortak satış istiyor', { 0: r.otherOffice, 1: r.otherAgent ? ` (${r.otherAgent})` : '' }) : tx('{0} ofisine gönderdiniz', { 0: r.otherOffice })} {tx('· pay %')}{r.sharePct} · {fdate(r.createdAt.slice(0, 10))}
      </Text>
      {r.message ? <Text style={[ui.meta, { color: colors.ink, marginTop: 4 }]}>“{r.message}”</Text> : null}
      {r.reply ? <Text style={[ui.meta, { color: colors.ink, marginTop: 4 }]}>{tx('Cevap: “')}{r.reply}”</Text> : null}
      {r.otherTel ? (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <Button small label={tx('Ara')} icon="phone" style={{ flex: 1 }} onPress={() => call(r.otherTel)} />
          <Button small label={tx('WhatsApp')} icon="chat" style={{ flex: 1 }} onPress={() => whatsapp(r.otherTel, `Merhaba, "${r.listingTitle}" için ortak satış talebi hakkında yazıyorum.`)} />
        </View>
      ) : null}
      {pending && r.incoming ? (
        <View style={{ marginTop: 8 }}>
          <Field label={tx('Cevap (isteğe bağlı)')} value={reply} onChangeText={setReply} maxLength={500} placeholder={tx('Örn. Uygun, yarın 14:00\'te gösterebiliriz.')} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button label={tx('Reddet')} kind="danger" style={{ flex: 1 }} disabled={busy} onPress={() => act('Ret')} />
            <Button label={tx('Kabul et')} kind="primary" style={{ flex: 1 }} disabled={busy} onPress={() => act('Kabul')} />
          </View>
        </View>
      ) : null}
      {pending && !r.incoming ? <Button small label={tx('Talebi geri çek')} style={{ marginTop: 8 }} disabled={busy} onPress={() => act('İptal')} /> : null}
      {err ? <Text style={[ui.meta, { color: colors.brick, marginTop: 6 }]}>{err}</Text> : null}
    </Card>
  );
}

// Telefon uygulamasında ofis ağı, şikayet adresi yazılınca açılır (Apple 1.2; storeRules SHOW_NETWORK).
export default function NetworkRoute() {
  return SHOW_NETWORK ? <NetworkTab /> : <Redirect href="/" />;
}

function NetworkTab() {
  const { state, me } = useStore();
  const net = useNetwork();
  const [tab, setTab] = useState<(typeof TABS)[number]>('portfoy');
  const [q, setQ] = useState('');
  const [district, setDistrict] = useState('');
  const market = useMarket();
  const [country, setCountry] = useState<Market | ''>('');
  const [gvOnly, setGvOnly] = useState(false);
  const [openId, setOpenId] = useState('');
  const [msg, setMsg] = useState('');

  // Önce kendi ülkesinin ilanları; diğer ülke düğmeyle açılır (Türk ofis Golden Visa için Yunanistan evlerini görür).
  const counts = useMemo(() => {
    const c: Record<Market, number> = { TR: 0, GR: 0 };
    for (const n of net.listings) c[networkMarket(n)] += 1;
    return c;
  }, [net.listings]);
  const other: Market = market === 'GR' ? 'TR' : 'GR';
  const ctry: Market = country || market;
  const inCountry = useMemo(() => net.listings.filter((n) => networkMarket(n) === ctry), [net.listings, ctry]);
  const districts = useMemo(() => {
    const loc = getLang() === 'el' ? 'el' : 'tr';
    return [...new Set(inCountry.map((n) => n.district).filter(Boolean))].sort((a, b) => a.localeCompare(b, loc));
  }, [inCountry]);
  const shown = useMemo(() => {
    const t = q.trim().toLocaleLowerCase('tr');
    return inCountry
      .filter((n) => (!district || n.district === district) && (!t || `${n.title} ${n.hood} ${n.officeName}`.toLocaleLowerCase('tr').includes(t)))
      .filter((n) => !(ctry === 'GR' && gvOnly) || networkGoldenVisa(n) !== false)
      .map((n) => ({ n, mine: clientsForNetworkListing(n, state.clients).length }))
      .sort((a, b) => b.mine - a.mine || b.n.created.localeCompare(a.n.created));
  }, [inCountry, q, district, ctry, gvOnly, state.clients]);
  const pending = net.requests.filter((r) => r.incoming && r.status === 'Bekliyor').length;

  if (BRAND.demo || !me)
    return (
      <Screen back title={tx('Ofis ağı')}>
        <Empty text={tx('Ofisler arası portföy ağı, ofis hesabıyla giriş yapınca açılır. Onay veren ofislerin paylaştığı ilanları burada görür, kendi müşterinizle eşleştirip ortak satış talebi gönderirsiniz.')} />
      </Screen>
    );
  if (!net.allowed)
    return (
      <Screen back title={tx('Ofis ağı')}>
        <PremiumLock title={tx('Ofisler arası portföy ağı')} text={tx('Onay veren ofislerin portföylerini görün, ortak satış talebi gönderin.')} nativeText={tx('Ofisler arası portföy ağı bu ofiste açık değil. Yeni kurulan ofislerde ilk 30 gün açıktır.')} />
      </Screen>
    );
  if (net.settings && !net.settings.optin)
    return (
      <Screen back title={tx('Ofis ağı')}>
        <Card>
          <Text style={[ui.bold, { fontSize: 16 }]}>{tx('Ofisler arası paylaşım kapalı')}</Text>
          <Text style={[ui.meta, { marginTop: 4, marginBottom: 10 }]}>
            {me.role === 'owner'
              ? tx('Açınca, onay veren diğer ofislerin paylaştığı ilanları görürsünüz; sizin ilanlarınız ise yalnızca ilan sayfasında tek tek "Ağda paylaş" dediklerinizdir. Mal sahibi, tam adres ve müşteri bilgisi hiçbir ofise görünmez.')
              : tx('Ofis sahibi Ayarlar\'dan ofisler arası paylaşımı açınca bu bölüm kullanılabilir.')}
          </Text>
          {me.role === 'owner' ? <Button label={tx('Ayarlar\'da aç')} kind="primary" icon="gear" onPress={() => router.push('/ayarlar')} /> : null}
        </Card>
      </Screen>
    );

  return (
    <Screen back title={tx('Ofis ağı')} subtitle={tx('{0} portföy, {1} işletme', { 0: net.listings.length, 1: net.offices.length })} right={<Button small label={net.loading ? tx('Yükleniyor') : tx('Yenile')} onPress={net.refresh} disabled={net.loading} />}>
      <Chips options={TABS} value={tab} onChange={(v) => v && setTab(v)} labels={{ ...TAB_LABELS, talep: pending ? tx('Talepler ({0})', { 0: pending }) : 'Talepler' }} />
      {net.error ? <Text style={[ui.meta, { color: colors.brick, marginBottom: 8 }]}>{net.error}</Text> : null}
      {msg ? <Text style={[ui.meta, { color: colors.ok, marginBottom: 8 }]}>{msg}</Text> : null}

      {tab === 'portfoy' ? (
        <>
          <ShareAllNetwork compact />
          {counts[other] > 0 ? (
            <Chips
              label={tx('Ülke')}
              options={[market, other] as const}
              value={ctry}
              onChange={(v) => { setCountry(v || market); setDistrict(''); }}
              labels={{ TR: tx('Türkiye ({0})', { 0: counts.TR }), GR: tx('Yunanistan ({0})', { 0: counts.GR }) }}
            />
          ) : null}
          {ctry === 'GR' && market === 'TR' ? (
            <Text style={[ui.meta, { marginBottom: 8 }]}>{tx('Yunanistan\'daki ofislerin paylaştığı ilanlar. Golden Visa isteyen müşterinize önerebilir, ortak satış talebi gönderebilirsiniz.')}</Text>
          ) : null}
          {ctry === 'GR' ? (
            <Chips options={['gv'] as const} value={gvOnly ? 'gv' : ''} onChange={(v) => setGvOnly(v === 'gv')} allowEmpty labels={{ gv: tx('Yalnız Golden Visa\'ya uygun olanlar') }} />
          ) : null}
          <Field label={tx('Ara')} value={q} onChangeText={setQ} placeholder={tx('Başlık, mahalle ya da ofis adı')} />
          {districts.length > 1 ? <SearchSelect label={tx('İlçe')} options={districts} value={district} onChange={setDistrict} allowEmpty placeholder={tx('Tümü')} /> : null}
          {shown.length ? (
            shown.map(({ n, mine }) => (
              <NetworkCard
                key={n.id}
                n={n}
                mine={mine}
                open={openId === n.id}
                onOpen={() => { setOpenId(n.id); setMsg(''); }}
                onDone={(m) => { setOpenId(''); if (m) { setMsg(m); net.refresh(); } }}
              />
            ))
          ) : (
            <Empty text={net.loading ? tx('Yükleniyor…') : tx('Ağda şu an paylaşılan portföy yok.')} />
          )}
        </>
      ) : null}

      {tab === 'isletme' ? (
        <Section title={tx('Ofis arası paylaşıma onay veren işletmeler')}>
          {net.offices.length ? (
            net.offices.map((o) => (
              <Card key={o.id} style={{ marginBottom: 10 }}>
                <Text style={[ui.bold, { fontSize: 16 }]}>{o.name}</Text>
                <Text style={ui.meta}>{o.shared ? tx('Ağda {0} portföyü var', { 0: o.shared }) : tx('Henüz portföy paylaşmadı')}{o.since ? tx(' · {0} tarihinden beri', { 0: fdate(o.since.slice(0, 10)) }) : ''}</Text>
                {o.tel ? (
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                    <Button small label={tx('Ara')} icon="phone" style={{ flex: 1 }} onPress={() => call(o.tel)} />
                    <Button small label={tx('WhatsApp')} icon="chat" style={{ flex: 1 }} onPress={() => whatsapp(o.tel, 'Merhaba, ofisler arası portföy ağından yazıyorum.')} />
                  </View>
                ) : null}
                <ModerationRow officeId={o.id} officeName={o.name} />
              </Card>
            ))
          ) : (
            <Empty text={tx('Sizden başka onay veren işletme henüz yok.')} />
          )}
          <BlockedList />
        </Section>
      ) : null}

      {tab === 'talep' ? (
        net.requests.length ? (
          net.requests.map((r) => <RequestCard key={r.id} r={r} onChange={(m) => { setMsg(m); net.refresh(); }} />)
        ) : (
          <Empty text={tx('Ortak satış talebi yok. Ağdaki bir portföyde \'Ortak satış talebi\' ile başlatabilirsiniz.')} />
        )
      ) : null}
    </Screen>
  );
}
