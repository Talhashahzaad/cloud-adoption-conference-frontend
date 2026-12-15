import * as theme from '../../theme/tokens';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ExportDataLoader, { ExportDataConfirmation } from '../../components/ExportDataLoader';
import SuperAdminTabBar from '../../components/SuperAdminTabBar';
import { useAuth } from '../../context/AuthContext';
import { useAttendeeDataExport } from '../../hooks/useAttendeeDataExport';
import { adminApi, errorMessage, fetchAllPages, registrationApi, type RegistrationEntry } from '../../services/api';

const metricIcons = {
  calendar: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  clock: { ios: 'clock', android: 'schedule', web: 'schedule' },
  'person.2': { ios: 'person.2', android: 'group', web: 'group' },
} as const;

type Metric = { label: string; detail: string; value: string; icon: 'calendar' | 'clock' | 'person.2'; color: string; route: string };
const actionItems = [
  { label: 'Create Conference', icon: { ios: 'plus', android: 'add', web: 'add' }, route: '/superadmin-events?create=1', background: '#FAF7FF', iconBackground: '#EBDDFF', iconColor: theme.colors.primary },
  { label: 'Watchlist', icon: { ios: 'clock', android: 'schedule', web: 'schedule' }, route: '/superadmin-people', background: '#FFFCF7', iconBackground: '#FBEFDF', iconColor: '#EF8600' },
  { label: 'Notifications', icon: { ios: 'bell', android: 'notifications', web: 'notifications' }, route: '/superadmin-notifications', background: '#F2FCFF', iconBackground: '#D9F4FB', iconColor: '#00A5C8' },
  {
    label: 'Export Data',
    icon: { ios: 'square.and.arrow.down', android: 'download', web: 'download' },
    route: 'export',
    background: '#F2FDF9',
    iconBackground: '#DCF6ED',
    iconColor: theme.colors.success,
  },
] as const;

function initials(name?: string) { return (name || 'User').split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase(); }

