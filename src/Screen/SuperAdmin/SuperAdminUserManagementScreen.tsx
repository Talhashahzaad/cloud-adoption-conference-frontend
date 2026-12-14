import * as theme from '../../theme/tokens';
import { SymbolView } from 'expo-symbols';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SuperAdminTabBar from '../../components/SuperAdminTabBar';

const options = [
  { title: 'Users List', detail: 'All registered end users', route: '/superadmin-user-list', icon: { ios: 'person.2', android: 'group', web: 'group' }, color: theme.colors.primary, background: theme.colors.primarySoft },
  { title: 'Admin Users', detail: 'Manage admin accounts', route: '/superadmin-admin-users', icon: { ios: 'shield', android: 'shield', web: 'shield' }, color: theme.colors.primary, background: theme.colors.primarySoft },
  { title: 'Role Management', detail: 'Assign and change user roles', route: '/superadmin-role-management', icon: { ios: 'person.badge.key', android: 'manage_accounts', web: 'manage_accounts' }, color: '#0095C8', background: '#E9F8FD' },
] as const;

export default function SuperAdminUserManagementScreen() {
  const router = useRouter();
  return <View style={styles.screen}><StatusBar style="dark" /><SafeAreaView style={styles.safeArea}>
    <View style={styles.header}><Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={() => router.replace('/superadmin-dashboard')} hitSlop={10} style={styles.backButton}><SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={19} tintColor={theme.colors.text} /></Pressable><Text style={styles.headerTitle}>User Management</Text><View style={styles.headerSpacer} /></View>
    <View style={styles.content}><Text style={styles.title}>User Management</Text><Text style={styles.subtitle}>Super Admin controls</Text>
      {options.map((option) => <Pressable key={option.title} accessibilityRole="button" onPress={() => router.push(option.route as never)} style={styles.optionCard}><View style={[styles.iconBox, { backgroundColor: option.background }]}><SymbolView name={option.icon} size={21} tintColor={option.color} /></View><View style={styles.copy}><Text style={styles.optionTitle}>{option.title}</Text><Text style={styles.detail}>{option.detail}</Text></View><Text style={styles.chevron}>›</Text></Pressable>)}
    </View>
    <SuperAdminTabBar activeTab="Users" />
  </SafeAreaView></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background }, safeArea: { flex: 1 }, header: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border }, headerTitle: { flexShrink: 1, fontSize: theme.typography.secondary.fontSize, fontWeight: '800', color: theme.colors.text }, backButton: { width: 44, alignItems: 'center', justifyContent: 'center' }, headerSpacer: { width: 44 }, content: { flex: 1, padding: theme.spacing.md }, title: { flexShrink: 1, fontSize: theme.typography.screenTitle.fontSize, fontWeight: '800', color: theme.colors.text }, subtitle: { flexShrink: 1, marginTop: 3, marginBottom: 10, fontSize: theme.typography.caption.fontSize, color: theme.colors.textMuted }, optionCard: { minHeight: 57, marginBottom: 9, padding: 10, borderRadius: theme.radius.lg, alignItems: 'center', flexDirection: 'row', backgroundColor: theme.colors.surface, shadowColor: theme.colors.textSecondary, shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }, iconBox: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }, copy: { flex: 1, marginLeft: 11 }, optionTitle: { fontSize: theme.typography.caption.fontSize, fontWeight: '800', color: theme.colors.text }, detail: { flexShrink: 1, marginTop: 3, fontSize: theme.typography.caption.fontSize, color: theme.colors.textMuted }, chevron: { fontSize: 20, color: '#B2BDCE' },
});
