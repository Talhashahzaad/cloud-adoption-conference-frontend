import * as theme from '../../theme/tokens';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Tab = 'home' | 'events' | 'people' | 'tools' | 'profile';
const tabs = [
  {
    id: 'home',
    label: 'Home',
    route: '/admin-dashboard',
    icon: { ios: 'house', android: 'home', web: 'home' },
  },
  {
    id: 'events',
    label: 'Events',
    route: '/admin-events',
    icon: {
      ios: 'calendar',
      android: 'calendar_month',
      web: 'calendar_month',
    },
  },
  {
    id: 'people',
    label: 'People',
    route: '/admin-people',
    icon: { ios: 'person.2', android: 'group', web: 'group' },
  },
  {
    id: 'tools',
    label: 'Tools',
    route: '/admin-tools',
    icon: {
      ios: 'slider.horizontal.3',
      android: 'tune',
      web: 'tune',
    },
  },
  {
    id: 'profile',
    label: 'Profile',
    route: '/admin-profile',
    icon: { ios: 'person', android: 'person', web: 'person' },
  },
] as const;

export default function AdminBottomNav({ active }: { active: Tab }) {
  const router = useRouter();

  return (
    <View accessibilityRole="tablist" style={s.bar}>
      {tabs.map((tab) => (
        <Pressable
          key={tab.id}
          accessibilityLabel={tab.label}
          accessibilityRole="tab"
          aria-selected={active === tab.id} accessibilityState={{ selected: active === tab.id }}
          onPress={() => {
            if (active !== tab.id) router.replace(tab.route);
          }}
          style={[s.tab, active === tab.id && s.active]}
        >
          <SymbolView name={tab.icon} size={17} tintColor={theme.colors.surface} />
          <Text style={s.text}>{tab.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    minHeight: 62,
    backgroundColor: theme.colors.adminBar,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    minHeight: theme.touchTarget, justifyContent: 'center', paddingVertical: 5,
  },
  active: {
    borderRadius: 17,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 1,
  },
  text: {
    color: theme.colors.surface,
    textAlign: 'center', fontSize: theme.typography.caption.fontSize,
    marginTop: 2,
  },
});
