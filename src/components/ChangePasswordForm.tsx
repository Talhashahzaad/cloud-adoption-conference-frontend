import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../context/AuthContext';
import { api, ApiError, errorMessage } from '../services/api';
import { colors, elevation, layout, radius, spacing, typography } from '../theme/tokens';
import { notify } from '../utils/dialogs';
import { mergeServerErrors, validateChangePassword, type ChangePasswordForm as Form, type Errors } from '../utils/validation';
import Banner from './ui/Banner';
import Button from './ui/Button';
import ScreenHeader from './ui/ScreenHeader';
import TextField from './ui/TextField';

const EMPTY: Form = { current_password: '', password: '', password_confirmation: '' };
const FIELDS = ['current_password', 'password', 'password_confirmation'] as const;

/**
 * Change password, shared by all three roles (UAT TC-30: attendees had no way to reach it).
 *
 * The API keeps the current session valid after a password change and does not revoke other
 * tokens, so the user stays signed in. Passwords live only in component state and are cleared
 * as soon as the request completes; they are never stored or logged.
 */
export default function ChangePasswordForm() {
  const router = useRouter();
  const { user } = useAuth();
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Errors<keyof Form>>({});
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);

  const update = (key: keyof Form) => (value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const save = async () => {
    if (savingRef.current || !user?.token) return;

    const clientErrors = validateChangePassword(form);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    savingRef.current = true;
    setFormError('');
    setIsSaving(true);
    try {
      const response = await api.changePassword(user.token, form);
      setForm(EMPTY);
      notify('Password updated', response.message || 'Your password has been changed.', () => router.back());
    } catch (error) {
      if (error instanceof ApiError && error.kind === 'validation') {
        const serverErrors = mergeServerErrors(error.fieldErrors, FIELDS);
        // A wrong current password comes back as a plain 422 message without a field key.
        if (!Object.keys(serverErrors).length && /current password/i.test(error.message)) {
          serverErrors.current_password = error.message;
        }
        setErrors(serverErrors);
        if (!Object.keys(serverErrors).length) setFormError(error.message);
      } else {
        setFormError(errorMessage(error, 'Unable to change password.'));
      }
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.flex}>
        <ScreenHeader title="Change Password" onBack={() => router.back()} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
          <ScrollView
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={styles.content}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.description}>Enter your current password, then choose a new one of at least 8 characters.</Text>
            {formError ? <Banner tone="error" message={formError} /> : null}
            <View style={styles.card}>
              <TextField
                autoCapitalize="none"
                autoComplete="current-password"
                autoCorrect={false}
                error={errors.current_password}
                label="Current Password"
                onChangeText={update('current_password')}
                password
                required
                textContentType="password"
                value={form.current_password}
              />
              <TextField
                autoCapitalize="none"
                autoComplete="new-password"
                autoCorrect={false}
                error={errors.password}
                label="New Password"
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
                label="Confirm New Password"
                onChangeText={update('password_confirmation')}
                password
                required
                textContentType="newPassword"
                value={form.password_confirmation}
              />
            </View>
            <Button label="Update Password" loading={isSaving} onPress={() => void save()} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: layout.screenPadding, paddingBottom: spacing.xxxl, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  description: { ...typography.secondary, marginBottom: spacing.lg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    marginBottom: spacing.xl,
    ...elevation.card,
  },
});
