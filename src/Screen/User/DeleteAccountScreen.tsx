import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Banner from '../../components/ui/Banner';
import Button from '../../components/ui/Button';
import ScreenHeader from '../../components/ui/ScreenHeader';
import TextField from '../../components/ui/TextField';
import { useAuth } from '../../context/AuthContext';
import { api, ApiError, errorMessage } from '../../services/api';
import { colors, elevation, layout, radius, spacing, typography } from '../../theme/tokens';
import { confirmAction } from '../../utils/dialogs';

const CONSEQUENCES = [
  'You will be signed out immediately and will not be able to sign in again.',
  'Your profile photo and your bookmarks are removed, and you disappear from attendee lists.',
  'This cannot be undone from the app, and the same email address cannot be used to register again.',
  'Your registration record and the ticket you used are kept by the conference organisers for their records.',
];

/**
 * Attendee account deletion (UAT TC-31), DELETE /me with the current password.
 *
 * The backend closes the account by soft deletion and keeps registration and ticket history, so
 * the copy says exactly that and does not promise that all personal data is erased.
 */
export default function DeleteAccountScreen() {
  const router = useRouter();
  const { user, completeAccountDeletion, refreshUser } = useAuth();
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [formError, setFormError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const deletingRef = useRef(false);

  const performDeletion = async () => {
    const token = user?.token;
    if (deletingRef.current || !token) return;

    deletingRef.current = true;
    setFormError('');
    setPasswordError('');
    setIsDeleting(true);
    try {
      await api.deleteAccount(token, password);
      setPassword('');
      // Local data is cleared only now that the server has confirmed the deletion. Clearing the
      // session unmounts every attendee screen, so back navigation cannot return to them.
      await completeAccountDeletion(token);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 503) {
          setFormError('Account deletion is temporarily unavailable. Please try again later.');
        } else if (error.kind === 'validation') {
          setPasswordError(error.fieldError('current_password') ?? error.message);
        } else if (error.kind === 'unauthorized') {
          // The token is no longer accepted. GET /me confirms that and ends the session cleanly.
          await refreshUser();
        } else if (error.kind === 'conflict') {
          setFormError('This account cannot be deleted from the app. Please contact the conference organisers for help.');
        } else if (error.kind === 'forbidden') {
          setFormError('Only attendee accounts can be deleted from the app.');
        } else if (error.isTransient) {
          // The request may or may not have reached the server. GET /me settles it: a 401 there
          // ends the session through the normal path; otherwise the account still exists.
          await refreshUser();
          setFormError(`${error.message} We could not confirm deletion. Check your account when connected before trying again.`);
        } else {
          setFormError(error.message);
        }
      } else {
        setFormError(errorMessage(error));
      }
    } finally {
      deletingRef.current = false;
      setIsDeleting(false);
    }
  };

  const requestDeletion = () => {
    if (!password) {
      setPasswordError('Enter your current password to confirm.');
      return;
    }
    confirmAction({
      title: 'Delete your account?',
      message: 'This permanently closes your account. You cannot undo this.',
      confirmLabel: 'Delete Account',
      destructive: true,
      onConfirm: () => void performDeletion(),
    });
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.flex}>
        <ScreenHeader title="Delete Account" onBack={() => router.back()} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
          <ScrollView
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={styles.content}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
          >
            <Text accessibilityRole="header" style={styles.title}>
              Before you delete your account
            </Text>
            <View style={styles.card}>
              {CONSEQUENCES.map((line) => (
                <View key={line} style={styles.bulletRow}>
                  <Text style={styles.bullet}>•</Text>
                  <Text style={styles.bulletText}>{line}</Text>
                </View>
              ))}
            </View>

            {formError ? <Banner tone="error" message={formError} /> : null}

            <View style={styles.card}>
              <TextField
                autoCapitalize="none"
                autoComplete="current-password"
                autoCorrect={false}
                editable={!isDeleting}
                error={passwordError}
                label="Current Password"
                onChangeText={(value) => {
                  setPassword(value);
                  if (passwordError) setPasswordError('');
                }}
                password
                required
                textContentType="password"
                value={password}
              />
            </View>

            <Button label="Delete My Account" loading={isDeleting} onPress={requestDeletion} variant="destructive" />
            <Button disabled={isDeleting} label="Cancel" onPress={() => router.back()} style={styles.cancel} variant="text" />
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
  title: { ...typography.sectionTitle, marginBottom: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    marginBottom: spacing.xl,
    ...elevation.card,
  },
  bulletRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  bullet: { ...typography.body, color: colors.danger, fontWeight: '800' },
  bulletText: { ...typography.body, flex: 1, color: colors.textSecondary },
  cancel: { marginTop: spacing.sm },
});
