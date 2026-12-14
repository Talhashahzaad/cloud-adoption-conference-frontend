import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Banner from '../../components/ui/Banner';
import Button from '../../components/ui/Button';
import TextField from '../../components/ui/TextField';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';
import { describeLoginFailure } from '../../utils/loginErrors';
import { roleKey } from '../../utils/people';
import { isEmail } from '../../utils/validation';

export default function AdminLoginScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [notice, setNotice] = useState<{ tone: 'error' | 'info' | 'warning'; text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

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

      const role = roleKey(apiUser.role);
      if (role !== 'admin' && role !== 'super admin') {
        // The login already issued a token; revoke it instead of leaving it active on the server.
        void api.logout(token).catch(() => undefined);
        setNotice({ tone: 'error', text: 'This account does not have admin access. Use the attendee sign-in instead.' });
        return;
      }
      await signIn(token, apiUser);
    } catch (error) {
      const failure = describeLoginFailure(error);
      if (failure.kind === 'verify_email') {
        setNotice({ tone: 'warning', text: 'This account has not verified its email address yet.' });
      } else {
        setNotice({ tone: failure.tone, text: failure.text });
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
                <Text accessibilityRole="header" style={styles.title}>
                  Admin Console
                </Text>
                <Text style={styles.subtitle}>Cloud Adoption Solutions</Text>
                <View style={styles.restrictedPill}>
                  <Text style={styles.restrictedText}>Restricted • Authorised Staff Only</Text>
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>Sign in to Admin</Text>
                {notice ? <Banner tone={notice.tone} message={notice.text} /> : null}

                <TextField
                  autoCapitalize="none"
                  autoComplete="email"
                  autoCorrect={false}
                  error={errors.email}
                  keyboardType="email-address"
                  label="Administrator Email"
                  onChangeText={setEmail}
                  placeholder="name@company.com"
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
                  placeholder="Admin password"
                  returnKeyType="go"
                  textContentType="password"
                  value={password}
                />

                <Button label="Sign In" loading={isSubmitting} onPress={() => void handleSignIn()} style={styles.submit} />

                <Pressable accessibilityRole="link" onPress={() => router.replace('/')} style={styles.link}>
                  <Text style={styles.linkText}>Sign in as User</Text>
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
  screen: { flex: 1, backgroundColor: colors.adminBar },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  shell: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  hero: { minHeight: 240, alignItems: 'center', justifyContent: 'center', paddingTop: spacing.xl, paddingBottom: 52, paddingHorizontal: spacing.xl },
  logo: { width: 56, height: 56 },
  title: { marginTop: spacing.lg, color: colors.onPrimary, fontSize: 22, lineHeight: 28, fontWeight: '800' },
  subtitle: { marginTop: spacing.xs, color: '#B4BDD0', fontSize: 14, lineHeight: 20 },
  restrictedPill: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: '#3E2A14',
    borderWidth: 1,
    borderColor: '#77400D',
  },
  restrictedText: { color: '#F8B84E', fontSize: 12, lineHeight: 16, fontWeight: '700' },
  card: {
    flex: 1,
    marginTop: -24,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxxl,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  cardTitle: { ...typography.sectionTitle, marginBottom: spacing.lg },
  submit: { backgroundColor: colors.adminBar },
  link: { minHeight: touchTarget, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  linkText: { ...typography.bodyStrong, color: colors.info, fontWeight: '700' },
});
