import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { call, shareText, whatsapp } from '../../components/contact';
import { PremiumLock } from '../../components/Premium';
import { ListingPhoto } from '../../components/HouseArt';
import { ListingTools } from '../../components/ListingTools';
import { PhotoViewer } from '../../components/PhotoViewer';
import { PanoramaViewer } from '../../components/PanoramaViewer';
import { Icon } from '../../components/Icon';
import { NetworkToggle } from '../../components/NetworkToggle';
import { Offers } from '../../components/Offers';
import { MatchRow } from '../../components/rows';
import { Button, Card, Empty, IconButton, Pill, Screen, Section, confirmDelete, st as ui } from '../../components/ui';
import { fdate, money, today } from '../../lib/format';
import { AUTH_WARN_DAYS, CLOSED, authLeft, authLeftText } from '../../lib/office';
import { listingPhotos } from '../../lib/rows';
import { featureGroup } from '../../lib/features';
import { cleanPanoramas, tourLink } from '../../lib/tour';
import { matchesForListing } from '../../lib/match';
import { listingShareText, sahibindenLink, sahibindenText } from '../../lib/share';
import { dealText } from '../../lib/deals';
import { canUse } from '../../lib/plan';
import { REPORT_EVERY } from '../../lib/ownerReport';
import { SHOW_NETWORK, SHOW_PAID } from '../../lib/storeRules';
import { useAlerts } from '../../state/alerts';
import { FxLine, FxNote } from '../../components/Fx';
import { useStore } from '../../state/Store';
import { colors, fonts } from '../../theme';
import { tx } from '../../lib/i18n';
import { useMarket } from '../../lib/market';
import { BALCONY, dealLabel, KITCHEN, oneOf, plainFeatures } from '../../lib/features';

