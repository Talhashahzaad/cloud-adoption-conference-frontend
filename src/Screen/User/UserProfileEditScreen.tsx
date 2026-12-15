import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActionSheetIOS, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Avatar from '../../components/ui/Avatar';
import Banner from '../../components/ui/Banner';
import Button from '../../components/ui/Button';
import ScreenHeader from '../../components/ui/ScreenHeader';
import TextField from '../../components/ui/TextField';
import { useAuth, type User } from '../../context/AuthContext';
import { isPrivatePhotoUrl } from '../../config/env';
import { api, ApiError, errorMessage, type ProfilePayload } from '../../services/api';
import { discardPreparedPhoto, openAppSettings, pickProfilePhoto, type PickSource } from '../../services/photoPicker';
import { colors, elevation, layout, radius, spacing, typography } from '../../theme/tokens';
import { confirmAction, notify } from '../../utils/dialogs';
import { PhotoPreparationError, type PreparedPhoto } from '../../utils/profileImage';
import { mergeServerErrors, validateProfile, type Errors, type ProfileForm } from '../../utils/validation';

const FIELDS = ['name', 'phone', 'company_name', 'designation', 'city', 'state', 'area_of_interest', 'linkedin_url', 'remarks'] as const;

type FormErrors = Errors<keyof ProfileForm | 'photo'>;

function toForm(user: User | null): ProfileForm {
  return {
    name: user?.name ?? '',
    phone: user?.phone ?? '',
    company_name: user?.company_name ?? '',
    designation: user?.designation ?? '',
    city: user?.city ?? '',
    state: user?.state ?? '',
    area_of_interest: user?.area_of_interest ?? '',
    linkedin_url: user?.linkedin_url ?? '',
    remarks: user?.remarks ?? '',
  };
}

