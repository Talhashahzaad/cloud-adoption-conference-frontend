import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SuperAdminTabBar from '../../components/SuperAdminTabBar';

const fallbackAdmins = [['SA', 'Super Admin', 'superadmin@cas.com', '#7C3AED', 'Active'], ['CA', 'Admin User', 'admin@cloudadoptionsolutions.com', '#7C3AED', 'Active']];

type UserManagementListProps = { admin?: boolean; people?: string[][]; isLoading?: boolean; error?: string | null; onDeleteAdmin?: (id: string) => Promise<void>; onViewAdmin?: (id: string) => Promise<Record<string, unknown>> };

function EditAdminModal({ visible, name, initialStatus, onClose }: { visible: boolean; name: string; initialStatus: string; onClose: () => void }) {
  const [status, setStatus] = useState(initialStatus === 'Disabled' ? 'Disabled' : 'Active');
  const [role, setRole] = useState('Admin');

  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}><View style={styles.modalOverlay}><View style={styles.modal}><Text style={styles.modalTitle}>Edit Admin</Text><Text style={styles.modalLabel}>STATUS</Text><View style={styles.optionsRow}><Pressable onPress={() => setStatus('Active')} style={[styles.statusOption, status === 'Active' && styles.activeStatus]}><Text style={[styles.statusText, status === 'Active' && styles.activeStatusText]}>Active</Text></Pressable><Pressable onPress={() => setStatus('Disabled')} style={[styles.statusOption, status === 'Disabled' && styles.disabledStatus]}><Text style={[styles.statusText, status === 'Disabled' && styles.disabledStatusText]}>Disabled</Text></Pressable></View><Text style={styles.modalLabel}>ROLE</Text><View style={styles.roleRow}><Pressable onPress={() => setRole('Admin')} style={[styles.roleOption, role === 'Admin' && styles.adminRole]}><Text style={[styles.roleText, role === 'Admin' && styles.adminRoleText]}>Admin</Text></Pressable><Pressable onPress={() => setRole('Super Admin')} style={[styles.roleOption, role === 'Super Admin' && styles.superAdminRole]}><Text style={[styles.roleText, role === 'Super Admin' && styles.superAdminRoleText]}>Super Admin</Text></Pressable></View><Pressable onPress={onClose} style={styles.done}><Text style={styles.doneText}>Done</Text></Pressable></View></View></Modal>;
}

function AdminDetailsModal({ visible, details, isLoading, onClose }: { visible: boolean; details: Record<string, unknown> | null; isLoading: boolean; onClose: () => void }) {
  const value = (key: string) => typeof details?.[key] === 'string' || typeof details?.[key] === 'number' ? String(details[key]) : '—';
  const role = details?.role;
  const roleLabel = typeof role === 'string' ? role : role && typeof role === 'object' && typeof (role as { name?: unknown }).name === 'string' ? (role as { name: string }).name : 'Admin';

  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}><View style={styles.modalOverlay}><View style={styles.modal}><Text style={styles.modalTitle}>Admin Details</Text>{isLoading ? <View style={styles.detailsLoader}><Text style={styles.detailsLoadingText}>Loading details...</Text></View> : <View style={styles.details}>{[['Name', value('name')], ['Email', value('email')], ['Phone', value('phone')], ['Company', value('company_name')], ['Designation', value('designation')], ['Role', roleLabel], ['Status', value('status')]].map(([label, detail]) => <View key={label} style={styles.detailRow}><Text style={styles.detailLabel}>{label}</Text><Text style={styles.detailValue}>{detail}</Text></View>)}</View>}<Pressable onPress={onClose} style={styles.done}><Text style={styles.doneText}>Close</Text></Pressable></View></View></Modal>;
}

