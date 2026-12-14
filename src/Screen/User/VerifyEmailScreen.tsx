import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Banner from '../../components/ui/Banner';
import Button from '../../components/ui/Button';
import ScreenHeader from '../../components/ui/ScreenHeader';
import { api, ApiError, errorMessage } from '../../services/api';
import { colors, layout, radius, spacing, typography } from '../../theme/tokens';

const RESEND_COOLDOWN_SECONDS = 60;
const RATE_LIMIT_COOLDOWN_SECONDS = 120;

type Mode = 'reset' | 'verify' | 'registered';

function maskEmail(email?: string) {
  if (!email || !email.includes('@')) return 'your email address';
  const [local, domain] = email.split('@');
  return `${local.slice(0, 1)}${'*'.repeat(Math.max(local.length - 1, 4))}@${domain}`;
}

const COPY: Record<Mode, { header: string; title: string; lead: string; hint: string }> = {
  registered: {
    header: 'Verify Your Email',
    title: 'Registration received',
    lead: 'To continue, verify the email address',
    hint: 'Open the verification link we send to that address. After you verify, the conference team reviews your registration; you can sign in once it is approved. The link opens in your browser, not in this app.',
  },
  verify: {
    header: 'Verify Your Email',
    title: 'Verify your email',
    lead: 'This account has not been verified yet. The verification link goes to',
    hint: 'Open the link in that email, then come back and sign in. If the link has expired or does not work, request a new one below.',
  },
  reset: {
    header: 'Check Your Email',
    title: 'Check your email',
    lead: 'If the account is eligible, a reset link will be sent to',
    hint: 'Open the link in your browser to choose a new password.',
  },
};

/**
 * Email step shared by registration, unverified sign-in and password reset.
 *
 * Wording is deliberately conditional: the API accepts these requests whether or not the address
 * belongs to an account, and acceptance is not proof of delivery.
 */
export default function VerifyEmailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; mode?: string }>();
  const email = typeof params.email === 'string' ? params.email : undefined;
  const mode: Mode = params.mode === 'verify' || params.mode === 'registered' ? params.mode : 'reset';
  const copy = COPY[mode];

  const [isResending, setIsResending] = useState(false);
  // A message was requested moments ago in the reset and registered flows, so those start cooled down.
  const [cooldown, setCooldown] = useState(mode === 'verify' ? 0 : RESEND_COOLDOWN_SECONDS);
  const [status, setStatus] = useState<{ tone: 'success' | 'error' | 'warning'; text: string } | null>(null);
  const resendingRef = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleResend = async () => {
    if (resendingRef.current || cooldown > 0) return;
    if (!email) {
      // Opened without an address (for example from a stale link): nothing to resend to.
      router.replace(mode === 'reset' ? '/forget-password' : '/');
      return;
    }
    resendingRef.current = true;
    setStatus(null);
    setIsResending(true);
    try {
      if (mode === 'reset') {
        await api.forgotPassword(email);
        setStatus({ tone: 'success', text: 'If the account is eligible, a password reset link will be sent.' });
      } else {
        await api.resendVerification(email);
        setStatus({
          tone: 'success',
          text: 'Request received. If this address has an unverified account, a new verification link is on its way.',
        });
      }
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (error) {
      if (error instanceof ApiError && error.kind === 'rate_limited') {
        setCooldown(error.retryAfterSeconds ?? RATE_LIMIT_COOLDOWN_SECONDS);
        setStatus({ tone: 'warning', text: 'Too many requests. Please wait a few minutes before trying again.' });
      } else if (mode === 'reset' && error instanceof ApiError && error.kind === 'validation') {
        setStatus({ tone: 'error', text: 'Check the email address and try again.' });
      } else {
        setStatus({ tone: 'error', text: errorMessage(error, 'Unable to send the request. Please try again.') });
      }
    } finally {
      resendingRef.current = false;
      setIsResending(false);
    }
  };

  const resendLabel = cooldown > 0 ? `Resend Link (${cooldown}s)` : 'Resend Link';

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <ScreenHeader title={copy.header} onBack={() => router.replace('/')} backLabel="Back to sign in" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.iconCard}>
          <SymbolView name={{ ios: 'envelope', android: 'mail', web: 'mail' }} size={36} tintColor={colors.primary} />
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          {copy.title}
        </Text>
        <Text style={styles.description}>{copy.lead}</Text>
        <Text style={styles.email}>{maskEmail(email)}</Text>
        <Text style={styles.hint}>{copy.hint}</Text>
        <Text style={styles.hint}>If nothing arrives within a few minutes, check your spam folder.</Text>

        {status ? <Banner tone={status.tone} message={status.text} /> : null}

        <Button label="Back to Sign In" onPress={() => router.replace('/')} style={styles.button} />
        <Button
          accessibilityLabel={cooldown > 0 ? `Resend link, available in ${cooldown} seconds` : 'Resend link'}
          disabled={cooldown > 0}
          label={resendLabel}
          loading={isResending}
          onPress={() => void handleResend()}
          style={styles.button}
          variant="secondary"
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: {
    flexGrow: 1,
    alignItems: 'stretch',
    padding: layout.screenPadding,
    paddingTop: spacing.xxxl,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  iconCard: {
    width: 84,
    height: 84,
    borderRadius: radius.xl,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    marginBottom: spacing.xl,
  },
  title: { ...typography.screenTitle, textAlign: 'center', marginBottom: spacing.sm },
  description: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  email: { ...typography.bodyStrong, textAlign: 'center', marginTop: spacing.xs, marginBottom: spacing.md },
  hint: { ...typography.secondary, textAlign: 'center', marginBottom: spacing.md },
  button: { marginTop: spacing.sm },
});
