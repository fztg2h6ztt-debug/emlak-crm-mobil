import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { STATUS_LABEL } from '../data/types';
import { dayLabel, fdate } from '../lib/format';
import { useStore } from '../state/Store';
import { colors } from '../theme';
import { Button, Card, Pill, st as ui } from './ui';

/**
 * Hatırlatma mesajındaki bağlantının açtığı kart: müşteri "Geliyorum" ya da "Gelemiyorum" der.
 * Gelemiyorum saati yeniden boşa düşürür.
 */
export function Answer({ id }: { id: string }) {
  const { state, setStatus } = useStore();
  const a = state.appts.find((x) => x.id === id);
  if (!a)
    return (
      <Card>
        <Text style={ui.h2}>Randevu bulunamadı</Text>
        <Text style={[ui.meta, { marginTop: 6 }]}>Bağlantı eski olabilir ya da randevu başka bir telefonda kayıtlı. Deneme sürümünde kayıtlar yalnızca o telefonda tutulur.</Text>
        <Button label="Yeni randevu al" kind="primary" onPress={() => router.replace('/')} style={{ marginTop: 12 }} />
      </Card>
    );
  const svc = state.services.find((s) => s.id === a.serviceId);
  const open = a.status === 'onay' || a.status === 'hatirlatildi';
  return (
    <Card>
      <Pill label={STATUS_LABEL[a.status]} />
      <Text style={[ui.h2, { marginTop: 10 }]}>{dayLabel(a.date)}, {fdate(a.date)} · {a.start}</Text>
      <Text style={[ui.meta, { marginTop: 4 }]}>{svc?.name} · {a.name}</Text>
      {open && (
        <>
          <Text style={[ui.body16, { marginTop: 12 }]}>Randevunuza gelebilecek misiniz?</Text>
          <View style={{ gap: 8, marginTop: 12 }}>
            <Button label="Geliyorum" kind="primary" icon="check" onPress={() => setStatus(a.id, 'geliyor')} />
            <Button label="Gelemiyorum" kind="danger" icon="close" onPress={() => setStatus(a.id, 'iptal')} />
          </View>
        </>
      )}
      {a.status === 'geliyor' && (
        <>
          <Text style={[ui.body16, { marginTop: 12, color: colors.ok }]}>Teşekkürler, sizi bekliyoruz.</Text>
          <Button label="Gelemeyeceğim, iptal et" kind="danger" small onPress={() => setStatus(a.id, 'iptal')} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
        </>
      )}
      {a.status === 'iptal' && (
        <>
          <Text style={[ui.body16, { marginTop: 12 }]}>Randevunuz iptal edildi, bu saat başka bir müşteriye açıldı.</Text>
          <Button label="Başka bir saat seç" kind="primary" onPress={() => router.replace('/')} style={{ marginTop: 12 }} />
        </>
      )}
      {a.status === 'talep' && <Text style={[ui.body16, { marginTop: 12 }]}>Talebiniz salonun onayını bekliyor. Onaylanınca WhatsApp'tan haber verilecek.</Text>}
      {a.status === 'red' && (
        <>
          <Text style={[ui.body16, { marginTop: 12 }]}>Salon bu saati karşılayamadı.</Text>
          <Button label="Başka bir saat seç" kind="primary" onPress={() => router.replace('/')} style={{ marginTop: 12 }} />
        </>
      )}
    </Card>
  );
}
