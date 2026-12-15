import * as theme from '../../theme/tokens';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { notify } from '../../utils/dialogs';
import { ScrollView, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ExportDataLoader, { ExportDataConfirmation } from '../../components/ExportDataLoader';
import { useAuth } from '../../context/AuthContext';
import { useAttendeeDataExport } from '../../hooks/useAttendeeDataExport';
import AdminBottomNav from './AdminBottomNav';

type Tool = {
  title: string;
  detail: string;
  icon: { ios: string; android: string; web: string };
  color: string;
  background: string;
};

const tools: Tool[] = [
  // { title: 'Configure Fields', detail: 'Manage sign-up form fields and interests', icon: { ios: 'slider.horizontal.3', android: 'tune', web: 'tune' }, color: theme.colors.primary, background: theme.colors.primarySoft },
  { title: 'Send Notifications', detail: 'Broadcast messages to attendees', icon: { ios: 'bell', android: 'notifications', web: 'notifications' }, color: theme.colors.primary, background: theme.colors.primarySoft },
  { title: 'Attendee Directory', detail: 'Approved attendees by conference', icon: { ios: 'person.2', android: 'group', web: 'group' }, color: theme.colors.primary, background: theme.colors.primarySoft },
  { title: 'Export Data', detail: 'Download attendee records as CSV', icon: { ios: 'square.and.arrow.down', android: 'download', web: 'download' }, color: theme.colors.success, background: '#E7F8F3' },
];

export default function AdminToolsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { cancelExport, confirmExport, isConfirmationVisible, isExporting, startExport } = useAttendeeDataExport(user?.token);

  const handleToolPress = (tool: Tool) => {
    if (tool.title === 'Export Data') {
      confirmExport();
      return;
    }
    if (tool.title === 'Attendee Directory') {
      router.push('/admin-all-people');
      return;
    }
    if (tool.title === 'Send Notifications') {
      router.push('/admin-notifications');
      return;
    }
    notify(tool.title, 'This tool will be available soon.');
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={() => router.replace('/admin-dashboard')} hitSlop={10} style={styles.backButton}>
            <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={19} tintColor={theme.colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>Tools</Text>
          <View style={styles.headerSpacer} />
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>Tools</Text>
          <Text style={styles.subtitle}>Admin tools & configuration</Text>
          {tools.map((tool) => (
            <Pressable
              key={tool.title}
              accessibilityRole="button"
              accessibilityLabel={tool.title}
              onPress={() => handleToolPress(tool)}
              style={styles.toolCard}
            >
              <View style={[styles.iconBox, { backgroundColor: tool.background }]}>
                <SymbolView
                  name={tool.icon as never}
                  size={23}
                  tintColor={tool.color}
                />
              </View>
              <View style={styles.copy}>
                <Text style={styles.toolTitle}>{tool.title}</Text>
                <Text style={styles.detail}>{tool.detail}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))}
        </ScrollView>
        <AdminBottomNav active="tools" />
        <ExportDataConfirmation visible={isConfirmationVisible} onCancel={cancelExport} onConfirm={startExport} />
        <ExportDataLoader visible={isExporting} />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background }, safeArea: { flex: 1 }, header: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border }, headerTitle: { flexShrink: 1, fontSize: theme.typography.secondary.fontSize, fontWeight: '800', color: theme.colors.text }, backButton: { width: 44, alignItems: 'center', justifyContent: 'center' }, headerSpacer: { width: 44 }, content: { flexGrow: 1, padding: theme.spacing.md }, title: { flexShrink: 1, fontSize: theme.typography.screenTitle.fontSize, fontWeight: '800', color: theme.colors.text }, subtitle: { flexShrink: 1, fontSize: theme.typography.caption.fontSize, color: theme.colors.textMuted, marginTop: 3, marginBottom: 10 }, toolCard: { minHeight: 67, marginBottom: 10, padding: theme.spacing.md, borderRadius: 13, alignItems: 'center', flexDirection: 'row', backgroundColor: theme.colors.surface, shadowColor: theme.colors.textSecondary, shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }, iconBox: { height: 40, width: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' }, copy: { flex: 1, marginLeft: theme.spacing.md }, toolTitle: { fontSize: theme.typography.caption.fontSize, fontWeight: '800', color: theme.colors.text }, detail: { flexShrink: 1, fontSize: theme.typography.caption.fontSize, color: theme.colors.textMuted, marginTop: 4 }, chevron: { fontSize: 23, color: '#B2BDCE' }, tabBar: { height: 62, backgroundColor: theme.colors.adminBar, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' }, tabText: { color: theme.colors.surface, fontSize: theme.typography.caption.fontSize }, activeTab: { borderRadius: 17, paddingHorizontal: 10, paddingVertical: 5, alignItems: 'center', backgroundColor: theme.colors.primary }, activeText: { fontSize: theme.typography.caption.fontSize, color: theme.colors.surface },
});
