// Yönetici ekranı: kayıtlı ofisler ve kullanım. Yalnızca app_admins'teki hesap veri alır (sunucu denetler);
// başka hesap bu adresi açsa da boş ekran görür. Ekran yalnızca uygulama sahibine göründüğü için metinler Türkçedir.
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Chips, Empty, Field, Pill, Screen, Section, confirmDelete, st as ui } from '../components/ui';
import { Check } from '../components/Check';
import { MfaOn, MfaPrompt, MfaSetup } from '../components/AdminMfa';
import { adminDate, adminTotals, fetchOverview, officeState, sortOffices, STATE_LABEL, takedownId, takedownListing, type AdminOffice, type AdminOverview } from '../lib/admin';
import { exportCsv } from '../lib/download';
import { readMfa, type MfaState } from '../lib/mfa';
import { today } from '../lib/format';
import { toCsv } from '../lib/office';
import { useStore } from '../state/Store';
import { colors, fonts } from '../theme';

const SORTS = ['yeni', 'son-giris', 'kayit'] as const;
const SORT_LABELS = { yeni: 'En yeni', 'son-giris': 'Son giriş', kayit: 'En çok kayıt' };

export default function Admin() {
  const { cloud, me } = useStore();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [state, setState] = useState<'yukleniyor' | 'hazir' | 'yetkisiz' | 'hata' | 'kod'>('yukleniyor');
  const [err, setErr] = useState('');
  const [sort, setSort] = useState<(typeof SORTS)[number]>('yeni');

  const [mfa, setMfa] = useState<{ state: MfaState; factorId: string | null } | null>(null);

  // Önce giriş kodu durumu okunur; kod kuruluysa ve bu oturumda girilmediyse veri istenmez, kod sorulur.
  const load = useCallback(() => {
    setState('yukleniyor');
    readMfa()
      .catch(() => ({ state: 'kurulmadi' as MfaState, factorId: null }))
      .then((m) => {
        setMfa(m);
        if (m.state === 'kod-gerekli') return setState('kod');
        return fetchOverview()
          .then((d) => {
            setData(d);
            setState(d ? 'hazir' : 'yetkisiz');
          });
      })
      .catch((e) => {
        setErr(e instanceof Error ? e.message : String(e));
        setState('hata');
      });
  }, []);

  useEffect(() => {
    if (cloud && me) load();
    else setState('yetkisiz');
  }, [cloud, me, load]);

  if (state === 'kod' && mfa?.factorId)
    return (
      <Screen title="Yönetici" back>
        <MfaPrompt factorId={mfa.factorId} onDone={load} />
      </Screen>
    );

  if (state !== 'hazir' || !data)
    return (
      <Screen title="Yönetici" back>
        <Card>
          <Text style={ui.body16}>
            {state === 'yukleniyor' ? 'Yükleniyor…' : state === 'hata' ? `Liste alınamadı: ${err}` : 'Bu ekran yalnızca yönetici hesabına açıktır.'}
          </Text>
          {state === 'hata' ? <Button small label="Yeniden dene" onPress={load} style={{ marginTop: 10, alignSelf: 'flex-start' }} /> : null}
        </Card>
      </Screen>
    );

  const t = adminTotals(data);
  const list = sortOffices(data.offices, sort);
  const csv = () =>
    exportCsv(
      `ofisler-${today()}.csv`,
      toCsv(
        ['Ofis', 'Kayıt tarihi', 'Kuran e-posta', 'Kişi', 'İlan', 'Müşteri', 'Son giriş', 'Son kayıt', 'Üyelik', 'Durum', 'Ekip e-postaları'],
        list.map((o) => [
          o.name,
          adminDate(o.createdAt),
          o.ownerEmail ?? '',
          o.members,
          o.listings,
          o.clients,
          adminDate(o.lastSignIn, true),
          adminDate(o.lastRecord, true),
          o.plan,
          o.mine ? 'Sizin' : STATE_LABEL[officeState(o)],
          o.team.map((m) => m.email ?? '').filter(Boolean).join(' '),
        ]),
      ),
    );

  return (
    <Screen title="Yönetici" subtitle={`Güncellendi: ${adminDate(data.generatedAt, true)}`} back>
      {mfa?.state === 'kurulmadi' ? <MfaSetup onDone={load} /> : null}
      <Text style={ui.meta}>Sayılarda sizin ofisleriniz yok.</Text>
      <View style={[s.kpis, { marginTop: 10 }]}>
        <Kpi n={t.offices} label="Ofis" />
        <Kpi n={t.active} label="Kayıt giren" />
        <Kpi n={t.empty} label="Henüz kayıt yok" />
        <Kpi n={t.half} label="Yarım kayıt" />
        <Kpi n={t.listings} label="İlan" />
        <Kpi n={t.clients} label="Müşteri" />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Button small label="Yenile" onPress={load} style={{ flex: 1 }} />
        <Button small label="Excel'e aktar" icon="share" onPress={csv} style={{ flex: 1 }} />
      </View>

      <Section title={`Ofisler (${data.offices.length})`}>
        <Chips options={SORTS} value={sort} onChange={(v) => v && setSort(v)} labels={SORT_LABELS} />
        <View style={{ gap: 10 }}>
          {list.map((o) => (
            <OfficeCard key={o.id} o={o} />
          ))}
        </View>
      </Section>

      <Section title={`Ofise bağlanmamış hesaplar (${data.looseUsers.length})`}>
        <Card style={{ paddingVertical: 4 }}>
          {data.looseUsers.length ? (
            data.looseUsers.map((u, i) => (
              <View key={`${u.email}-${i}`} style={s.row}>
                <Text style={[ui.bold, { fontSize: 15 }]} selectable>{u.email ?? '—'}</Text>
                <Text style={ui.meta}>Kayıt {adminDate(u.createdAt)} · Son giriş {adminDate(u.lastSignIn, true)}</Text>
              </View>
            ))
          ) : (
            <Empty text="Yok." />
          )}
        </Card>
        <Text style={[ui.meta, { marginTop: 6 }]}>Hesap açmış ama ofis kurmamış ya da bir ofise katılmamış kişiler.</Text>
      </Section>

      <Takedown />
      {mfa?.state === 'tamam' && mfa.factorId ? <MfaOn factorId={mfa.factorId} onChange={load} /> : null}
    </Screen>
  );
}

