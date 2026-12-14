import * as theme from '../theme/tokens';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const tabs = [
  { label: 'Home', route: '/superadmin-dashboard', icon: { ios: 'house', android: 'home', web: 'home' } },
  { label: 'Events', route: '/superadmin-events', icon: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' } },
  { label: 'People', route: '/superadmin-people', icon: { ios: 'person.2', android: 'group', web: 'group' } },
  { label: 'Tools', route: '/superadmin-tools', icon: { ios: 'slider.horizontal.3', android: 'tune', web: 'tune' } },
  { label: 'Users', route: '/superadmin-users', icon: { ios: 'person.2.fill', android: 'group', web: 'group' } },
  { label: 'Profile', route: '/superadmin-profile', icon: { ios: 'person', android: 'person', web: 'person' } },
] as const;

type SuperAdminTabBarProps = { activeTab: (typeof tabs)[number]['label'] };

export default function SuperAdminTabBar({ activeTab }: SuperAdminTabBarProps) {
  const router = useRouter();

  return <View accessibilityRole="tablist" style={styles.tabBar}>{tabs.map((tab) => {
    const active = tab.label === activeTab;
    return <Pressable key={tab.label} accessibilityLabel={tab.label} accessibilityRole="tab" aria-selected={active} accessibilityState={{ selected: active }} onPress={() => !active && router.replace(tab.route as never)} style={[styles.tab, active && styles.activeTab]}><SymbolView name={tab.icon} size={15} tintColor={theme.colors.surface} /><Text style={styles.tabLabel}>{tab.label}</Text></Pressable>;
  })}</View>;
}

const styles = StyleSheet.create({
  tabBar: { minHeight: 62, paddingHorizontal: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', backgroundColor: theme.colors.adminBar },
  tab: { flex: 1, minWidth: 34, alignItems: 'center', minHeight: theme.touchTarget, justifyContent: 'center', paddingVertical: 5 },
  activeTab: { marginHorizontal: 2, borderRadius: 17, backgroundColor: theme.colors.primary },
  tabLabel: { marginTop: 2, color: theme.colors.surface, textAlign: 'center', fontSize: theme.typography.caption.fontSize, fontWeight: '700' },
});
