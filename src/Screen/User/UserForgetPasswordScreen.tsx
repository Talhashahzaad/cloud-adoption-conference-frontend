import * as theme from '../../theme/tokens';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, ApiError, errorMessage } from '../../services/api';
import { isEmail } from '../../utils/validation';

export default function UserForgetPasswordScreen() {
  const router = useRouter();
  const scrollViewRef = useRef<ScrollView>(null);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setError('Please enter your email address');
      return;
    }

    if (!isEmail(trimmedEmail)) {
      setError('Please enter a valid email address');
      return;
    }

    setError('');
    setSuccess(false);
    setIsSubmitting(true);

    try {
      await api.forgotPassword(trimmedEmail);
      router.push({ pathname: '/verify-email', params: { email: trimmedEmail, mode: 'reset' } });
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.kind === 'validation') {
        setError('Check the email address and try again.');
        return;
      }
      setError(errorMessage(requestError, 'Failed to process request. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoidingView}
      >
        <SafeAreaView style={styles.safeArea}>
          <ScrollView
            ref={scrollViewRef}
            automaticallyAdjustKeyboardInsets={false}
            bounces={false}
            contentContainerStyle={styles.scrollContent}
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.shell}>
              <View style={styles.header}>
                <Pressable
                  accessibilityLabel="Go back to login"
                  hitSlop={12}
                  onPress={() => router.replace('/')}
                  style={styles.backButton}
                >
                  <SymbolView
                    name={{
                      ios: 'chevron.left',
                      android: 'arrow_back',
                      web: 'arrow_back',
                    }}
                    size={20}
                    tintColor={theme.colors.surface}
                  />
                </Pressable>
                <Text style={styles.headerTitle}>Reset Password</Text>
                <View style={styles.spacer} />
              </View>

              <View style={styles.hero}>
                <Image
                  accessibilityLabel="Cloud Adoption Conference"
                  contentFit="contain"
                  source={require('../../../assets/images/Logo White.png')}
                  style={styles.logo}
                />
                <Text style={styles.heroTitle}>Cloud Adoption Summit</Text>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>Forgot Your Password?</Text>
                <Text style={styles.cardDescription}>
                  Enter your email address and we&apos;ll send you instructions to reset your password.
                </Text>

                {error ? (
                  <View style={styles.errorContainer}>
                    <SymbolView
                      name={{ ios: 'exclamationmark.circle.fill', android: 'error', web: 'error' }}
                      size={16}
                      tintColor="#EF476F"
                    />
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                ) : null}

                {success ? (
                  <View style={styles.successContainer}>
                    <SymbolView
                      name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }}
                      size={16}
                      tintColor="#00A56C"
                    />
                    <Text style={styles.successText}>
                      Check your email for password reset instructions.
                    </Text>
                  </View>
                ) : null}

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Email Address</Text>
                  <View style={styles.inputWrap}>
                    <TextInput
                      autoCapitalize="none"
                      autoComplete="email"
                      editable={!isSubmitting}
                      keyboardType="email-address"
                      onChangeText={setEmail}
                      onFocus={() => {
                        // Ensure the field remains above the keyboard after it animates in.
                        setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 250);
                      }}
                      placeholder="you@company.com"
                      placeholderTextColor="#B8BECC"
                      selectionColor="#7A3FF2"
                      style={styles.input}
                      value={email}
                    />
                    <SymbolView
                      name={{
                        ios: 'envelope',
                        android: 'mail',
                        web: 'mail',
                      }}
                      size={16}
                      tintColor="#A0A7B5"
                    />
                  </View>
                </View>

                <Pressable
                  accessibilityLabel="Send reset instructions"
                  disabled={isSubmitting || success}
                  onPress={handleSubmit}
                  style={[
                    styles.submitButton,
                    (isSubmitting || success) && styles.submitButtonDisabled,
                  ]}
                >
                  <Text style={styles.submitButtonText}>
                    {isSubmitting ? 'Sending...' : 'Send Reset Instructions'}
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityLabel="Back to login"
                  onPress={() => router.replace('/')}
                  style={styles.backLink}
                >
                  <Text style={styles.backLinkText}>Back to Login</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#6D32E5',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  shell: {
    flex: 1,
    justifyContent: 'space-between',
    padding: theme.spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.lg,
  },
  backButton: {
    width: 40,
    minHeight: theme.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { flexShrink: 1,
    color: theme.colors.surface,
    fontSize: 14,
    fontWeight: '800',
  },
  spacer: {
    width: 40,
  },
  hero: {
    alignItems: 'center',
    marginVertical: theme.spacing.xl,

  },
  logo: {
    width: 60,
    height: 60,
    marginBottom: 10,
  },
  heroTitle: {
    color: theme.colors.surface,
    fontSize: theme.typography.sectionTitle.fontSize,
    fontWeight: '800',
    textAlign: 'center',
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: theme.spacing.xl,
    shadowColor: theme.colors.adminBar,
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  cardTitle: {
    color: '#202A3E',
    fontSize: theme.typography.sectionTitle.fontSize,
    fontWeight: '800',
    marginBottom: theme.spacing.sm,
  },
  cardDescription: {
    color: '#65758A',
    fontSize: theme.typography.caption.fontSize,
    lineHeight: 18,
    marginBottom: theme.spacing.lg,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFE8F0',
    borderRadius: 8,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  errorText: {
    color: '#EF476F',
    fontSize: theme.typography.caption.fontSize,
    flex: 1,
  },
  successContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5F1',
    borderRadius: 8,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  successText: {
    color: '#00A56C',
    fontSize: theme.typography.caption.fontSize,
    flex: 1,
  },
  fieldGroup: {
    marginBottom: theme.spacing.lg,
    gap: 6,
  },
  fieldLabel: {
    color: '#62708A',
    fontSize: theme.typography.caption.fontSize,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.55,
  },
  inputWrap: {
    height: 44,
    borderWidth: 1,
    borderColor: '#E1E6EF',
    borderRadius: 10,
    backgroundColor: '#FBFCFE',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  input: {
    flex: 1,
    height: '100%',
    color: '#242B3A',
    fontSize: theme.typography.secondary.fontSize,
  },
  submitButton: {
    height: 48,
    borderRadius: 10,
    backgroundColor: '#7A3FF2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: theme.colors.surface,
    fontSize: theme.typography.secondary.fontSize,
    fontWeight: '800',
  },
  backLink: {
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
  },
  backLinkText: {
    color: '#7A3FF2',
    fontSize: theme.typography.caption.fontSize,
    fontWeight: '600',
  },
});