function OfficeCard({ o }: { o: AdminOffice }) {
  const st = officeState(o);
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={[ui.bold, { fontSize: 16, flex: 1 }]} numberOfLines={2}>{o.name || 'İsimsiz ofis'}</Text>
        {o.mine ? <Pill label="Sizin" /> : <Pill label={STATE_LABEL[st]} style={st === 'aktif' ? { backgroundColor: colors.brickBg } : undefined} />}
      </View>
      <Text style={[ui.meta, { marginTop: 2 }]} selectable>{o.ownerEmail ?? 'Kuran hesap silinmiş'}</Text>
      <Text style={[ui.body16, { marginTop: 6 }]}>
        {o.members} kişi · {o.listings} ilan · {o.clients} müşteri
      </Text>
      <Text style={ui.meta}>
        Kayıt {adminDate(o.createdAt)} · Son giriş {adminDate(o.lastSignIn, true)}
        {o.lastRecord ? ` · Son kayıt ${adminDate(o.lastRecord, true)}` : ''}
      </Text>
      <Text style={ui.meta}>
        {o.plan === 'premium' ? `Premium${o.planUntil ? ` (bitiş ${adminDate(o.planUntil)})` : ' (süresiz)'}` : 'Ücretsiz'}
      </Text>
      {o.team.length > 1 ? (
        <View style={{ marginTop: 8 }}>
          {o.team.map((m, i) => (
            <Text key={i} style={ui.meta} selectable>
              {m.name || 'İsimsiz'}{m.role === 'owner' ? ' (sahip)' : ''}: {m.email ?? '—'}
            </Text>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

function Kpi({ n, label }: { n: number; label: string }) {
  return (
    <View style={s.kpi}>
      <Text style={s.kpiN}>{n}</Text>
      <Text style={ui.meta}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpi: { flexBasis: '30%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.line, padding: 12 },
  kpiN: { fontFamily: fonts.heavy, fontSize: 24, letterSpacing: -0.4, color: colors.ink, fontVariant: ['tabular-nums'] },
  row: { paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
});

/**
 * Şikayet ya da telif bildirimi gelince ilanı yayından kaldırma (5651, 5846). İlan ofis ağından çıkar; seçiliyse
 * fotoğraf bağlantıları da kayıttan silinir. Dosyaların kendisi Supabase > Storage'dan silinir (yolları kayıtta).
 */
function Takedown() {
  const [id, setId] = useState('');
  const [reason, setReason] = useState('');
  const [photos, setPhotos] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const run = () => {
    const lid = takedownId(id);
    if (!lid) return setMsg('Şikayet e-postasındaki ilan kimliğini yazın.');
    if (!reason.trim()) return setMsg('Kaldırma nedenini yazın (ör. telif bildirimi, tarih ve bildiren).');
    confirmDelete(`${lid} kimlikli ilan ofis ağından çıkarılacak${photos ? ' ve fotoğrafları kayıttan kaldırılacak' : ''}.`, async () => {
      setBusy(true);
      setMsg('');
      try {
        const r = await takedownListing(lid, reason.trim(), photos);
        setMsg(r.found ? `Kaldırıldı: ${r.title ?? lid}${photos ? ` · ${r.photosRemoved ?? 0} fotoğraf bağlantısı silindi; dosyaları Supabase > Storage > photos'tan silin` : ''}.` : 'Bu kimlikle ilan bulunamadı.');
        if (r.found) { setId(''); setReason(''); }
      } catch (e) {
        setMsg(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    }, 'Kaldır');
  };
  return (
    <Section title="İçerik kaldır (şikayet ve telif bildirimi)">
      <Card>
        <Field label="İlan kimliği" value={id} onChangeText={setId} autoCapitalize="none" autoCorrect={false} placeholder="Şikayet e-postasındaki İlan satırı" />
        <Field label="Neden" value={reason} onChangeText={setReason} placeholder="ör. 19.12.2026 telif bildirimi, bildiren: …" />
        <Check on={photos} onPress={() => setPhotos((v) => !v)} label="Fotoğrafları da kaldır" />
        <Button label={busy ? 'Bekleyin…' : 'Yayından kaldır'} kind="danger" onPress={run} disabled={busy} style={{ marginTop: 10 }} />
        {msg ? <Text style={[ui.body16, { marginTop: 10 }]}>{msg}</Text> : null}
        <Text style={[ui.meta, { marginTop: 8 }]}>Her kaldırma sunucuda kayıt altına alınır. Bildirimi yapana ve ilanı yükleyen ofise e-postayla bilgi verin.</Text>
      </Card>
    </Section>
  );
}
