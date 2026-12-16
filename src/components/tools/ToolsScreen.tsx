// Araçlar: üstte sekmeli tek ekran. Sözleşmeler, Tapu (parsel sorgu, Web Tapu) ve Hesapla (kredi, tapu harcı, gelir vergisi).
// Alttaki sekme çubuğuna eklenmez; Panel ve Portföy'ün üstündeki Araçlar düğmesinden ve ilan sayfasından açılır.
import { useState } from 'react';

import { Chips, Screen } from '../ui';
import { CalculatorsPanel } from './CalculatorsPanel';
import { ContractsPanel } from './ContractsPanel';
import { TapuPanel } from './TapuPanel';
import { GreekCalculatorsPanel } from './GreekCalculatorsPanel';
import { GreekTapuPanel } from './GreekTapuPanel';
import { useMarket } from '../../lib/market';
import { tx } from '../../lib/i18n';

export const TOOL_TABS = ['sozlesmeler', 'tapu', 'hesapla'] as const;
export type ToolTab = (typeof TOOL_TABS)[number];
const LABELS: Record<ToolTab, string> = { sozlesmeler: 'Sözleşmeler', tapu: 'Tapu', hesapla: 'Hesapla' };

export const toolTab = (v?: string): ToolTab => (TOOL_TABS as readonly string[]).includes(v ?? '') ? (v as ToolTab) : 'sozlesmeler';

export function ToolsScreen({ initial }: { initial: ToolTab }) {
  const [tab, setTab] = useState<ToolTab>(initial);
  const [calcTab, setCalcTab] = useState<'kredi' | 'tapu' | undefined>();
  const gr = useMarket() === 'GR';
  return (
    <Screen title={tx('Araçlar')} back>
      <Chips options={TOOL_TABS} value={tab} onChange={(v) => v && setTab(v)} labels={LABELS} />
      {tab === 'sozlesmeler' ? <ContractsPanel /> : null}
      {tab === 'tapu' && gr ? <GreekTapuPanel /> : null}
      {tab === 'hesapla' && gr ? <GreekCalculatorsPanel /> : null}
      {tab === 'tapu' && !gr ? <TapuPanel onCalc={() => { setCalcTab('tapu'); setTab('hesapla'); }} /> : null}
      {tab === 'hesapla' && !gr ? <CalculatorsPanel key={calcTab ?? 'default'} initialTab={calcTab} /> : null}
    </Screen>
  );
}