export default function ListingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, dispatch, plan, logoUrl, cloud, me } = useStore();
  const premium = plan === 'premium';
  const { deals } = useAlerts();
  const [viewing, setViewing] = useState<number | null>(null);
  const [touring, setTouring] = useState<number | null>(null);
  const gr = useMarket() === 'GR';
  const l = state.listings.find((x) => x.id === id);
  if (!l) return <Screen title={tx('İlan bulunamadı')} back><Empty text={tx('Bu ilan silinmiş olabilir.')} /></Screen>;

  const matches = matchesForListing(l, state.clients);
  const appts = state.appts.filter((a) => a.listingId === l.id).sort((a, b) => b.date.localeCompare(a.date));
  const facts: [string, string | number | undefined][] = [
    ['Tip', l.type], ['Oda', l.rooms], ['Brüt / net', l.gross == null && l.net == null ? '' : `${l.gross ?? '—'} / ${l.net ?? '—'} m²`], ['Kat', [l.floor, l.floors != null ? `${l.floors} katlı bina` : ''].filter(Boolean).join(' · ')], ['Bina yaşı', l.age], ['Mutfak', oneOf(l.features, KITCHEN)], ['Balkon', oneOf(l.features, BALCONY)],
    ['Isıtma', l.heat], ['Konum', [l.hood, l.district, l.city].filter(Boolean).join(', ')], ['Eklenme', fdate(l.created)],
    ...(gr && l.ada ? [['KAEK', l.ada] as [string, string]] : []),
  ];
  // Devren, mutfak ve balkon ayrı satırlarda; özellik listesinde tekrar gösterilmez.
  const feats = plainFeatures(l);
  const text = listingShareText(l, state.office);
  const pics = listingPhotos(l);
  const panos = cleanPanoramas(l.panoramas);
  const tour = tourLink(l.tourUrl);
  const left = authLeft(l, today());
  const authWarn = left != null && left <= AUTH_WARN_DAYS && !CLOSED(l) && l.status !== 'Pasif';
  const sb = sahibindenLink(l.sahibinden);
  const buyer = l.buyerId ? state.clients.find((c) => c.id === l.buyerId) : undefined;
  const shownTo = new Set(state.appts.filter((a) => a.listingId === l.id && a.done && a.kind === 'Yer gösterme').map((a) => a.clientId));
  const remove = () =>
    confirmDelete(tx('"{0}" silinecek. Bu ilana bağlı randevular kalır, yalnızca ilanla bağlantıları kalkar.', { 0: l.title }), () => {
      dispatch({ type: 'deleteListing', id: l.id });
      router.dismissTo('/portfoy');
    });

  return (
    <Screen
      title={l.title}
      back
      right={
        <View style={{ flexDirection: 'row' }}>
          <IconButton name="trash" label={tx('Sil')} color={colors.brick} onPress={remove} />
          <IconButton name="edit" label={tx('Düzenle')} color={colors.ink} onPress={() => router.push({ pathname: '/ilan-formu', params: { id: l.id } })} />
        </View>
      }
      footer={
        <>
          <Button label={tx('Paylaş')} icon="share" style={{ flex: 1 }} onPress={() => shareText(text)} />
          <Button label={tx('Randevu')} icon="cal" kind="primary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/randevu', params: { listingId: l.id } })} />
        </>
      }
    >
      {pics.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginTop: 6 }}>
          {pics.map((u, i) => (
            <Pressable key={u + i} onPress={() => setViewing(i)} accessibilityRole="button" accessibilityLabel={tx('{0}, fotoğraf {1}/{2}, büyütmek için dokunun', { 0: l.title, 1: i + 1, 2: pics.length })} style={({ pressed }) => pressed && ui.pressed}>
              <Image source={{ uri: u }} style={s.galleryImg} accessibilityIgnoresInvertColors />
            </Pressable>
          ))}
        </ScrollView>
      ) : pics.length === 1 ? (
        <Pressable onPress={() => setViewing(0)} style={({ pressed }) => [s.photo, pressed && ui.pressed]} accessibilityRole="button" accessibilityLabel={tx('{0}, fotoğrafı büyütmek için dokunun', { 0: l.title })}>
          <ListingPhoto listing={l} height={220} />
        </Pressable>
      ) : (
        <View style={s.photo}>
          <ListingPhoto listing={l} height={220} />
        </View>
      )}
      {pics.length > 1 ? <Text style={[ui.meta, { marginTop: 6 }]}>{pics.length} {tx('fotoğraf, kaydırarak bakın, büyütmek için dokunun')}</Text> : null}
      <PhotoViewer photos={pics} index={viewing} onClose={() => setViewing(null)} title={l.title} />
      <View style={s.priceRow}>
        <Text style={s.price}>
          {money(l.price, l.currency)}
          {l.deal === 'Kiralık' ? <Text style={{ fontSize: 15, fontFamily: fonts.medium }}> {tx('/ay')}</Text> : null}
        </Text>
        <Pill label={dealLabel(l)} />
        <Pill label={l.status} />
      </View>
      <FxLine amount={l.price} cur={l.currency} style={{ fontSize: 15 }} />
      {l.gross && l.deal === 'Satılık' && l.type !== 'Arsa' ? <Text style={ui.meta}>{tx('m² başına')} {money(Math.round(l.price / l.gross), l.currency)} {tx('(brüt)')}</Text> : null}
      <FxNote style={{ marginTop: 2 }} />

      <Card style={{ marginTop: 14 }}>
        <View style={s.facts}>
          {facts.filter(([, v]) => v !== '' && v != null).map(([k, v]) => (
            <View key={k} style={s.fact}>
              <Text style={ui.meta}>{k}</Text>
              <Text style={[ui.bold, { fontSize: 15 }]}>{String(v)}</Text>
            </View>
          ))}
        </View>
        {feats.length ? (
          <View style={{ marginTop: 14 }}>
            <Text style={ui.meta}>{featureGroup(l.type)?.title ?? tx('Özellikler')}</Text>
            <View style={s.feats}>
              {feats.map((x) => (
                <Text key={x} style={s.feat}>✓ {tx(x)}</Text>
              ))}
            </View>
          </View>
        ) : null}
        {l.desc ? <Text style={[ui.body16, { marginTop: 12 }]}>{l.desc}</Text> : null}
      </Card>

      {panos.length || tour.url ? (
        <Section title={tx('3D gezinti')}>
          <Card>
            {panos.length ? (
              <>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {panos.map((u, i) => (
                    <Pressable key={u + i} onPress={() => setTouring(i)} accessibilityRole="button" accessibilityLabel={tx('{0}, 360° fotoğraf {1}/{2}, gezmek için dokunun', { 0: l.title, 1: i + 1, 2: panos.length })} style={({ pressed }) => pressed && ui.pressed}>
                      <Image source={{ uri: u }} style={s.panoImg} accessibilityIgnoresInvertColors />
                      <View style={s.panoTag}>
                        <Icon name="cube" size={14} color="#fff" />
                        <Text style={s.panoTagText}>360°</Text>
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
                <Text style={[ui.meta, { marginTop: 8 }]}>{tx('Dokunun, parmakla sağa sola sürükleyerek odayı gezin.')}</Text>
              </>
            ) : null}
            {tour.url ? (
              <View style={s.contactRow}>
                <Button small label={tx('3D turu aç ({0})', { 0: tour.label })} icon="cube" style={{ flex: 1 }} onPress={() => Linking.openURL(tour.url!).catch(() => {})} />
              </View>
            ) : null}
          </Card>
          <PanoramaViewer urls={panos} index={touring} onClose={() => setTouring(null)} title={l.title} />
        </Section>
      ) : null}

      <ListingTools l={l} plan={plan} />

      {CLOSED(l) && (l.closedAt || l.closedPrice || buyer || l.commission) ? (
        <Section title={l.status === 'Kiralandı' ? tx('Kira kapanışı') : tx('Satış kapanışı')}>
          <Card>
            <View style={s.facts}>
              {l.closedAt ? <View style={s.fact}><Text style={ui.meta}>{tx('Tarih')}</Text><Text style={[ui.bold, { fontSize: 15 }]}>{fdate(l.closedAt)} {l.closedAt.slice(0, 4)}</Text></View> : null}
              {l.closedPrice ? <View style={s.fact}><Text style={ui.meta}>{l.status === 'Kiralandı' ? tx('Aylık kira') : tx('Satış bedeli')}</Text><Text style={[ui.bold, { fontSize: 15 }]}>{money(l.closedPrice, l.currency)}</Text><FxLine amount={l.closedPrice} cur={l.currency} style={{ fontSize: 12 }} /></View> : null}
              {buyer ? <View style={s.fact}><Text style={ui.meta}>{l.status === 'Kiralandı' ? tx('Kiracı') : tx('Alıcı')}</Text><Text style={[ui.bold, { fontSize: 15 }]} onPress={() => router.push(`/musteri/${buyer.id}`)}>{buyer.name}</Text></View> : null}
              {l.commission ? (
                <View style={s.fact}>
                  <Text style={ui.meta}>{tx('Komisyon')}</Text>
                  <Text style={[ui.bold, { fontSize: 15 }]}>{money(l.commission, l.currency)}</Text>
                  <FxLine amount={l.commission} cur={l.currency} style={{ fontSize: 12 }} />
                  <Text style={[ui.meta, { color: l.commissionPaid ? colors.ok : colors.warn }]}>{l.commissionPaid ? tx('Tahsil edildi') : tx('Tahsil edilmedi')}</Text>
                </View>
              ) : null}
            </View>
            {l.commission && !l.commissionPaid ? (
              <View style={s.contactRow}>
                <Button small label={tx('Komisyon tahsil edildi')} icon="check" style={{ flex: 1 }} onPress={() => dispatch({ type: 'saveListing', listing: { ...l, commissionPaid: true } })} />
              </View>
            ) : null}
          </Card>
        </Section>
      ) : null}

      {l.authUntil ? (
        <Card style={[{ marginTop: 14 }, authWarn ? { borderColor: colors.brick } : null]}>
          <Text style={ui.meta}>{tx('Yetki belgesi')}</Text>
          <Text style={[ui.bold, { fontSize: 15 }]}>
            {fdate(l.authUntil)} {l.authUntil.slice(0, 4)} {tx('tarihine kadar')}{left != null && !CLOSED(l) ? `, ${authLeftText(left)}` : ''}
          </Text>
          {authWarn ? <Text style={[ui.meta, { color: colors.brick, marginTop: 4 }]}>{tx('Mal sahibiyle yenilemeyi konuşmanın zamanı.')}</Text> : null}
        </Card>
      ) : null}

      {(l.owner || l.ownerTel) && (
        <Section title={tx('Mal sahibi')}>
          <Card>
            <Text style={[ui.bold, { fontSize: 16 }]}>{l.owner || tx('İsimsiz')}</Text>
            {l.ownerTel ? <Text style={ui.meta}>{l.ownerTel}</Text> : null}
            {l.ownerTel ? (
              <View style={s.contactRow}>
                <Button small label={tx('Ara')} icon="phone" style={{ flex: 1 }} onPress={() => call(l.ownerTel)} />
                <Button small label={tx('WhatsApp')} icon="chat" style={{ flex: 1 }} onPress={() => whatsapp(l.ownerTel)} />
              </View>
            ) : null}
          </Card>
        </Section>
      )}

      {!CLOSED(l) ? (
        <Section title={tx('Teklifler')}>
          <Offers l={l} />
        </Section>
      ) : null}

      {/* iPhone'da kilit kartı gösterilmez (fiyat/satın alma yok); kullanılamayan bölümün boş başlığı da çıkmaz. */}
      {!CLOSED(l) && (l.owner || l.ownerTel) && (canUse('owner', plan) || SHOW_PAID) ? (
        <Section title={tx('Mal sahibi raporu')}>
          {canUse('owner', plan) ? (
            <Card>
              <Text style={[ui.meta, { marginBottom: 10 }]}>
                {l.reportSent ? tx('Son rapor {0} günü gönderildi. ', { 0: fdate(l.reportSent) }) : ''}
                {tx('Gösterim, ilgilenen müşteri ve teklif sayısı ofis logonuzla rapor olur; müşteri adları ve telefonları rapora girmez.')}
                {tx(' Her {0} günde bir göndermeniz önerilir.', { 0: REPORT_EVERY })}
              </Text>
              <Button label={tx('Raporu hazırla')} icon="chart" onPress={() => router.push(`/rapor/${l.id}`)} />
            </Card>
          ) : (
            <PremiumLock title={tx('Mal sahibine haftalık rapor gönderin')} text={tx('Gösterim, ilgilenen müşteri ve teklifler; logolu ve tek dokunuşla WhatsApp\'tan.')} />
          )}
        </Section>
      ) : null}

      {!CLOSED(l) && SHOW_NETWORK ? <NetworkToggle l={l} /> : null}

      <Section title={tx('İlgilenebilecek müşteriler')}>
        <Card style={{ paddingVertical: 4 }}>
          {matches.length ? (
            matches.map((m) => (
              <MatchRow
                key={m.client.id}
                m={m}
                side="client"
                onSend={m.client.tel ? () => whatsapp(m.client.tel, `Merhaba ${m.client.name.split(' ')[0]}, size uygun olabilecek bir ilan:\n\n${text}`) : undefined}
                shown={shownTo.has(m.client.id) ? 'Bu ilan gösterildi' : undefined}
              />
            ))
          ) : (
            <Empty text={tx('Eşleşen müşteri yok.')} />
          )}
        </Card>
      </Section>

      {appts.length > 0 && (
        <Section title={tx('Bu ilanın randevuları')}>
          <Card>
            {appts.map((a) => (
              <Text key={a.id} style={[ui.meta, { paddingVertical: 4 }]}>
                {fdate(a.date)} {a.time} · {tx(a.kind)} · {state.clients.find((c) => c.id === a.clientId)?.name ?? '—'}{a.done ? tx(' · yapıldı') : ''}
              </Text>
            ))}
          </Card>
        </Section>
      )}

      {premium || SHOW_PAID ? (
      <Section title={tx('Logolu sunum')}>
        {premium ? (
          <Card>
            {deals.get(l.id) ? (
              <Text style={[ui.bold, { color: colors.ok, marginBottom: 6 }]}>
                {tx('Fırsat portföy:')} {dealText(deals.get(l.id)!)} ({deals.get(l.id)!.peers} {tx('benzer ilana göre)')}
              </Text>
            ) : null}
            <Text style={[ui.meta, { marginBottom: 10 }]}>
              {logoUrl ? tx('Ofis logonuz, fotoğraflar ve ilan bilgileriyle sunum açılır; "PDF olarak kaydet" ile telefona kaydedin ya da "PDF olarak gönder" ile WhatsApp\'tan müşteriye yollayın; "Kapat" ile geri dönün.') : SHOW_PAID ? tx('Ayarlar > Premium bölümünden ofis logonuzu ekleyin; eklenmezse sunumda ofis adı yazar.') : tx('Ayarlar > Ofis logosu bölümünden logonuzu ekleyin; eklenmezse sunumda ofis adı yazar.')}
            </Text>
            <Button label={tx('Sunumu aç (PDF)')} icon="share" onPress={() => router.push(`/sunum/${l.id}`)} />
          </Card>
        ) : (
          <PremiumLock title={tx('Portföyü logolu PDF sunum olarak gönderin')} text={tx('Ofis logonuz ve fotoğraflarla tek sayfalık sunum Premium\'da.')} />
        )}
      </Section>
      ) : null}

      <Section title={tx('İlan metni')}>
        <Card>
          <Text style={[ui.body16, { fontSize: 14 }]} selectable>{text}</Text>
          <View style={s.contactRow}>
            <Button small label={tx('WhatsApp\'ta gönder')} icon="chat" style={{ flex: 1 }} onPress={() => whatsapp('', text)} />
          </View>
        </Card>
      </Section>

      {gr ? null : <Section title={tx('sahibinden.com için')}>
        <Card>
          {sb.url || sb.no ? (
            <View style={{ marginBottom: 12 }}>
              <Text style={ui.meta}>{tx('Bu ilanın sahibinden kaydı')}</Text>
              <Text style={[ui.bold, { fontSize: 15 }]}>{sb.no ? tx('İlan no {0}', { 0: sb.no }) : tx('Bağlantı eklendi')}</Text>
              {sb.url ? (
                <View style={s.contactRow}>
                  <Button small label={tx('sahibinden\'de aç')} icon="link" style={{ flex: 1 }} onPress={() => Linking.openURL(sb.url!)} />
                </View>
              ) : (
                <Text style={ui.meta}>{tx('Açma düğmesi için ilanın bağlantısını yapıştırın.')}</Text>
              )}
            </View>
          ) : null}
          <Text style={[ui.meta, { marginBottom: 8 }]}>{tx('sahibinden\'de ilan verirken alanları buradan kopyalayın. Fotoğrafları ayrıca yüklemeniz gerekir.')}</Text>
          <Text style={[ui.body16, { fontSize: 14 }]} selectable>{sahibindenText(l)}</Text>
          <View style={s.contactRow}>
            <Button small label={tx('Kopyala ya da paylaş')} icon="share" style={{ flex: 1 }} onPress={() => shareText(sahibindenText(l))} />
          </View>
        </Card>
      </Section>}

      {cloud && me ? (
        <Section title={tx('Değişiklik geçmişi')}>
          <Card>
            <Text style={[ui.meta, { marginBottom: 8 }]}>{tx('Bu kayıtta kimin, ne zaman, hangi bilgiyi değiştirdiğini gösterir.')}</Text>
            <Button small label={tx('Geçmişi aç')} icon="doc" onPress={() => router.push({ pathname: '/gecmis', params: { tbl: 'listings', id: l.id } })} />
          </Card>
        </Section>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  photo: { borderRadius: 12, overflow: 'hidden', marginTop: 6 },
  galleryImg: { width: 300, height: 220, borderRadius: 12, backgroundColor: colors.lineSoft },
  priceRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  price: { fontFamily: fonts.heavy, fontSize: 28, letterSpacing: -0.6, color: colors.ink, marginRight: 4 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  fact: { width: '50%', paddingRight: 8 },
  feats: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  feat: { fontFamily: fonts.regular, fontSize: 14, color: colors.ink, backgroundColor: colors.lineSoft, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, overflow: 'hidden' },
  panoImg: { width: 240, height: 120, borderRadius: 10, backgroundColor: colors.lineSoft },
  panoTag: { position: 'absolute', left: 8, bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  panoTagText: { color: '#fff', fontFamily: fonts.medium, fontSize: 12 },
  contactRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
});
