import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import SuperAdminTabBar from '../../components/SuperAdminTabBar';
import Banner from '../../components/ui/Banner';
import Button from '../../components/ui/Button';
import ScreenHeader from '../../components/ui/ScreenHeader';
import TextField from '../../components/ui/TextField';
import { useAuth } from '../../context/AuthContext';
import { adminUsersApi, ApiError, errorMessage, type AdminCreatePayload } from '../../services/api';
import { colors, elevation, layout, radius, spacing, typography } from '../../theme/tokens';
import { safeHttpUrl } from '../../utils/links';
import { isEmail, isProfilePhone, mergeServerErrors, type Errors } from '../../utils/validation';

type AdminForm = {
  name: string;
  email: string;
  phone: string;
  company_name: string;
  designation: string;
  city: string;
  state: string;
  area_of_interest: string;
  linkedin_url: string;
  remarks: string;
  password: string;
  password_confirmation: string;
};

const INITIAL: AdminForm = {
  name: '',
  email: '',
  phone: '',
  company_name: '',
  designation: '',
  city: '',
  state: '',
  area_of_interest: '',
  linkedin_url: '',
  remarks: '',
  password: '',
  password_confirmation: '',
};

const FIELD_NAMES = Object.keys(INITIAL) as (keyof AdminForm)[];

// StoreAdminRequest: every profile field including area_of_interest is required; LinkedIn and remarks are optional.
const REQUIRED: [keyof AdminForm, string][] = [
  ['name', 'Name'],
  ['email', 'Email address'],
  ['phone', 'Phone'],
  ['company_name', 'Company name'],
  ['designation', 'Designation'],
  ['city', 'City'],
  ['state', 'State'],
  ['area_of_interest', 'Area of interest'],
];

function validate(form: AdminForm): Errors<keyof AdminForm> {
  const errors: Errors<keyof AdminForm> = {};
  for (const [field, label] of REQUIRED) {
    if (!form[field].trim()) errors[field] = `${label} is required.`;
  }
  if (!errors.email && !isEmail(form.email)) errors.email = 'Enter a valid email address.';
  if (!errors.phone && !isProfilePhone(form.phone)) errors.phone = 'Phone can be at most 20 characters.';
  if (form.linkedin_url.trim() && !safeHttpUrl(form.linkedin_url)) errors.linkedin_url = 'Enter a full link starting with https://';
  if (form.remarks.length > 1000) errors.remarks = 'Remarks can be at most 1000 characters.';
  if (!form.password) errors.password = 'Password is required.';
  else if (form.password.length < 8) errors.password = 'Use at least 8 characters.';
  if (!form.password_confirmation) errors.password_confirmation = 'Confirm the password.';
  else if (form.password !== form.password_confirmation) errors.password_confirmation = 'Passwords do not match.';
  return errors;
}

/** Super Admin: create an Admin account (POST /admin/admins, UAT TC-32). */
export default function AdminCreateScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [form, setForm] = useState<AdminForm>(INITIAL);
  const [errors, setErrors] = useState<Errors<keyof AdminForm>>({});
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);

  const update = (key: keyof AdminForm) => (value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = async () => {
    if (savingRef.current || !user?.token) return;

    const clientErrors = validate(form);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) {
      setFormError('Please correct the highlighted fields.');
      return;
    }

    const payload: AdminCreatePayload = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      company_name: form.company_name.trim(),
      designation: form.designation.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      area_of_interest: form.area_of_interest.trim(),
      password: form.password,
      password_confirmation: form.password_confirmation,
    };
    if (form.linkedin_url.trim()) payload.linkedin_url = form.linkedin_url.trim();
    if (form.remarks.trim()) payload.remarks = form.remarks.trim();

    savingRef.current = true;
    setFormError('');
    setIsSaving(true);
    try {
      await adminUsersApi.create(user.token, payload);
      // The admin list reloads on focus, so the new account is visible on return.
      router.replace('/superadmin-admin-users');
    } catch (error) {
      if (error instanceof ApiError) setErrors(mergeServerErrors(error.fieldErrors, FIELD_NAMES));
      setFormError(errorMessage(error, 'Unable to create the admin.'));
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.flex}>
        <ScreenHeader title="New Admin" onBack={() => router.back()} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
          <ScrollView
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={styles.content}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.subtitle}>
              The new administrator can sign in straight away with this email and password. Fields marked{' '}
              <Text style={styles.required}>*</Text> are required.
            </Text>
            {formError ? <Banner tone="error" message={formError} /> : null}

            <View style={styles.card}>
              <TextField autoCapitalize="words" error={errors.name} label="Name" onChangeText={update('name')} required value={form.name} />
              <TextField
                autoCapitalize="none"
                autoCorrect={false}
                error={errors.email}
                keyboardType="email-address"
                label="Email Address"
                onChangeText={update('email')}
                required
                value={form.email}
              />
              <TextField error={errors.phone} keyboardType="phone-pad" label="Phone" maxLength={20} onChangeText={update('phone')} required value={form.phone} />
              <TextField autoCapitalize="words" error={errors.company_name} label="Company Name" onChangeText={update('company_name')} required value={form.company_name} />
              <TextField autoCapitalize="words" error={errors.designation} label="Designation" onChangeText={update('designation')} required value={form.designation} />
              <TextField autoCapitalize="words" error={errors.city} label="City" onChangeText={update('city')} required value={form.city} />
              <TextField autoCapitalize="words" error={errors.state} label="State" onChangeText={update('state')} required value={form.state} />
              <TextField error={errors.area_of_interest} label="Area of Interest" onChangeText={update('area_of_interest')} required value={form.area_of_interest} />
              <TextField
                autoCapitalize="none"
                autoCorrect={false}
                error={errors.linkedin_url}
                keyboardType="url"
                label="LinkedIn URL"
                onChangeText={update('linkedin_url')}
                placeholder="https://www.linkedin.com/in/name"
                value={form.linkedin_url}
              />
              <TextField error={errors.remarks} label="Remarks" maxLength={1000} multiline onChangeText={update('remarks')} value={form.remarks} />
            </View>

            <View style={styles.card}>
              <TextField
                autoCapitalize="none"
                autoComplete="new-password"
                autoCorrect={false}
                error={errors.password}
                helper="At least 8 characters."
                label="Password"
                onChangeText={update('password')}
                password
                required
                textContentType="newPassword"
                value={form.password}
              />
              <TextField
                autoCapitalize="none"
                autoComplete="new-password"
                autoCorrect={false}
                error={errors.password_confirmation}
                label="Confirm Password"
                onChangeText={update('password_confirmation')}
                password
                required
                textContentType="newPassword"
                value={form.password_confirmation}
              />
            </View>

            <Button label="Create Admin" loading={isSaving} onPress={() => void submit()} />
          </ScrollView>
        </KeyboardAvoidingView>
        <SuperAdminTabBar activeTab="Users" />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: layout.screenPadding, paddingBottom: spacing.xxxl, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  subtitle: { ...typography.secondary, marginBottom: spacing.lg },
  required: { color: colors.danger, fontWeight: '700' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    marginBottom: spacing.lg,
    ...elevation.card,
  },
});
