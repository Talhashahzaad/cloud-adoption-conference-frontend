import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Banner from '../../components/ui/Banner';
import Button from '../../components/ui/Button';
import TextField from '../../components/ui/TextField';
import { useAuth, type SessionEndReason } from '../../context/AuthContext';
import { api } from '../../services/api';
import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';
import { describeLoginFailure } from '../../utils/loginErrors';
import { isEmail } from '../../utils/validation';

type Notice = { tone: 'error' | 'info' | 'warning' | 'success'; text: string };

function noticeForSessionEnd(reason: SessionEndReason): Notice | null {
  if (reason === 'expired') return { tone: 'info', text: 'Your session has ended. Please sign in again.' };
  if (reason === 'deleted') return { tone: 'success', text: 'Your account has been deleted and you have been signed out.' };
  return null;
}

/** Attendee sign-in. Staff accounts signing in here are routed to their own home by the entry gate. */
export default function SignInScreen() {
  const router = useRouter();
  const { signIn, sessionEndReason, clearSessionEndReason } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  // Explain a sign-out the user did not ask for. This screen mounts fresh when a session ends,
  // so the reason is read once here and then cleared.
  const [notice, setNotice] = useState<Notice | null>(() => noticeForSessionEnd(sessionEndReason));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (sessionEndReason) clearSessionEndReason();
  }, [sessionEndReason, clearSessionEndReason]);

  const handleSignIn = async () => {
    if (submittingRef.current) return;
    const trimmedEmail = email.trim();

    const nextErrors: typeof errors = {};
    if (!trimmedEmail) nextErrors.email = 'Enter your email address.';
    else if (!isEmail(trimmedEmail)) nextErrors.email = 'Enter a valid email address.';
    if (!password) nextErrors.password = 'Enter your password.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    submittingRef.current = true;
    setNotice(null);
    setIsSubmitting(true);
    try {
      const response = await api.login(trimmedEmail, password);
      const token = response.data?.token;
      const apiUser = response.data?.user;
      if (!token || !apiUser) throw new Error('The server returned an incomplete sign-in response.');
      // Navigation happens in the entry gate once the session is set; nothing to push here.
      await signIn(token, apiUser);
    } catch (error) {
      const failure = describeLoginFailure(error);
      if (failure.kind === 'verify_email') {
        router.push({ pathname: '/verify-email', params: { email: trimmedEmail, mode: 'verify' } });
      } else {
        setNotice({ tone: failure.tone, text: failure.text });
        if (failure.fieldErrors) {
          setErrors({ email: failure.fieldErrors.email?.[0], password: failure.fieldErrors.password?.[0] });
        }
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <SafeAreaView edges={['top', 'left', 'right']} style={styles.flex}>
          <ScrollView
            bounces={false}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.shell}>
              <View style={styles.hero}>
                <Image
                  accessibilityLabel="Cloud Adoption Conference logo"
                  contentFit="contain"
                  source={require('../../../assets/images/Logo White.png')}
                  style={styles.logo}
                />
                <Text accessibilityRole="header" style={styles.heroTitle}>
                  Cloud Adoption Summit
                </Text>
              </View>

              <View style={styles.card}>
                {notice ? <Banner tone={notice.tone} message={notice.text} /> : null}

                <TextField
                  autoCapitalize="none"
                  autoComplete="email"
                  autoCorrect={false}
                  error={errors.email}
                  keyboardType="email-address"
                  label="Email Address"
                  onChangeText={setEmail}
                  placeholder="you@company.com"
                  returnKeyType="next"
                  textContentType="username"
                  value={email}
                />
                <TextField
                  autoCapitalize="none"
                  autoComplete="current-password"
                  autoCorrect={false}
                  error={errors.password}
                  label="Password"
                  onChangeText={setPassword}
                  onSubmitEditing={() => void handleSignIn()}
                  password
                  placeholder="Enter your password"
                  returnKeyType="go"
                  textContentType="password"
                  value={password}
                />

                <Button label="Sign In" loading={isSubmitting} onPress={() => void handleSignIn()} />

                <Pressable accessibilityRole="link" onPress={() => router.push('/forget-password')} style={styles.link}>
                  <Text style={styles.linkText}>Forgot Password?</Text>
                </Pressable>

                <Pressable accessibilityRole="link" onPress={() => router.push('/register')} style={styles.link}>
                  <Text style={styles.secondaryCopy}>
                    New attendee? <Text style={styles.linkText}>Register Now</Text>
                  </Text>
                </Pressable>

                <Pressable accessibilityRole="link" onPress={() => router.push('/admin-login')} style={styles.link}>
                  <Text style={styles.linkText}>Sign in as Admin</Text>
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
  screen: { flex: 1, backgroundColor: '#6738E8' },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  shell: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  hero: {
    minHeight: 220,
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xxxl,
    paddingBottom: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    backgroundColor: '#6738E8',
    experimental_backgroundImage: 'linear-gradient(135deg, #4D3DD7 0%, #8B38F0 100%)',
  },
  logo: { width: 80, height: 80 },
  heroTitle: { color: colors.onPrimary, fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.5, textAlign: 'center' },
  card: {
    flex: 1,
    marginTop: -28,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl + 8,
    borderTopRightRadius: radius.xl + 8,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxxl,
  },
  link: { minHeight: touchTarget, alignItems: 'center', justifyContent: 'center', marginTop: spacing.xs },
  linkText: { ...typography.bodyStrong, color: colors.primaryText, fontWeight: '700' },
  secondaryCopy: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
});
