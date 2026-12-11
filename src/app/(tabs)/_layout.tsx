import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BRAND } from '../../brand';
import { Icon, type IconName } from '../../components/Icon';
import { today } from '../../lib/format';
import { myTasks } from '../../lib/tasks';
import { useAlerts } from '../../state/alerts';
import { useStore } from '../../state/Store';
import { colors, fonts } from '../../theme';

const tab = (title: string, icon: IconName, badge?: number) => ({
  title,
  tabBarBadge: badge ? badge : undefined,
  tabBarIcon: ({ color }: { color: ColorValue }) => <Icon name={icon} color={String(color)} />,
});

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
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
        tabBarStyle: {
          height: 62 + Math.max(insets.bottom, 10),
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 10),
          borderTopColor: colors.line,
          backgroundColor: colors.surface,
        },
      }}
    >
      <Tabs.Screen name="index" options={tab('Panel', 'dash', plan === 'premium' ? fresh : 0)} />
      <Tabs.Screen name="portfoy" options={tab('Portföy', 'home')} />
      <Tabs.Screen name="musteriler" options={tab('Müşteriler', 'users')} />
      <Tabs.Screen name="takvim" options={tab('Takvim', 'cal', todayAppts)} />
      <Tabs.Screen name="gorevler" options={tab('Görevler', 'check', lateTasks)} />
      <Tabs.Screen name="sozlesmeler" options={tab('Sözleşmeler', 'doc')} />
      <Tabs.Screen name="tapu" options={tab('Tapu', 'pin')} />
      {/* Ofis ağı: demo sürümde gizli (orada ofis hesabı yok). */}
      <Tabs.Screen name="ag" options={BRAND.demo ? { href: null } : tab('Ağ', 'link')} />
    </Tabs>
  );
}