export default function SuperAdminDashboardScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const token = user?.token;
  const { cancelExport, confirmExport, isConfirmationVisible, isExporting, startExport } = useAttendeeDataExport(token);
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [recent, setRecent] = useState<RegistrationEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async (active: () => boolean) => {
    if (!token) { setError('Please sign in again to view the dashboard.'); setIsLoading(false); return; }
    setIsLoading(true); setError(null);
    try {
      const [conferenceResult, registrationResult] = await Promise.all([
        fetchAllPages((page) => adminApi.conferences(token, page)),
        fetchAllPages((page) => registrationApi.list(token, undefined, page)),
      ]);
      if (!active()) return;
      const conferences = conferenceResult.items;
      const registrations = registrationResult.items;
      const pending = registrations.filter((entry) => entry.approval_status === 'pending');
      setMetrics([
        { label: 'Active Conferences', detail: 'Marked active by staff', value: String(conferences.filter((conference) => conference.status === 'active').length), icon: 'calendar', color: theme.colors.primary, route: '/superadmin-events' },
        { label: 'Pending Approvals', detail: 'Require your attention', value: String(pending.length), icon: 'clock', color: '#F28B00', route: '/superadmin-people' },
        { label: 'Total Registrations', detail: 'All statuses', value: String(registrations.length), icon: 'person.2', color: theme.colors.success, route: '/superadmin-users' },
      ]);
      setRecent([...pending, ...registrations.filter((entry) => entry.approval_status !== 'pending')].sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()).slice(0, 3));
    } catch (requestError) {
      if (!active()) return;
      setError(errorMessage(requestError, 'Unable to load dashboard data.'));
      setMetrics([]); setRecent([]);
    } finally { if (active()) setIsLoading(false); }
  }, [token]);

  useFocusEffect(useCallback(() => {
    let active = true;
    void loadDashboard(() => active);
    return () => { active = false; };
  }, [loadDashboard]));

  return <View style={styles.screen}><StatusBar style="dark" /><SafeAreaView style={styles.safe}><View style={styles.header}><Text style={styles.headerTitle}>Dashboard</Text></View><ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}><Text style={styles.title}>Dashboard</Text><Text style={styles.subtitle}>Cloud Adoption Solutions</Text>{isLoading ? <View style={styles.loader}><ActivityIndicator color={theme.colors.primary} /></View> : error ? <Text style={styles.error}>{error}</Text> : <><View>{metrics.map((metric) => <Pressable key={metric.label} onPress={() => router.push(metric.route as never)} style={[styles.metricCard, { backgroundColor: `${metric.color}12` }]}><View style={[styles.iconBox, { backgroundColor: `${metric.color}18` }]}><SymbolView name={metricIcons[metric.icon]} size={17} tintColor={metric.color} /></View><View style={styles.metricCopy}><Text style={styles.metricValue}>{metric.value}</Text><Text style={styles.metricLabel}>{metric.label}</Text><Text style={styles.metricDetail}>{metric.detail}</Text></View><Text style={[styles.chevron, { color: metric.color }]}>›</Text></Pressable>)}
  </View>
    <Text
      style={styles.sectionTitle}>
      QUICK ACTIONS
    </Text>
    <View
      style={styles.actions}>{actionItems.map((action) =>
        <Pressable
          key={action.label}
          onPress={() => {
            if (action.route === 'export') {
              confirmExport();
            } else {
              router.push(action.route as never);
            }
          }}
          style={[styles.action, { backgroundColor: action.background }]}>
          <View style={[styles.actionIcon, { backgroundColor: action.iconBackground }]}>
            <SymbolView name={action.icon} size={27} tintColor={action.iconColor} />
          </View>
          <Text style={styles.actionText}>{action.label}</Text></Pressable>)}
    </View>
    <Text style={styles.sectionTitle}>RECENT USER ACTIVITY</Text><View style={styles.activityCard}>{recent.length === 0 ? <Text style={styles.empty}>No recent registration activity.</Text> : recent.map((entry, index) => <Pressable key={entry.id} onPress={() => router.push('/superadmin-people')} style={styles.activityRow}><View style={[styles.activityAvatar, { backgroundColor: [theme.colors.primary, theme.colors.success, '#D97706'][index % 3] }]}><Text style={styles.activityAvatarText}>{initials(entry.user?.name ?? undefined)}</Text></View><View style={styles.activityCopy}><Text style={styles.activityName}>{entry.user?.name || 'Unnamed User'}</Text><Text style={styles.activityDetail}>{[entry.user?.company_name, entry.ticket_reference].filter(Boolean).join(' · ') || entry.user?.email || 'Registration submitted'}</Text></View><Text style={[styles.status, entry.approval_status === 'approved' ? styles.approved : entry.approval_status === 'rejected' ? styles.rejected : styles.pending]}>{entry.approval_status}</Text></Pressable>)}</View></>}</ScrollView><SuperAdminTabBar activeTab="Home" /><ExportDataConfirmation visible={isConfirmationVisible} onCancel={cancelExport} onConfirm={startExport} /><ExportDataLoader visible={isExporting} /></SafeAreaView></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background }, safe: { flex: 1 }, header: { minHeight: 52, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border }, headerTitle: { flexShrink: 1, color: theme.colors.text, fontSize: theme.typography.secondary.fontSize, fontWeight: '800' }, content: { padding: theme.spacing.md, paddingBottom: theme.spacing.xl }, title: { flexShrink: 1, fontSize: theme.typography.screenTitle.fontSize, fontWeight: '800', color: theme.colors.text }, subtitle: { flexShrink: 1, marginTop: 3, marginBottom: 10, fontSize: theme.typography.caption.fontSize, color: theme.colors.textMuted }, loader: { paddingVertical: 48, alignItems: 'center' }, error: { flexShrink: 1, padding: theme.spacing.md, borderRadius: 8, color: theme.colors.danger, backgroundColor: theme.colors.dangerSoft, fontSize: theme.typography.caption.fontSize }, metricCard: { minHeight: 62, marginBottom: 9, padding: 10, borderRadius: 11, flexDirection: 'row', alignItems: 'center' }, iconBox: { width: 33, height: 33, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }, metricCopy: { flex: 1, marginLeft: 10 }, metricValue: { fontSize: 19, fontWeight: '800', color: theme.colors.text }, metricLabel: { fontSize: theme.typography.caption.fontSize, fontWeight: '800', color: theme.colors.text }, metricDetail: { fontSize: theme.typography.caption.fontSize, color: theme.colors.textMuted }, chevron: { fontSize: 22 }, sectionTitle: { marginTop: 9, marginBottom: 7, fontSize: theme.typography.caption.fontSize, fontWeight: '800', color: '#60718A' }, actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, action: { width: '48%', height: 170, borderRadius: 20, alignItems: 'center', justifyContent: 'center', shadowColor: theme.colors.textSecondary, shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 }, actionIcon: { width: 74, height: 74, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }, actionText: { marginTop: 17, fontSize: theme.typography.secondary.fontSize, fontWeight: '800', color: '#172238' }, activityCard: { overflow: 'hidden', borderRadius: 11, backgroundColor: theme.colors.surface }, empty: { padding: 17, color: theme.colors.textMuted, fontSize: theme.typography.caption.fontSize, textAlign: 'center' }, activityRow: { minHeight: 52, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border }, activityAvatar: { width: 27, height: 27, borderRadius: 7, alignItems: 'center', justifyContent: 'center' }, activityAvatarText: { color: theme.colors.surface, fontSize: theme.typography.caption.fontSize, fontWeight: '800' }, activityCopy: { flex: 1, marginLeft: theme.spacing.sm }, activityName: { fontSize: theme.typography.caption.fontSize, fontWeight: '800', color: theme.colors.text }, activityDetail: { marginTop: 2, fontSize: theme.typography.caption.fontSize, color: theme.colors.textMuted }, status: { paddingHorizontal: 6, paddingVertical: 3, borderRadius: 7, overflow: 'hidden', fontSize: theme.typography.caption.fontSize, fontWeight: '800', color: theme.colors.surface, textTransform: 'capitalize' }, pending: { backgroundColor: theme.colors.warning }, approved: { backgroundColor: theme.colors.success }, rejected: { backgroundColor: '#E92A2A' },
});
