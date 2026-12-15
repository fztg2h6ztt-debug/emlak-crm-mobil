// İlan sayfasındaki "Teklifler" bölümü: gelen teklifler tarih ve tutarla kaydedilir.
// Müşteri seçimi isteğe bağlıdır ve yalnızca ofisin içinde görünür; mal sahibi raporuna müşteri adı girmez.
import { useState } from 'react';
import { Text, View } from 'react-native';

import type { Currency, Listing } from '../data/types';
import { CURRENCIES, OFFER_MAX } from '../data/types';
import { fdate, money, today, uid } from '../lib/format';
import { parseAmount, parseOfferDate } from '../lib/ownerReport';
import { useStore } from '../state/Store';
import { colors } from '../theme';
import { Button, Card, Chips, Empty, Field, IconButton, SearchSelect, confirmDelete, st as ui } from './ui';
import { tx } from '../lib/i18n';

const trDate = (ymd: string) => ymd.split('-').reverse().join('.');

export function Offers({ l }: { l: Listing }) {
  const { state, dispatch } = useStore();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(trDate(today()));
  const [cur, setCur] = useState<Currency>(l.currency || 'TRY');
  const [client, setClient] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const offers = l.offers ?? [];
  const names = state.clients.map((c) => c.name).filter(Boolean);

  const save = () => {
    const a = parseAmount(amount);
    const d = parseOfferDate(date);
    if (!a) return setErr(tx('Teklif tutarını yazın.'));
    if (!d) return setErr(tx('Tarihi gün.ay.yıl olarak yazın; ileri bir tarih olamaz.'));
    if (offers.length >= OFFER_MAX) return setErr(tx('Bir ilana en fazla {0} teklif kaydedilir.', { 0: OFFER_MAX }));
    const c = client ? state.clients.find((x) => x.name === client) : undefined;
    dispatch({
      type: 'addOffer',
      listingId: l.id,
      offer: { id: uid(), date: d, amount: a, ...(cur !== (l.currency || 'TRY') ? { currency: cur } : {}), ...(c ? { clientId: c.id } : {}), ...(note.trim() ? { note: note.trim() } : {}) },
    });
    setOpen(false);
    setAmount('');
    setClient('');
    setNote('');
    setErr('');
    setDate(trDate(today()));
  };

  return (
    <Card>
      {offers.length ? (
        offers.map((o) => {
          const c = o.clientId ? state.clients.find((x) => x.id === o.clientId) : undefined;
          return (
            <View key={o.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 4 }}>
              <View style={{ flex: 1 }}>
                <Text style={[ui.bold, { fontSize: 15 }]}>{money(o.amount, o.currency || l.currency)}</Text>
                <Text style={ui.meta}>{[fdate(o.date), c?.name, o.note].filter(Boolean).join(' · ')}</Text>
              </View>
              <IconButton
                name="trash"
                label={tx('Teklifi sil')}
                color={colors.muted}
                onPress={() => confirmDelete(tx('{0} teklifi silinecek.', { 0: money(o.amount, o.currency || l.currency) }), () => dispatch({ type: 'deleteOffer', listingId: l.id, offerId: o.id }))}
              />
            </View>
          );
        })
      ) : !open ? (
        <Empty text={tx('Henüz teklif kaydı yok.')} />
      ) : null}
      {open ? (
        <View style={{ marginTop: offers.length ? 10 : 0 }}>
          <Field label={tx('Tutar')} value={amount} onChangeText={setAmount} keyboardType="number-pad" placeholder={tx('Örn. 4.250.000')} />
          <Chips options={CURRENCIES} value={cur} onChange={(v) => v && setCur(v)} />
          <Field label={tx('Tarih')} value={date} onChangeText={setDate} placeholder={tx('gün.ay.yıl')} />
          {names.length ? <SearchSelect label={tx('Teklifi veren müşteri (isteğe bağlı)')} options={names} value={client} onChange={setClient} allowEmpty placeholder={tx('Seçilmedi')} /> : null}
          <Field label={tx('Not (isteğe bağlı)')} value={note} onChangeText={setNote} maxLength={500} placeholder={tx('Örn. peşin, tapu masrafı alıcıda')} />
          {err ? <Text style={[ui.meta, { color: colors.brick, marginBottom: 6 }]}>{err}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button label={tx('Vazgeç')} style={{ flex: 1 }} onPress={() => { setOpen(false); setErr(''); }} />
            <Button label={tx('Kaydet')} kind="primary" style={{ flex: 1 }} onPress={save} />
          </View>
        </View>
      ) : (
        <Button small label={tx('Teklif ekle')} icon="plus" style={{ marginTop: 8 }} onPress={() => setOpen(true)} />
      )}
    </Card>
  );
}