export default function UserManagementList({ admin = false, people, isLoading = false, error = null, onDeleteAdmin, onViewAdmin }: UserManagementListProps) {
  const router = useRouter();
  const data = people || (admin ? fallbackAdmins : []);
  const title = admin ? 'Admin Users' : 'Users List';
  const [query, setQuery] = useState('');
  const [editingAdmin, setEditingAdmin] = useState<string[] | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [viewingDetails, setViewingDetails] = useState<Record<string, unknown> | null>(null);
  const [isViewing, setIsViewing] = useState(false);
  const filteredData = useMemo(() => {
    const search = query.trim().toLowerCase();
    return search ? data.filter((person) => `${person[1]} ${person[2]}`.toLowerCase().includes(search)) : data;
  }, [data, query]);

  const viewAdmin = async (person: string[]) => {
    if (!person[5] || !onViewAdmin) return;
    setViewingDetails({ name: person[1], email: person[2], status: person[4] || 'Active' });
    setIsViewing(true);
    try { setViewingDetails(await onViewAdmin(person[5])); }
    catch (requestError) { Alert.alert('Unable to load admin details', requestError instanceof Error ? requestError.message : 'Please try again.'); setViewingDetails(null); }
    finally { setIsViewing(false); }
  };

  const confirmDelete = (person: string[]) => {
    if (!person[5] || !onDeleteAdmin) return;
    Alert.alert('Delete Admin', `Are you sure you want to delete ${person[1]}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          setDeletingId(person[5]);
          try { await onDeleteAdmin(person[5]); }
          catch (requestError) { Alert.alert('Unable to delete admin', requestError instanceof Error ? requestError.message : 'Please try again.'); }
          finally { setDeletingId(null); }
        }
      },
    ]);
  };

  return <View style={styles.screen}><StatusBar style="dark" /><SafeAreaView style={styles.safe}><View style={styles.header}><Pressable accessibilityLabel="Go back" accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}><SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={19} tintColor="#253046" /></Pressable><Text style={styles.headerText}>{title}</Text></View><ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}><View style={styles.titleRow}><View><Text style={styles.title}>{title}</Text><Text style={styles.count}>{isLoading ? `Loading ${admin ? 'admins' : 'users'}...` : `${filteredData.length} ${admin ? 'admins' : 'registered users'}`}</Text></View>{admin && <Pressable onPress={() => router.push('/superadmin-admin-create')} style={styles.new}><Text style={styles.newText}>+ New Admin</Text></Pressable>}</View>{!admin && <View style={styles.search}><SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={14} tintColor="#8A96A9" /><TextInput value={query} onChangeText={setQuery} placeholder="Search name or email" placeholderTextColor="#8A96A9" style={styles.searchInput} /></View>}{error ? <Text style={styles.error}>{error}</Text> : null}<View style={styles.list}>{!isLoading && filteredData.length === 0 ? <Text style={styles.empty}>{admin ? 'No admins found.' : 'No registered users found.'}</Text> : filteredData.map((person) => <View key={`${person[1]}-${person[2]}`} style={styles.row}><View style={[styles.avatar, { backgroundColor: person[3] }]}><Text style={styles.avatarText}>{person[0]}</Text></View><View style={styles.copy}><Text style={styles.name}>{person[1]}</Text><Text style={styles.email}>{person[2]}</Text><View style={styles.badges}><Text style={styles.roleBadge}>{admin ? 'Admin' : 'Attendee'}</Text><Text style={[styles.statusBadge, ['Rejected', 'Inactive', 'Disabled'].includes(person[4]) ? styles.disabledBadge : styles.activeBadge]}>{person[4] || 'Active'}</Text></View></View>{admin && <><Pressable accessibilityLabel={`View ${person[1]} details`} onPress={() => void viewAdmin(person)} style={styles.view}><SymbolView name={{ ios: 'eye', android: 'visibility', web: 'visibility' }} size={12} tintColor="#2563EB" /></Pressable><Pressable accessibilityLabel={`Edit ${person[1]}`} onPress={() => person[5] && router.push(`/superadmin-admin-edit?id=${encodeURIComponent(person[5])}` as never)} style={styles.iconButton}><SymbolView name={{ ios: 'square.and.pencil', android: 'edit', web: 'edit' }} size={11} tintColor="#7C3AED" /></Pressable><Pressable disabled={deletingId === person[5]} accessibilityLabel={`Delete ${person[1]}`} onPress={() => confirmDelete(person)} style={[styles.delete, deletingId === person[5] && styles.deleteDisabled]}><SymbolView name={{ ios: 'trash', android: 'delete', web: 'delete' }} size={11} tintColor="#F05262" /></Pressable></>}</View>)}</View></ScrollView><SuperAdminTabBar activeTab="Users" /><EditAdminModal visible={Boolean(editingAdmin)} name={editingAdmin?.[1] || ''} initialStatus={editingAdmin?.[4] || 'Active'} onClose={() => setEditingAdmin(null)} /><AdminDetailsModal visible={Boolean(viewingDetails)} details={viewingDetails} isLoading={isViewing} onClose={() => { setViewingDetails(null); setIsViewing(false); }} /></SafeAreaView></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7F8FC' }, safe: { flex: 1 }, header: { height: 52, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#E4E8EF' }, backButton: { position: 'absolute', left: 12, width: 34, height: 34, alignItems: 'center', justifyContent: 'center' }, headerText: { fontSize: 13, fontWeight: '800', color: '#1D2639' }, content: { padding: 12 }, titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, title: { fontSize: 21, fontWeight: '800', color: '#1D2639' }, count: { marginTop: 3, fontSize: 8, color: '#718098' }, new: { borderRadius: 15, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: '#7C3AED' }, newText: { fontSize: 8, fontWeight: '800', color: '#FFF' }, search: { height: 38, marginTop: 9, paddingHorizontal: 10, borderRadius: 9, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#FFF', elevation: 1 }, searchInput: { flex: 1, height: '100%', padding: 0, borderWidth: 0, fontSize: 11, color: '#354057' }, error: { marginTop: 10, color: '#C62828', fontSize: 10 }, empty: { padding: 18, color: '#65758C', fontSize: 10, textAlign: 'center' }, list: { marginTop: 8, borderRadius: 10, overflow: 'hidden', backgroundColor: '#FFF', elevation: 2 }, row: { minHeight: 54, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#E5E9F0' }, avatar: { width: 28, height: 28, borderRadius: 7, alignItems: 'center', justifyContent: 'center' }, avatarText: { fontSize: 9, fontWeight: '800', color: '#FFF' }, copy: { flex: 1, marginLeft: 8 }, name: { fontSize: 9, fontWeight: '800', color: '#253046' }, email: { marginTop: 2, fontSize: 7, color: '#65758C' }, badges: { marginTop: 4, flexDirection: 'row', gap: 4 }, roleBadge: { paddingHorizontal: 4, paddingVertical: 1, borderRadius: 3, overflow: 'hidden', fontSize: 6, color: '#65758C', backgroundColor: '#EEF3F9' }, statusBadge: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4, overflow: 'hidden', fontSize: 6, fontWeight: '800', color: '#FFF' }, activeBadge: { backgroundColor: '#00A878' }, disabledBadge: { backgroundColor: '#E52F3F' }, view: { width: 22, height: 22, marginLeft: 3, borderRadius: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAF2FF' }, iconButton: { width: 22, height: 22, marginLeft: 3, borderRadius: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F0E9FF' }, delete: { width: 22, height: 22, marginLeft: 3, borderRadius: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF0F1' }, deleteDisabled: { opacity: .45 }, modalOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22, backgroundColor: 'rgba(0,0,0,.48)' }, modal: { width: '100%', maxWidth: 330, padding: 15, borderRadius: 12, backgroundColor: '#FFF', shadowColor: '#000', shadowOpacity: .2, shadowRadius: 10, elevation: 8 }, modalTitle: { color: '#172238', fontSize: 13, fontWeight: '800' }, modalLabel: { marginTop: 13, marginBottom: 6, color: '#66758D', fontSize: 7, fontWeight: '800' }, optionsRow: { flexDirection: 'row', gap: 6 }, statusOption: { flex: 1, height: 23, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F0F3F8' }, activeStatus: { backgroundColor: '#00A878' }, disabledStatus: { backgroundColor: '#7C3AED' }, statusText: { color: '#66758D', fontSize: 8, fontWeight: '800' }, activeStatusText: { color: '#FFF' }, disabledStatusText: { color: '#FFF' }, roleRow: { flexDirection: 'row', gap: 6 }, roleOption: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: '#F1EAFE' }, adminRole: { backgroundColor: '#EADDFF' }, superAdminRole: { backgroundColor: '#7C3AED' }, roleText: { color: '#7C3AED', fontSize: 8, fontWeight: '800' }, adminRoleText: { color: '#7C3AED' }, superAdminRoleText: { color: '#FFF' }, details: { marginTop: 8 }, detailRow: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#E5E9F0' }, detailLabel: { color: '#65758C', fontSize: 9, fontWeight: '700' }, detailValue: { maxWidth: '65%', color: '#253046', fontSize: 9, textAlign: 'right' }, detailsLoader: { height: 180, alignItems: 'center', justifyContent: 'center' }, detailsLoadingText: { color: '#65758C', fontSize: 10 }, done: { height: 29, marginTop: 16, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: '#7C3AED' }, doneText: { color: '#FFF', fontSize: 9, fontWeight: '800' },
});
