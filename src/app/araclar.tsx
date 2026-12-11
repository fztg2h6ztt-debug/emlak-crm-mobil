// /araclar?tab=sozlesmeler|tapu|hesapla
import { useLocalSearchParams } from 'expo-router';

import { toolTab, ToolsScreen } from '../components/tools/ToolsScreen';

export default function Araclar() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  return <ToolsScreen initial={toolTab(tab)} />;
}
