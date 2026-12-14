import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Banner from '../../components/ui/Banner';
import Button from '../../components/ui/Button';
import ScreenHeader from '../../components/ui/ScreenHeader';
import TextField from '../../components/ui/TextField';
import { api, ApiError, errorMessage, type RegistrationPayload } from '../../services/api';
import { colors, elevation, layout, radius, spacing, typography } from '../../theme/tokens';
import { mergeServerErrors, validateRegistration, type Errors, type RegistrationForm } from '../../utils/validation';

const EMPTY_FORM: RegistrationForm = {
  ticket_reference: '',
  name: '',
  phone: '',
  email: '',
  password: '',
  password_confirmation: '',
  company_name: '',
  designation: '',
  city: '',
  state: '',
  area_of_interest: '',
  linkedin_url: '',
  remarks: '',
};

const FIELD_NAMES = Object.keys(EMPTY_FORM) as (keyof RegistrationForm)[];

/**
 * The registration endpoint reports ticket and conference problems as a plain message
 * (no field key). Attach the ones about the ticket or the email to the field the user must fix.
 */
function fieldForServerMessage(message: string): keyof RegistrationForm | null {
  const text = message.toLowerCase();
  if (text.includes('email does not match')) return 'email';
  if (text.includes('ticket')) return 'ticket_reference';
  return null;
}

/** Attendee self-registration (UAT TC-16 to TC-18). Open to anyone holding an imported ticket. */
export default function UserRegistrationScreen() {
  const router = useRouter();
  const [form, setForm] = useState<RegistrationForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Errors<keyof RegistrationForm>>({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const update = (key: keyof RegistrationForm) => (value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const handleSubmit = async () => {
    if (submittingRef.current) return;

    const clientErrors = validateRegistration(form);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) {
      setFormError('Please correct the highlighted fields.');
      return;
    }

    const email = form.email.trim();
    const payload: RegistrationPayload = {
      ticket_reference: form.ticket_reference.trim(),
      name: form.name.trim(),
      phone: form.phone.trim(),
      email,
      password: form.password,
      password_confirmation: form.password_confirmation,
      company_name: form.company_name.trim(),
      designation: form.designation.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
    };
    // Optional fields are sent only when filled in.
    if (form.area_of_interest.trim()) payload.area_of_interest = form.area_of_interest.trim();
    if (form.linkedin_url.trim()) payload.linkedin_url = form.linkedin_url.trim();
    if (form.remarks.trim()) payload.remarks = form.remarks.trim();

    submittingRef.current = true;
    setFormError('');
    setIsSubmitting(true);
    try {
      await api.register(payload);
      // The conference is decided by the ticket on the server and approval is an admin action;
      // the app only hands over to the verification step.
      router.replace({ pathname: '/verify-email', params: { email, mode: 'registered' } });
    } catch (error) {
      // Entered values are kept so a recoverable failure never costs the user their input.
      if (error instanceof ApiError) {
        const serverErrors = mergeServerErrors(error.fieldErrors, FIELD_NAMES);
        if (!Object.keys(serverErrors).length) {
          const field = fieldForServerMessage(error.message);
          if (field) serverErrors[field] = error.message;
        }
        setErrors(serverErrors);
      }
      setFormError(errorMessage(error, 'Registration failed. Please try again.'));
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.flex}>
        <ScreenHeader title="Create Account" onBack={() => router.back()} backLabel="Back to sign in" />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
          <ScrollView
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={styles.content}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.helper}>
              Fields marked <Text style={styles.required}>*</Text> are required. Use the ticket reference and email address from your
              conference ticket.
            </Text>

            <Text accessibilityRole="header" style={styles.sectionTitle}>
              Ticket & Account
            </Text>
            <View style={styles.card}>
              <TextField
                autoCapitalize="characters"
                autoCorrect={false}
                error={errors.ticket_reference}
                label="Ticket Reference"
                onChangeText={update('ticket_reference')}
                placeholder="As shown on your ticket"
                required
                value={form.ticket_reference}
              />
              <TextField
                autoCapitalize="words"
                autoComplete="name"
                error={errors.name}
                label="Full Name"
                onChangeText={update('name')}
                placeholder="First Last"
                required
                textContentType="name"
                value={form.name}
              />
              <TextField
                autoComplete="tel"
                error={errors.phone}
                helper="10 to 15 digits, numbers only."
                keyboardType="number-pad"
                label="Phone Number"
                maxLength={15}
                onChangeText={update('phone')}
                placeholder="15550001234"
                required
                value={form.phone}
              />
              <TextField
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                error={errors.email}
                helper="Must match the email on your ticket."
                keyboardType="email-address"
                label="Email"
                onChangeText={update('email')}
                placeholder="you@company.com"
                required
                textContentType="emailAddress"
                value={form.email}
              />
              <TextField
                autoCapitalize="none"
                autoComplete="new-password"
                autoCorrect={false}
                error={errors.password}
                helper="At least 8 characters with upper and lower case letters, a number and a symbol."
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

            <Text accessibilityRole="header" style={styles.sectionTitle}>
              Professional Details
            </Text>
            <View style={styles.card}>
              <TextField
                autoCapitalize="words"
                error={errors.company_name}
                label="Company"
                onChangeText={update('company_name')}
                placeholder="Your organisation"
                required
                value={form.company_name}
              />
              <TextField
                autoCapitalize="words"
                error={errors.designation}
                label="Designation"
                onChangeText={update('designation')}
                placeholder="Your job title"
                required
                value={form.designation}
              />
              <TextField
                autoCapitalize="words"
                error={errors.city}
                label="City"
                onChangeText={update('city')}
                required
                value={form.city}
              />
              <TextField
                autoCapitalize="words"
                error={errors.state}
                label="State"
                onChangeText={update('state')}
                required
                value={form.state}
              />
            </View>

            <Text accessibilityRole="header" style={styles.sectionTitle}>
              Optional
            </Text>
            <View style={styles.card}>
              <TextField
                error={errors.area_of_interest}
                label="Area of Interest"
                onChangeText={update('area_of_interest')}
                placeholder="e.g. Cloud Computing, AI, DevOps"
                value={form.area_of_interest}
              />
              <TextField
                autoCapitalize="none"
                autoCorrect={false}
                error={errors.linkedin_url}
                keyboardType="url"
                label="LinkedIn URL"
                onChangeText={update('linkedin_url')}
                placeholder="https://www.linkedin.com/in/your-name"
                value={form.linkedin_url}
              />
              <TextField
                error={errors.remarks}
                label="Remarks"
                multiline
                onChangeText={update('remarks')}
                placeholder="Anything you'd like us to know"
                value={form.remarks}
              />
            </View>

            {formError ? <Banner tone="error" message={formError} /> : null}
            <Button label="Submit Registration" loading={isSubmitting} onPress={() => void handleSubmit()} />
            <Text style={styles.terms}>By registering you agree to the Conference Code of Conduct.</Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: layout.screenPadding, paddingBottom: spacing.xxxl + spacing.lg, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  helper: { ...typography.secondary, marginBottom: spacing.lg },
  required: { color: colors.danger, fontWeight: '700' },
  sectionTitle: { ...typography.sectionTitle, marginBottom: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    marginBottom: spacing.xl,
    ...elevation.card,
  },
  terms: { ...typography.caption, textAlign: 'center', marginTop: spacing.md },
});
