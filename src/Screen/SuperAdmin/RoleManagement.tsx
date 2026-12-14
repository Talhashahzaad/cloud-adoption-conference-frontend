import * as theme from '../../theme/tokens';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SuperAdminTabBar from '../../components/SuperAdminTabBar';
import { useAuth } from '../../context/AuthContext';
import { apiRequest, type RegistrationEntry } from '../../services/api';

type Role = 'Attendee' | 'Admin' | 'Super Admin';
type Person = { id: string; name: string; email: string; role: Role };
type AdminRecord = { id?: number | string; name?: string; email?: string; role?: string | { name?: string } };

const colors = [theme.colors.primary, theme.colors.success, theme.colors.warning, '#8B5CF6', theme.colors.danger];
const initials = (name: string) => name.split(' ').filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'U';
const normalizeRole = (value: AdminRecord['role']): Role => {
  const role = (typeof value === 'string' ? value : value?.name || '').trim().toLowerCase();
  return role === 'super admin' || role === 'superadmin' ? 'Super Admin' : 'Admin';
};
const priority: Record<Role, number> = { 'Super Admin': 0, Admin: 1, Attendee: 2 };

export default function RoleManagement() {
  const router = useRouter();
  const { user } = useAuth();
  const [people, setPeople] = useState<Person[]>([]);
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPeople = useCallback(async () => {
    if (!user?.token) {
      setPeople([]);
      setError('Please sign in again to view roles.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    const registrationsEndpoint = '/admin/registrations';
    const adminsEndpoint = '/admin/admins';
    const [registrationsResult, adminsResult] = await Promise.allSettled([
      apiRequest<RegistrationEntry[] | { data?: RegistrationEntry[] }>(registrationsEndpoint, { token: user.token }),
      apiRequest<AdminRecord[] | { data?: AdminRecord[] }>(adminsEndpoint, { token: user.token }),
    ]);

    const attendees: Person[] = registrationsResult.status === 'fulfilled'
      ? (Array.isArray(registrationsResult.value.data) ? registrationsResult.value.data : registrationsResult.value.data?.data || []).map((entry) => ({ id: `attendee-${entry.user.id || entry.id}`, name: entry.user.name || 'Unnamed Attendee', email: entry.user.email || 'No email address', role: 'Attendee' }))
      : [];
    const admins: Person[] = adminsResult.status === 'fulfilled'
      ? (Array.isArray(adminsResult.value.data) ? adminsResult.value.data : adminsResult.value.data?.data || []).map((admin, index) => ({ id: `admin-${admin.id || admin.email || index}`, name: admin.name || 'Unnamed Admin', email: admin.email || 'No email address', role: normalizeRole(admin.role) }))
      : [];
    const signedInRole = typeof user.role === 'string' ? user.role : (user.role as { name?: string } | undefined)?.name || '';
    const isSignedInSuperAdmin = signedInRole.trim().toLowerCase().replace(/\s+/g, '') === 'superadmin';
    const signedInSuperAdmin: Person[] = isSignedInSuperAdmin && user.email ? [{ id: `superadmin-${user.id || user.email}`, name: user.name || 'Super Admin', email: user.email, role: 'Super Admin' }] : [];
    const combined = [...signedInSuperAdmin, ...admins, ...attendees];
    const uniquePeople = Array.from(new Map(combined.map((person) => [person.email.toLowerCase(), person])).values()).sort((first, second) => priority[first.role] - priority[second.role] || first.name.localeCompare(second.name));

    setPeople(uniquePeople);
    if (registrationsResult.status === 'rejected' && adminsResult.status === 'rejected') setError('Unable to load attendees and admins.');
    setIsLoading(false);
  }, [user]);

  useFocusEffect(useCallback(() => { void loadPeople(); }, [loadPeople]));
  const visiblePeople = useMemo(() => {
    const search = query.trim().toLowerCase();
    return search ? people.filter((person) => `${person.name} ${person.email} ${person.role}`.toLowerCase().includes(search)) : people;
  }, [people, query]);

  return <View style={styles.screen}><StatusBar style="dark" /><SafeAreaView style={styles.safe}>
    <View style={styles.header}><Pressable accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}><SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={19} tintColor={theme.colors.text} /></Pressable><Text style={styles.headerText}>Role Management</Text><View style={styles.backButton} /></View>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><Text style={styles.title}>Role Management</Text><Text style={styles.subtitle}>All attendees, admins, and super admins</Text><View style={styles.search}><SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={14} tintColor={theme.colors.textMuted} /><TextInput value={query} onChangeText={setQuery} placeholder="Search any user" placeholderTextColor={theme.colors.textMuted} style={styles.input} /></View>{isLoading ? <View style={styles.loader}><ActivityIndicator color={theme.colors.primary} /></View> : null}{error ? <Text style={styles.error}>{error}</Text> : null}{!isLoading && !error && !visiblePeople.length ? <Text style={styles.empty}>No people found.</Text> : null}{!isLoading && visiblePeople.length ? <View style={styles.card}>{visiblePeople.map((person, index) => <View style={styles.row} key={person.id}><View style={[styles.avatar, { backgroundColor: colors[index % colors.length] }]}><Text style={styles.avatarText}>{initials(person.name)}</Text></View><View style={styles.copy}><Text style={styles.name}>{person.name}</Text><Text style={styles.email}>{person.email}</Text></View><Text style={styles.role}>{person.role}</Text></View>)}</View> : null}</ScrollView><SuperAdminTabBar activeTab="Users" />
  </SafeAreaView></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background }, safe: { flex: 1 }, header: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border }, backButton: { width: 44, alignItems: 'center', justifyContent: 'center' }, headerText: { fontSize: theme.typography.secondary.fontSize, fontWeight: '800', color: theme.colors.text }, content: { padding: theme.spacing.md, paddingBottom: 95 }, title: { flexShrink: 1, marginTop: 4, fontSize: 21, fontWeight: '800', color: theme.colors.text }, subtitle: { flexShrink: 1, marginTop: 3, fontSize: theme.typography.caption.fontSize, color: theme.colors.textMuted }, search: { minHeight: theme.touchTarget, marginTop: theme.spacing.md, paddingHorizontal: 10, borderRadius: 9, flexDirection: 'row', gap: 7, alignItems: 'center', backgroundColor: theme.colors.surface }, input: { flex: 1, height: '100%', padding: 0, fontSize: theme.typography.secondary.fontSize, color: theme.colors.text }, card: { marginTop: 9, borderRadius: 10, overflow: 'hidden', backgroundColor: theme.colors.surface }, row: { minHeight: 53, paddingHorizontal: 11, alignItems: 'center', flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border }, avatar: { width: 29, height: 29, borderRadius: 7, alignItems: 'center', justifyContent: 'center' }, avatarText: { fontSize: theme.typography.caption.fontSize, fontWeight: '800', color: theme.colors.surface }, copy: { flex: 1, marginLeft: theme.spacing.sm }, name: { flexShrink: 1, fontSize: theme.typography.caption.fontSize, fontWeight: '800', color: theme.colors.text }, email: { flexShrink: 1, marginTop: 2, fontSize: theme.typography.caption.fontSize, color: theme.colors.textMuted }, role: { paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6, overflow: 'hidden', fontSize: theme.typography.caption.fontSize, fontWeight: '800', color: theme.colors.primary, backgroundColor: theme.colors.primarySoft }, loader: { padding: 30, alignItems: 'center' }, error: { flexShrink: 1, marginTop: 10, padding: 10, borderRadius: 8, color: theme.colors.danger, backgroundColor: theme.colors.dangerSoft, fontSize: theme.typography.caption.fontSize }, empty: { marginTop: 10, padding: theme.spacing.xl, borderRadius: 10, color: theme.colors.textMuted, backgroundColor: theme.colors.surface, textAlign: 'center', fontSize: theme.typography.caption.fontSize },
});