/** PUT /profile (UAT TC-29). Email, conference and ticket are not editable and are never sent. */
export default function UserProfileEditScreen() {
  const router = useRouter();
  const { user, applyServerUser, refreshUser } = useAuth();

  const [form, setForm] = useState<ProfileForm>(() => toForm(user));
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState('');
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);
  const photoRef = useRef<PreparedPhoto | null>(null);

  // Load the latest stored values once. `remarks` is not cached on the device, so it only arrives here.
  // The refreshed values replace the form only while the user has not started typing.
  const dirtyRef = useRef(false);
  useEffect(() => {
    let active = true;
    void refreshUser().then((fresh) => {
      if (active && fresh && !dirtyRef.current) setForm(toForm(fresh));
    });
    return () => {
      active = false;
    };
  }, [refreshUser]);

  // Remove the temporary JPEG if the screen closes without it being uploaded.
  useEffect(() => () => discardPreparedPhoto(photoRef.current?.file.uri), []);

  const update = (key: keyof ProfileForm) => (value: string) => {
    dirtyRef.current = true;
    setDirty(true);
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const choosePhoto = async (source: PickSource) => {
    if (isPicking) return;
    setIsPicking(true);
    setErrors((current) => ({ ...current, photo: undefined }));
    try {
      const outcome = await pickProfilePhoto(source);
      if (outcome.status === 'cancelled') return;
      if (outcome.status === 'denied') {
        const message = 'Allow camera access in Settings or choose a photo from your library.';
        if (outcome.canAskAgain) notify('Camera access is off', message, undefined, 'warning');
        else confirmAction({ title: 'Camera access is off', message, confirmLabel: 'Open Settings', onConfirm: openAppSettings });
        return;
      }
      discardPreparedPhoto(photoRef.current?.file.uri);
      photoRef.current = outcome.photo;
      setPhoto(outcome.photo);
      dirtyRef.current = true;
      setDirty(true);
    } catch (error) {
      const message =
        error instanceof PhotoPreparationError ? error.message : 'That photo could not be used. Please try a different one.';
      setErrors((current) => ({ ...current, photo: message }));
    } finally {
      setIsPicking(false);
    }
  };

  const openPhotoMenu = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { title: 'Profile Photo', options: ['Take Photo', 'Choose from Library', 'Cancel'], cancelButtonIndex: 2 },
        (index) => {
          if (index === 0) void choosePhoto('camera');
          if (index === 1) void choosePhoto('library');
        },
      );
      return;
    }
    confirmAction({
      title: 'Profile Photo', message: 'Choose a photo source.', confirmLabel: 'Take Photo',
      onConfirm: () => void choosePhoto('camera'),
      alternative: { label: 'Choose from Library', run: () => void choosePhoto('library') },
    });
  };

  const save = async () => {
    const token = user?.token;
    if (savingRef.current || isPicking || !token) return;

    const clientErrors = validateProfile(form);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) {
      setFormError('Please correct the highlighted fields.');
      return;
    }

    // Optional fields: the form shows the stored value, so an emptied field is an explicit clear (null).
    const optional = (value: string) => (value.trim() ? value.trim() : null);
    const payload: ProfilePayload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      company_name: form.company_name.trim(),
      designation: form.designation.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      area_of_interest: optional(form.area_of_interest),
      linkedin_url: optional(form.linkedin_url),
      remarks: optional(form.remarks),
    };

    savingRef.current = true;
    setFormError('');
    setIsSaving(true);
    try {
      const response = photo
        ? await api.updateProfileWithPhoto(token, payload, photo.file)
        : await api.updateProfile(token, payload);
      // The shared profile (and the photo shown around the app) changes only after the server confirms.
      if (!response.success || !response.data || (photo && (!response.data.photo_url || !isPrivatePhotoUrl(response.data.photo_url)))) {
        setFormError('Could not confirm your changes. Refresh your profile before retrying.');
        return;
      }
      await applyServerUser(token, response.data, { photoChanged: photo !== null });
      discardPreparedPhoto(photo?.file.uri);
      photoRef.current = null;
      dirtyRef.current = false;
      router.back();
    } catch (error) {
      if (photo && error instanceof ApiError && error.status === 503) {
        discardPreparedPhoto(photo.file.uri);
        photoRef.current = null;
        setPhoto(null);
        setFormError('Photo upload temporarily unavailable. Changes were not saved. Tap Save Changes to save your text without the selected photo.');
        return;
      }
      if (error instanceof ApiError) {
        const serverErrors: FormErrors = mergeServerErrors(error.fieldErrors, FIELDS);
        const photoMessage = error.fieldError('photo');
        if (photoMessage) serverErrors.photo = photoMessage;
        if (error.kind === 'too_large') serverErrors.photo = 'The server rejected this photo as too large. Please choose a different one.';
        setErrors(serverErrors);
      }
      setFormError(errorMessage(error, 'Unable to update your profile. Please try again.'));
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  const leave = () => {
    if (!dirty || isSaving) {
      if (!isSaving) router.back();
      return;
    }
    confirmAction({
      title: 'Discard changes?',
      message: 'Your unsaved profile changes will be lost.',
      confirmLabel: 'Discard',
      destructive: true,
      onConfirm: () => router.back(),
    });
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.flex}>
        <ScreenHeader title="Edit Profile" onBack={leave} backLabel="Back to profile" />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
          <ScrollView
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={styles.content}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.photoCard}>
              <Avatar
                localUri={photo?.file.uri}
                name={form.name || user?.name}
                photoUrl={user?.photo_url}
                size={84}
                version={user?.photoVersion}
              />
              <View style={styles.photoCopy}>
                <Text style={styles.photoTitle}>Profile Photo</Text>
                <Text style={styles.photoHint}>
                  {photo ? 'New photo selected. It is uploaded when you save.' : 'Shown to other attendees of your conference.'}
                </Text>
                {Platform.OS === 'web' ? null : (
                  <Button
                    label={photo || user?.photo_url ? 'Change Photo' : 'Add Photo'}
                    disabled={isSaving} loading={isPicking}
                    onPress={openPhotoMenu}
                    style={styles.photoButton}
                    variant="secondary"
                  />
                )}
              </View>
            </View>
            {errors.photo ? <Banner tone="error" message={errors.photo} /> : null}

            {formError ? <Banner tone="error" message={formError} /> : null}

            <View style={styles.card}>
              <TextField autoCapitalize="words" error={errors.name} label="Name" onChangeText={update('name')} required value={form.name} />
              <TextField
                error={errors.phone}
                keyboardType="phone-pad"
                label="Phone"
                maxLength={20}
                onChangeText={update('phone')}
                required
                value={form.phone}
              />
              <TextField
                autoCapitalize="words"
                error={errors.company_name}
                label="Company"
                onChangeText={update('company_name')}
                required
                value={form.company_name}
              />
              <TextField
                autoCapitalize="words"
                error={errors.designation}
                label="Designation"
                onChangeText={update('designation')}
                required
                value={form.designation}
              />
              <TextField autoCapitalize="words" error={errors.city} label="City" onChangeText={update('city')} required value={form.city} />
              <TextField autoCapitalize="words" error={errors.state} label="State" onChangeText={update('state')} required value={form.state} />
            </View>

            <View style={styles.card}>
              <TextField
                error={errors.area_of_interest}
                label="Area of Interest"
                onChangeText={update('area_of_interest')}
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
              <TextField error={errors.remarks} label="Remarks" multiline onChangeText={update('remarks')} value={form.remarks} />
            </View>

            {isSaving && photo ? <Text accessibilityLiveRegion="polite" style={styles.photoStatus}>Uploading photo and saving your profile…</Text> : null}
            <Button label={isSaving && photo ? "Uploading photo…" : "Save Changes"} disabled={isPicking} loading={isSaving} onPress={() => void save()} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  photoStatus: { textAlign: 'center', marginVertical: 8 },
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: layout.screenPadding, paddingBottom: spacing.xxxl, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  photoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    marginBottom: spacing.lg,
    ...elevation.card,
  },
  photoCopy: { flex: 1 },
  photoTitle: { ...typography.bodyStrong },
  photoHint: { ...typography.secondary, marginTop: 2 },
  photoButton: { marginTop: spacing.sm, alignSelf: 'flex-start', minHeight: 44 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    marginBottom: spacing.lg,
    ...elevation.card,
  },
});
