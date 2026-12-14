import { usePathname, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing, touchTarget } from '../theme/tokens';

const TABS = [
  { key: 'home', label: 'Home', route: '/dashboard', ios: 'house', iosActive: 'house.fill', material: 'home' },
  { key: 'agenda', label: 'Agenda', route: '/agenda', ios: 'calendar', iosActive: 'calendar', material: 'calendar_month' },
  // The route is /charts but the screen and its entry points are called Infographics everywhere else.
  { key: 'infographics', label: 'Infographics', route: '/charts', ios: 'chart.bar', iosActive: 'chart.bar.fill', material: 'bar_chart' },
  { key: 'people', label: 'People', route: '/people', ios: 'person.2', iosActive: 'person.2.fill', material: 'group' },
  { key: 'saved', label: 'Saved', route: '/saved', ios: 'bookmark', iosActive: 'bookmark.fill', material: 'bookmark' },
  { key: 'profile', label: 'Profile', route: '/profile', ios: 'person', iosActive: 'person.fill', material: 'person' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

/** Sub-screens that belong to a tab without being the tab's own route. */
const NESTED: Record<string, TabKey> = {
  '/profile-edit': 'profile',
  '/change-password': 'profile',
  '/delete-account': 'profile',
};

/** Resolves the highlighted tab from the current route. Exported for tests. */
export function activeTabFor(pathname: string): TabKey | null {
  const path = pathname.replace(/\/+$/, '') || '/';
  const direct = TABS.find((tab) => tab.route === path);
  if (direct) return direct.key;
  return NESTED[path] ?? null;
}

/**
 * Attendee bottom navigation.
 *
 * Each attendee screen used to carry its own hand-copied tab bar with the highlighted item
 * hard-coded; the copies had drifted (UAT TC-26: opening Infographics highlighted the wrong item,
 * and the Saved screen's Charts tab did nothing). The active tab is now derived from the route,
 * so it cannot disagree with the screen being shown.
 */
export default function AttendeeTabBar() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const active = activeTabFor(pathname);
  // Six tabs share the width; on narrow phones the longest label needs a slightly smaller size to fit.
  const compact = width < 380;

  return (
    <View accessibilityRole="tablist" style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.xs) }]}>
      {TABS.map((tab) => {
        const selected = tab.key === active;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            aria-selected={selected} accessibilityState={{ selected }}
            onPress={() => {
              if (!selected) router.replace(tab.route);
            }}
            style={styles.tab}
          >
            <SymbolView
              name={{ ios: selected ? tab.iosActive : tab.ios, android: tab.material, web: tab.material } as never}
              size={22}
              tintColor={selected ? colors.primary : colors.textMuted}
            />
            <Text
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.3}
              minimumFontScale={0.8}
              numberOfLines={1}
              style={[styles.label, compact && styles.labelCompact, selected && styles.labelActive]}
            >
              {tab.label}
            </Text>
            {selected ? <View style={styles.indicator} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    paddingTop: spacing.xs,
  },
  tab: { flex: 1, minHeight: touchTarget + 8, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 1 },
  // 10pt is the platform tab-bar label size; the longest label ("Infographics") must fit six across.
  label: { fontSize: 10, lineHeight: 13, fontWeight: '600', letterSpacing: -0.2, color: colors.textMuted },
  labelCompact: { fontSize: 9, letterSpacing: -0.3 },
  labelActive: { color: colors.primary, fontWeight: '800' },
  // A non-colour cue for the selected tab.
  indicator: { position: 'absolute', top: 0, width: 24, height: 3, borderRadius: 2, backgroundColor: colors.primary },
});
