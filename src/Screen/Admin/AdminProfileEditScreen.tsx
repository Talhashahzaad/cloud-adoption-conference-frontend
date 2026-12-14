import * as theme from '../../theme/tokens';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { api, errorMessage } from '../../services/api';
import { notify } from '../../utils/dialogs';
import { safeHttpUrl } from '../../utils/links';

type ProfileForm = { name: string; phone: string; company_name: string; designation: string; city: string; state: string; area_of_interest: string; linkedin_url: string };
const createForm = (profile?: Partial<ProfileForm>): ProfileForm => ({ name: profile?.name || '', phone: profile?.phone || '', company_name: profile?.company_name || '', designation: profile?.designation || '', city: profile?.city || '', state: profile?.state || '', area_of_interest: profile?.area_of_interest || '', linkedin_url: profile?.linkedin_url || '' });

function Field({ label, value, editable = true, onChangeText }: { label: string; value: string; editable?: boolean; onChangeText?: (value: string) => void }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} editable={editable} keyboardType={label === 'PHONE' ? 'phone-pad' : label === 'LINKEDIN URL' ? 'url' : 'default'} onChangeText={onChangeText} style={[styles.input, !editable && styles.lockedInput]} value={value} /></View>;
}

export default function AdminProfileEditScreen() {
  const router = useRouter();
  const { user, applyServerUser, refreshUser } = useAuth();
  const savingRef = useRef(false);
  const [form, setForm] = useState<ProfileForm>(() => createForm(user || undefined));
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const name = form.name || user?.name || '-';
  const initials = name.split(' ').map((part) => part[0]).join('').toUpperCase().slice(0, 2) || 'A';
  const rawRole = typeof user?.role === 'string' ? user.role : 'Administrator';
  const role = rawRole.replace(/\b\w/g, (letter) => letter.toUpperCase());
  const updateField = (field: keyof ProfileForm) => (value: string) => setForm((current) => ({ ...current, [field]: value }));

  // Load the latest stored profile once, then fill the form from it.
  useEffect(() => {
    let active = true;
    void refreshUser().then((fresh) => {
      if (!active) return;
      if (fresh) setForm(createForm(fresh));
      else setError('Showing your saved details. The latest profile could not be loaded.');
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [refreshUser]);

  const saveProfile = async () => {
    if (savingRef.current) return;
    if (!form.name.trim() || !form.phone.trim() || !form.company_name.trim() || !form.designation.trim() || !form.city.trim() || !form.state.trim()) {
      setError('Name, phone, company, designation, city and state are required.');
      return;
    }
    if (form.linkedin_url.trim() && !safeHttpUrl(form.linkedin_url)) {
      setError('Enter a full LinkedIn link, for example https://www.linkedin.com/in/your-name.');
      return;
    }
    if (!user?.token) { setError('Your session has expired. Please sign in again.'); return; }
    savingRef.current = true;
    setError(''); setIsSaving(true);
    try {
      const optional = (value: string) => (value.trim() ? value.trim() : null);
      // Email, role and status are not editable through PUT /profile and are not sent.
      const response = await api.updateProfile(user.token, {
        name: form.name.trim(),
        phone: form.phone.trim(),
        company_name: form.company_name.trim(),
        designation: form.designation.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        area_of_interest: optional(form.area_of_interest),
        linkedin_url: optional(form.linkedin_url),
      });
      if (response.data) await applyServerUser(user.token, response.data);
      notify('Profile updated', response.message || 'Your profile changes have been saved.', () => router.back());
    } catch (saveError) { setError(errorMessage(saveError, 'Unable to save profile changes.')); } finally { savingRef.current = false; setIsSaving(false); }
  };

  return <View style={styles.screen}><StatusBar style="dark" /><SafeAreaView style={styles.safeArea}>
    <View style={styles.header}><Pressable disabled={isSaving} onPress={() => router.back()}><Text style={styles.back}>Back to Profile</Text></Pressable><Pressable disabled={isSaving} onPress={saveProfile} style={[styles.savePill, isSaving && styles.disabled]}>{isSaving ? <ActivityIndicator color={theme.colors.surface} size="small" /> : <Text style={styles.savePillText}>Save</Text>}</Pressable></View>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
     keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    style={styles.flex}>
      <ScrollView contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    showsVerticalScrollIndicator={false}>
      {isLoading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} size="large" /><Text style={styles.loadingText}>Loading profile...</Text></View> : <><View style={styles.profileCard}><View style={styles.avatar}><Text style={styles.avatarText}>{initials}</Text></View><View><Text style={styles.name}>{name}</Text><Text style={styles.company}>{form.company_name || '-'}</Text><Text style={styles.role}>{role}</Text></View></View>
      <Text style={styles.section}>ACCOUNT DETAILS</Text><View style={styles.card}>
        <Field label="FULL NAME" value={form.name} onChangeText={updateField('name')} /><Field label="PHONE" value={form.phone} onChangeText={updateField('phone')} /><Field label="COMPANY NAME" value={form.company_name} onChangeText={updateField('company_name')} /><Field label="DESIGNATION" value={form.designation} onChangeText={updateField('designation')} /><Field label="CITY" value={form.city} onChangeText={updateField('city')} /><Field label="STATE" value={form.state} onChangeText={updateField('state')} /><Field label="AREA OF INTEREST" value={form.area_of_interest} onChangeText={updateField('area_of_interest')} /><Field label="LINKEDIN URL" value={form.linkedin_url} onChangeText={updateField('linkedin_url')} /><Field label="EMAIL ADDRESS" value={user?.email || '-'} editable={false} /><Field label="ACCESS LEVEL" value={role} editable={false} />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      </View>
      <Pressable disabled={isSaving} onPress={saveProfile} style={[styles.saveChanges, isSaving && styles.disabled]}>{isSaving ? <ActivityIndicator color={theme.colors.surface} /> : <Text style={styles.saveChangesText}>Save Changes</Text>}</Pressable></>}
    </ScrollView></KeyboardAvoidingView>
  </SafeAreaView></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background }, safeArea: { flex: 1 }, flex: { flex: 1 }, header: { minHeight: 52, paddingHorizontal: theme.spacing.md, alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', backgroundColor: theme.colors.surface }, back: { color: theme.colors.text, fontSize: theme.typography.secondary.fontSize, fontWeight: '800' }, savePill: { minWidth: 52, minHeight: theme.touchTarget, paddingHorizontal: 13, paddingVertical: theme.spacing.sm, alignItems: 'center', justifyContent: 'center', borderRadius: 15, backgroundColor: theme.colors.primary }, savePillText: { color: theme.colors.surface, fontSize: theme.typography.caption.fontSize, fontWeight: '800' },
  content: {
    padding: theme.spacing.md,
    paddingBottom: 120 }, loading: { minHeight: 260, alignItems: 'center', justifyContent: 'center' }, loadingText: { marginTop: 10, color: theme.colors.textMuted, fontSize: theme.typography.secondary.fontSize }, profileCard: { padding: 14, borderRadius: theme.radius.lg, flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.surface }, avatar: { width: 46, height: 46, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.primary }, avatarText: { color: theme.colors.surface, fontSize: 14, fontWeight: '800' }, name: { flexShrink: 1, marginLeft: 10, color: theme.colors.text, fontSize: theme.typography.secondary.fontSize, fontWeight: '800' }, company: { marginLeft: 10, marginTop: 3, color: theme.colors.textMuted, fontSize: theme.typography.caption.fontSize }, role: { marginLeft: 10, marginTop: 5, color: theme.colors.primary, fontSize: theme.typography.caption.fontSize }, section: { marginTop: 15, marginBottom: 7, color: theme.colors.textMuted, fontSize: theme.typography.caption.fontSize, fontWeight: '800' }, card: { padding: theme.spacing.md, borderRadius: theme.radius.lg, backgroundColor: theme.colors.surface }, field: { marginBottom: 10 }, label: { marginBottom: 5, color: theme.colors.primary, fontSize: theme.typography.caption.fontSize, fontWeight: '800' }, input: { minHeight: theme.touchTarget, paddingHorizontal: 10, borderWidth: 1, borderRadius: 7, borderColor: theme.colors.primary, color: theme.colors.text, fontSize: theme.typography.secondary.fontSize }, lockedInput: { borderColor: theme.colors.border, backgroundColor: theme.colors.divider, color: theme.colors.textMuted }, error: { flexShrink: 1, color: theme.colors.danger, fontSize: theme.typography.caption.fontSize }, saveChanges: { minHeight: theme.touchTarget, marginTop: 17, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: theme.colors.primary }, disabled: { opacity: 0.6 }, saveChangesText: { color: theme.colors.surface, fontSize: theme.typography.secondary.fontSize, fontWeight: '800' },
});
