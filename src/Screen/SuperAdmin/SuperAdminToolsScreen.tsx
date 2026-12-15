import * as theme from '../../theme/tokens';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { notify } from '../../utils/dialogs';
import { ScrollView, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ExportDataLoader, { ExportDataConfirmation } from '../../components/ExportDataLoader';
import SuperAdminTabBar from '../../components/SuperAdminTabBar';
import { useAuth } from '../../context/AuthContext';
import { useAttendeeDataExport } from '../../hooks/useAttendeeDataExport';

const tools = [
  // { title: 'Configure Fields', detail: 'Manage sign-up form fields and interests', icon: { ios: 'slider.horizontal.3', android: 'tune', web: 'tune' }, color: theme.colors.primary, background: theme.colors.primarySoft },
  { title: 'Send Notifications', detail: 'Broadcast messages to attendees', icon: { ios: 'bell', android: 'notifications', web: 'notifications' }, color: theme.colors.primary, background: theme.colors.primarySoft },
  { title: 'Export Data', detail: 'Download attendee records as CSV', icon: { ios: 'square.and.arrow.down', android: 'download', web: 'download' }, color: theme.colors.success, background: theme.colors.successSoft },
] as const;

export default function SuperAdminToolsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { cancelExport, confirmExport, isConfirmationVisible, isExporting, startExport } = useAttendeeDataExport(user?.token);

  const pressTool = (title: string) => {
    if (title === 'Export Data') { confirmExport(); return; }
    if (title === 'Send Notifications') { router.push('/superadmin-notifications'); return; }
    notify(title, 'This tool will be available soon.');
  };

  return <View style={styles.screen}><StatusBar style="dark" /><SafeAreaView style={styles.safeArea}>
    <View style={styles.header}><Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={() => router.replace('/superadmin-dashboard')} hitSlop={10} style={styles.backButton}><SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={19} tintColor={theme.colors.text} /></Pressable><Text style={styles.headerTitle}>Tools</Text><View style={styles.headerSpacer} /></View>
    <ScrollView contentContainerStyle={styles.content}><Text style={styles.title}>Tools</Text><Text style={styles.subtitle}>Admin tools & configuration</Text>
      {tools.map((tool) => <Pressable key={tool.title} accessibilityRole="button" accessibilityLabel={tool.title} onPress={() => pressTool(tool.title)} style={styles.card}><View style={[styles.iconBox, { backgroundColor: tool.background }]}><SymbolView name={tool.icon} size={19} tintColor={tool.color} /></View><View style={styles.copy}><Text style={styles.cardTitle}>{tool.title}</Text><Text style={styles.detail}>{tool.detail}</Text></View><Text style={styles.chevron}>›</Text></Pressable>)}
    </ScrollView>
    <SuperAdminTabBar activeTab="Tools" />
    <ExportDataConfirmation visible={isConfirmationVisible} onCancel={cancelExport} onConfirm={startExport} />
    <ExportDataLoader visible={isExporting} />
  </SafeAreaView></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background }, safeArea: { flex: 1 }, header: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border }, headerTitle: { flexShrink: 1, fontSize: theme.typography.secondary.fontSize, fontWeight: '800', color: theme.colors.text }, backButton: { width: 44, alignItems: 'center', justifyContent: 'center' }, headerSpacer: { width: 44 }, content: { flexGrow: 1, padding: theme.spacing.md }, title: { flexShrink: 1, fontSize: theme.typography.screenTitle.fontSize, fontWeight: '800', color: theme.colors.text }, subtitle: { flexShrink: 1, marginTop: 3, marginBottom: 10, fontSize: theme.typography.caption.fontSize, color: theme.colors.textMuted }, card: { minHeight: 62, marginBottom: 9, padding: 10, borderRadius: theme.radius.lg, alignItems: 'center', flexDirection: 'row', backgroundColor: theme.colors.surface, shadowColor: theme.colors.textSecondary, shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }, iconBox: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }, copy: { flex: 1, marginLeft: 11 }, cardTitle: { fontSize: theme.typography.caption.fontSize, fontWeight: '800', color: theme.colors.text }, detail: { flexShrink: 1, marginTop: 3, fontSize: theme.typography.caption.fontSize, color: theme.colors.textMuted }, chevron: { fontSize: 20, color: '#B2BDCE' },
});
