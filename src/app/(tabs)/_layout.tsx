import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CenterTabButton } from '../../components/CenterTabButton';
import { Icon, type IconName } from '../../components/Icon';
import { today } from '../../lib/format';
import { myTasks } from '../../lib/tasks';
import { useAlerts } from '../../state/alerts';
import { useStore } from '../../state/Store';
import { colors, fonts } from '../../theme';
import { tx } from '../../lib/i18n';
import { useDesktop } from '../../lib/desktop';
import { BRAND } from '../../brand';

// Panel alt çubukta ortada dursa da açılışta ilk o gelsin.
export const unstable_settings = { initialRouteName: 'index' };

const tab = (title: string, icon: IconName, badge?: number) => ({
  title,
  tabBarBadge: badge ? badge : undefined,
  tabBarIcon: ({ color }: { color: ColorValue }) => <Icon name={icon} color={String(color)} />,
});

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  // Bilgisayar ekranında aynı öğeler soldaki menüde durur (DesktopShell), alt çubuk gizlenir.
  const desktop = useDesktop() && !BRAND.id;
  const { state, me, plan } = useStore();
  const { fresh } = useAlerts();
  const todayAppts = state.appts.filter((a) => a.date === today() && !a.done).length;
  const lateTasks = myTasks(state.tasks, me?.userId).filter((t) => !t.done && t.due && t.due <= today()).length;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brick,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 },
        tabBarBadgeStyle: { backgroundColor: colors.brick, fontFamily: fonts.bold, fontSize: 11 },
        tabBarStyle: desktop ? { display: 'none' } : {
          height: 62 + Math.max(insets.bottom, 10),
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 10),
          borderTopColor: colors.line,
          backgroundColor: colors.surface,
        },
      }}
    >
      <Tabs.Screen name="portfoy" options={tab(tx('Portföy'), 'home')} />
      <Tabs.Screen name="musteriler" options={tab(tx('Müşteriler'), 'users')} />
      {/* Panel ortada, yuvarlak ve biraz büyük. */}
      <Tabs.Screen
        name="index"
        options={{ title: 'Panel', tabBarButton: (props) => <CenterTabButton props={props} icon="dash" label={tx('Panel')} badge={plan === 'premium' ? fresh : 0} /> }}
      />
      <Tabs.Screen name="takvim" options={tab(tx('Takvim'), 'cal', todayAppts)} />
      <Tabs.Screen name="gorevler" options={tab(tx('Görevler'), 'check', lateTasks)} />
    </Tabs>
  );
}
