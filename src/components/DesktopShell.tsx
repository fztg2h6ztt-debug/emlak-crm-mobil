// Bilgisayar ekranında (web, 1024 px ve üstü) solda sabit menü. Öğeler alt çubuktakilerle aynıdır (yeni sekme eklenmez),
// sadece en alta Ayarlar eklenir; alt çubuk bilgisayar ekranında gizlenir (bkz. app/(tabs)/_layout.tsx).
import { router, usePathname } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { today } from '../lib/format';
import { tx } from '../lib/i18n';
import { myTasks } from '../lib/tasks';
import { useAlerts } from '../state/alerts';
import { useStore } from '../state/Store';
import { colors, fonts, radius } from '../theme';
import { VMark } from './BrandMark';
import { openSite, SITE_LABEL } from '../lib/site';
import { Icon, type IconName } from './Icon';

type Item = { href: string; label: string; icon: IconName; badge?: number };

/** Hangi menü öğesinin seçili görüneceği: ayrıntı sayfaları kendi bölümünü seçili tutar. */
export function activeKey(path: string): string {
  if (path === '/' || path === '') return '/';
  if (path.startsWith('/portfoy')) return '/portfoy';
  if (path.startsWith('/musteri')) return '/musteriler';
  if (path.startsWith('/takvim') || path.startsWith('/randevu')) return '/takvim';
  if (path.startsWith('/gorevler')) return '/gorevler';
  if (path.startsWith('/ayarlar')) return '/ayarlar';
  return '/';
}

/**
 * Ekranlar her genişlikte aynı yerde çizilir; yalnızca solda menü belirir ya da kaybolur.
 * Böylece pencere daraltılıp genişletilince açık sayfa ve geri geçmişi kaybolmaz.
 */
export function DesktopShell({ desktop, children }: { desktop: boolean; children: ReactNode }) {
  return (
    <View style={s.row}>
      {desktop ? <Sidebar /> : null}
      <View style={desktop ? s.mainWrap : s.plain}>
        <View style={desktop ? s.main : s.plain}>{children}</View>
      </View>
    </View>
  );
}

function Sidebar() {
  const path = usePathname();
  const { state, me, plan } = useStore();
  const officeName = state.office?.name;
  const { fresh } = useAlerts();
  const todayAppts = state.appts.filter((a) => a.date === today() && !a.done).length;
  const lateTasks = myTasks(state.tasks, me?.userId).filter((t) => !t.done && t.due && t.due <= today()).length;
  const on = activeKey(path);

  const main: Item[] = [
    { href: '/', label: tx('Panel'), icon: 'dash', badge: plan === 'premium' ? fresh : 0 },
    { href: '/portfoy', label: tx('Portföy'), icon: 'home' },
    { href: '/musteriler', label: tx('Müşteriler'), icon: 'users' },
    { href: '/takvim', label: tx('Takvim'), icon: 'cal', badge: todayAppts },
    { href: '/gorevler', label: tx('Görevler'), icon: 'check', badge: lateTasks },
  ];
  const settings: Item = { href: '/ayarlar', label: tx('Ayarlar'), icon: 'gear' };

  return (
    <View style={s.side} accessibilityRole="menu">
      <View style={s.brand}>
        <VMark width={30} id="side-vm" />
        <View style={{ flex: 1 }}>
          <Text style={s.brandName} numberOfLines={1}>ValenCRM</Text>
          {officeName ? <Text style={s.brandSub} numberOfLines={1}>{officeName}</Text> : null}
        </View>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 8 }}>
        {main.map((it) => <SideItem key={it.href} it={it} selected={on === it.href} />)}
      </ScrollView>
      <View style={s.foot}>
        <SideItem it={settings} selected={on === settings.href} />
        <Pressable onPress={() => openSite()} accessibilityRole="link" style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [s.item, hovered ? s.itemHover : null, pressed && { opacity: 0.85 }]}>
          <Icon name="globe" size={20} color={colors.muted} />
          <Text style={[s.itemText, { color: colors.muted }]}>{SITE_LABEL}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function SideItem({ it, selected }: { it: Item; selected: boolean }) {
  return (
    <Pressable
      onPress={() => router.navigate(it.href as never)}
      accessibilityRole="menuitem"
      accessibilityState={{ selected }}
      accessibilityLabel={it.badge ? `${it.label}, ${it.badge}` : it.label}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [s.item, selected ? s.itemOn : hovered ? s.itemHover : null, pressed && { opacity: 0.85 }]}
    >
      <Icon name={it.icon} size={20} color={selected ? colors.brick : colors.ink} />
      <Text style={[s.itemText, selected && { color: colors.brick, fontFamily: fonts.bold }]}>{it.label}</Text>
      {it.badge ? (
        <View style={s.badge}>
          <Text style={s.badgeText}>{it.badge > 99 ? '99+' : it.badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', backgroundColor: colors.background },
  side: { width: 240, backgroundColor: colors.surface, borderRightWidth: 1, borderRightColor: colors.line, paddingHorizontal: 12, paddingTop: 18, paddingBottom: 12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  brandName: { fontFamily: fonts.heavy, fontSize: 16, color: colors.ink },
  brandSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginTop: 1 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 12, borderRadius: radius.md, marginVertical: 2 },
  itemOn: { backgroundColor: colors.brickBg },
  itemHover: { backgroundColor: colors.lineSoft },
  itemText: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: colors.ink },
  badge: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: colors.brick, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontFamily: fonts.bold, fontSize: 11 },
  foot: { borderTopWidth: 1, borderTopColor: colors.lineSoft, paddingTop: 8 },
  plain: { flex: 1 },
  mainWrap: { flex: 1, alignItems: 'center' },
  main: { flex: 1, width: '100%', maxWidth: 1080, backgroundColor: colors.background },
});
