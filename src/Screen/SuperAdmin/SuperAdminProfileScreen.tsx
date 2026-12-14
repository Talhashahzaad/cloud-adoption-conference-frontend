import * as theme from '../../theme/tokens';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SuperAdminTabBar from '../../components/SuperAdminTabBar';
import { useAuth } from '../../context/AuthContext';

type DetailRowProps = {
  label: string;
  value: string;
  emphasized?: boolean;
  icon?: { ios: string; android: string; web: string };
};

function DetailRow({ label, value, emphasized, icon }: DetailRowProps) {
  return (
    <View style={[styles.detailRow, emphasized && styles.emphasizedRow]}>
      <View style={styles.detailCopy}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value}</Text>
      </View>
      {icon && <SymbolView name={icon as never} size={12} tintColor={theme.colors.textMuted} />}
    </View>
  );
}

export default function SuperAdminProfileScreen() {
  const router = useRouter();
  const { user, logout, refreshUser, isLoading } = useAuth();
  const [isRefreshingProfile, setIsRefreshingProfile] = useState(true);
  const signingOutRef = useRef(false);

  // Refresh in the background; the cached profile stays on screen if this fails.
  useEffect(() => {
    let active = true;
    void refreshUser().finally(() => {
      if (active) setIsRefreshingProfile(false);
    });
    return () => {
      active = false;
    };
  }, [refreshUser]);

  const name = user?.name?.trim() || '—';
  const initials = name === '—'
    ? 'SA'
    : name.split(/\s+/).map((part) => part[0]).join('').toUpperCase().slice(0, 2);
  const rawRole = user?.role as unknown;
  const role = typeof rawRole === 'string'
    ? rawRole.trim()
    : rawRole && typeof rawRole === 'object'
      ? ((rawRole as { name?: unknown; label?: unknown; title?: unknown }).name
        ?? (rawRole as { label?: unknown }).label
        ?? (rawRole as { title?: unknown }).title) as string
      : 'super admin';
  const normalizedRole = typeof role === 'string' && role.trim() ? role.trim() : 'super admin';
  const roleLabel = normalizedRole.replace(/\b\w/g, (letter) => letter.toUpperCase());
  const accessLevel = normalizedRole.toLowerCase().includes('super')
    ? 'Full Super Admin Access'
    : `${roleLabel} Access`;
  const platform = Platform.OS === 'ios' ? 'iOS' : Platform.OS === 'android' ? 'Android' : 'Web';

  const handleSignOut = async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    // Unregisters push, revokes the token and clears local data; the route guard returns to sign-in.
    await logout();
  };

  if (isLoading) {
    return (
      <View style={styles.screen}>
        <StatusBar style="dark" />
        <SafeAreaView style={[styles.safeArea, styles.loadingContainer]}>
          <ActivityIndicator color={theme.colors.primary} />
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={() => router.replace('/superadmin-dashboard')} hitSlop={10} style={styles.backButton}>
            <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={19} tintColor={theme.colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>My Profile</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>Profile</Text>
            {/* <Pressable accessibilityLabel="Edit profile" accessibilityRole="button" style={styles.editButton}>
              <SymbolView name={{ ios: 'square.and.pencil', android: 'edit', web: 'edit' }} size={11} tintColor={theme.colors.primary} />
              <Text style={styles.editText}>Edit</Text>
            </Pressable> */}
          </View>

          <View style={styles.profileCard}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{initials}</Text></View>
            <View style={styles.profileCopy}>
              <Text style={styles.name}>{name}</Text>
              <Text style={styles.company}>{user?.company_name?.trim() || '—'}</Text>
              <View style={styles.roleBadge}>
                <SymbolView name={{ ios: 'shield.fill', android: 'shield', web: 'shield' }} size={9} tintColor={theme.colors.primary} />
                <Text style={styles.roleText}>{roleLabel}</Text>
              </View>
            </View>
            {isRefreshingProfile ? <ActivityIndicator size="small" color={theme.colors.primary} /> : null}
          </View>

          <Text style={styles.sectionTitle}>ACCOUNT DETAILS</Text>
          <View style={styles.card}>
            <DetailRow label="Name" value={name} />
            <DetailRow label="Phone" value={user?.phone?.trim() || '—'} />
            <DetailRow label="EMAIL ADDRESS" value={user?.email?.trim() || '—'} emphasized icon={{ ios: 'lock', android: 'lock', web: 'lock' }} />
            <DetailRow label="ACCESS LEVEL" value={accessLevel} emphasized icon={{ ios: 'shield', android: 'shield', web: 'shield' }} />
          </View>

          <Text style={styles.sectionTitle}>SECURITY</Text>
          <View style={styles.card}>
            {['Change Password'].map((label) => (
              <Pressable key={label} onPress={() => label === 'Change Password' && router.push('/superadmin-change-password')} style={styles.securityRow}>
                <Text style={styles.securityLink}>{label}</Text>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.sectionTitle}>APP INFORMATION</Text>
          <View style={styles.card}><DetailRow label="Platform" value={platform} /></View>

          <Pressable accessibilityLabel="Sign out" accessibilityRole="button" onPress={handleSignOut} style={styles.signOutButton}><Text style={styles.signOutText}>Sign Out</Text></Pressable>
        </ScrollView>

        <SuperAdminTabBar activeTab="Profile" />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  safeArea: { flex: 1 },
  loadingContainer: { alignItems: 'center', justifyContent: 'center' },
  header: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  headerTitle: { flexShrink: 1, fontSize: theme.typography.secondary.fontSize, fontWeight: '800', color: theme.colors.text },
  backButton: { width: 44, alignItems: 'center', justifyContent: 'center' },
  headerSpacer: { width: 44 },
  content: { padding: theme.spacing.md, paddingBottom: theme.spacing.xl },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { flexShrink: 1, fontSize: 23, fontWeight: '800', color: theme.colors.text },
  editButton: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 10, paddingHorizontal: theme.spacing.sm, paddingVertical: 6, backgroundColor: theme.colors.primarySoft },
  editText: { fontSize: theme.typography.caption.fontSize, fontWeight: '700', color: theme.colors.primary },
  profileCard: { marginTop: 10, borderRadius: theme.radius.lg, padding: 14, flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.surface, shadowColor: theme.colors.textSecondary, shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  avatar: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.primary },
  avatarText: { fontSize: theme.typography.secondary.fontSize, fontWeight: '800', color: theme.colors.surface },
  profileCopy: { marginLeft: 10 },
  name: { flexShrink: 1, fontSize: theme.typography.caption.fontSize, fontWeight: '800', color: theme.colors.text },
  company: { marginTop: 3, fontSize: theme.typography.caption.fontSize, color: theme.colors.textMuted },
  roleBadge: { alignSelf: 'flex-start', marginTop: 5, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 8, flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: theme.colors.primarySoft },
  roleText: { fontSize: theme.typography.caption.fontSize, fontWeight: '700', color: theme.colors.primary },
  sectionTitle: { marginTop: 15, marginBottom: 7, fontSize: theme.typography.caption.fontSize, fontWeight: '800', color: theme.colors.textMuted },
  card: { overflow: 'hidden', borderRadius: 10, backgroundColor: theme.colors.surface, shadowColor: theme.colors.textSecondary, shadowOpacity: 0.04, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  detailRow: { minHeight: 43, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  emphasizedRow: { backgroundColor: theme.colors.divider },
  detailCopy: { flex: 1 },
  detailLabel: { fontSize: theme.typography.caption.fontSize, fontWeight: '800', color: theme.colors.textMuted },
  detailValue: { marginTop: 3, fontSize: theme.typography.caption.fontSize, color: theme.colors.textMuted },
  securityRow: { height: 43, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
  securityLink: { fontSize: theme.typography.caption.fontSize, color: '#6F32E5' },
  chevron: { fontSize: 19, color: '#B2BDCE' },
  signOutButton: { minHeight: theme.touchTarget, marginTop: 13, borderRadius: 7, borderWidth: 1, borderColor: '#F1C4C8', alignItems: 'center', justifyContent: 'center' },
  signOutText: { fontSize: theme.typography.caption.fontSize, fontWeight: '800', color: '#E22F42' },
  tabBar: { height: 62, backgroundColor: theme.colors.adminBar, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  tab: { minWidth: 34, alignItems: 'center', paddingVertical: 5 },
  activeTab: { borderRadius: 17, backgroundColor: theme.colors.primary, paddingHorizontal: 10 },
  tabLabel: { marginTop: 2, color: theme.colors.surface, fontSize: theme.typography.caption.fontSize },
});
