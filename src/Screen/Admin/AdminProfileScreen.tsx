import * as theme from '../../theme/tokens';
import { useRouter } from 'expo-router';
import { useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import AdminBottomNav from './AdminBottomNav';


function Row({
  label,
  value,
  shaded,
}: {
  label: string;
  value: string;
  shaded?: boolean;
}) {
  return (
    <View style={[styles.row, shaded && styles.shaded]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export default function AdminProfileScreen() {
  const router = useRouter();
  const { logout, user } = useAuth();
  const signingOutRef = useRef(false);
  const name = user?.name || '—';
  const initials = name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'A';
  const role = typeof user?.role === 'string' ? user.role : 'Administrator';
  const roleLabel = role.replace(/\b\w/g, (letter) => letter.toUpperCase());

  const handleSignOut = async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    // Unregisters push, revokes the token and clears local data; the route guard returns to sign-in.
    await logout();
  };
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={() => router.replace('/admin-dashboard')} hitSlop={10} style={styles.backButton}>
            <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={19} tintColor={theme.colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>My Profile</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.content}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>Profile</Text>
            <Pressable accessibilityLabel="Edit profile" accessibilityRole="button" onPress={() => router.push('/admin-profile-edit')} style={styles.edit}>
              <Text style={styles.editText}>♧ Edit</Text>
            </Pressable>
          </View>
          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <View>
              <Text style={styles.name}>{name}</Text>
              <Text style={styles.company}>{user?.company_name || '—'}</Text>
              <Text style={styles.role}>♧ {roleLabel}</Text>
            </View>
          </View>
          <Text style={styles.section}>Account Details</Text>
          <View style={styles.card}>
            <Row label="Name" value={name} />
            <Row label="Phone" value={user?.phone || '—'} />
            <Row label="Email Address" value={user?.email || '—'} shaded />
            <Row label="Access Level" value={roleLabel} shaded />
          </View>
          <Text style={styles.section}>Security</Text>
          <View style={styles.card}>
            <Pressable
              accessibilityLabel="Change password"
              accessibilityRole="button"
              onPress={() => router.push('/admin-change-password')}
              style={styles.security}
            >
              <Text style={styles.link}>Change Password</Text>
              <Text>›</Text>
            </Pressable>
            {/* <Pressable style={styles.security}>
              <Text style={styles.link}>Two-Factor Authentication</Text>
              <Text>›</Text>
            </Pressable> */}
          </View>
          <Text style={styles.section}>App Information</Text>
          <View style={styles.card}>
            <Row label="Platform" value={Platform.OS === 'ios' ? 'iOS' : Platform.OS === 'android' ? 'Android' : 'Web'} />
          </View>
          <Pressable accessibilityLabel="Sign out" accessibilityRole="button" onPress={handleSignOut} style={styles.signOut}>
            <Text style={styles.signOutText}>Sign Out</Text>
          </Pressable>
        </View>
        <AdminBottomNav active="profile" />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  safeArea: { flex: 1 },
  header: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.surface },
  headerTitle: { flexShrink: 1, fontSize: theme.typography.secondary.fontSize, fontWeight: '800' },
  backButton: { width: 44, alignItems: 'center', justifyContent: 'center' },
  headerSpacer: { width: 44 },
  content: { flex: 1, padding: theme.spacing.md },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { flexShrink: 1, fontSize: 23, fontWeight: '800' },
  edit: { backgroundColor: theme.colors.primarySoft, padding: 7, borderRadius: 10 },
  editText: { color: theme.colors.primary, fontSize: theme.typography.caption.fontSize },
  profileCard: { marginTop: 10, padding: 14, borderRadius: theme.radius.lg, backgroundColor: theme.colors.surface, flexDirection: 'row', gap: 10 },
  avatar: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.primary },
  avatarText: { color: theme.colors.surface, fontWeight: '800' },
  name: { flexShrink: 1, fontSize: theme.typography.caption.fontSize, fontWeight: '800' },
  company: { fontSize: theme.typography.caption.fontSize, color: theme.colors.textMuted, marginTop: 3 },
  role: { fontSize: theme.typography.caption.fontSize, color: theme.colors.primary, marginTop: 5 },
  section: { fontSize: theme.typography.caption.fontSize, fontWeight: '800', color: theme.colors.textMuted, marginTop: 15, marginBottom: 7 },
  card: { overflow: 'hidden', borderRadius: theme.radius.lg, backgroundColor: theme.colors.surface },
  row: { minHeight: 43, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  shaded: { backgroundColor: theme.colors.divider },
  rowLabel: { fontSize: theme.typography.caption.fontSize, fontWeight: '700' },
  rowValue: { fontSize: theme.typography.caption.fontSize, color: theme.colors.textMuted },
  security: { height: 43, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  link: { fontSize: theme.typography.caption.fontSize, color: '#6F32E5' },
  signOut: { height: 34, marginTop: 13, borderRadius: 7, borderWidth: 1, borderColor: '#F1C4C8', alignItems: 'center', justifyContent: 'center' },
  signOutText: { fontSize: theme.typography.caption.fontSize, color: '#E22F42', fontWeight: '800' },
  tabBar: { height: 62, backgroundColor: theme.colors.adminBar, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  tabText: { fontSize: theme.typography.caption.fontSize, color: theme.colors.surface },
  active: { alignItems: 'center', backgroundColor: theme.colors.primary, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16 },
  activeText: { fontSize: theme.typography.caption.fontSize, color: theme.colors.surface },
});
