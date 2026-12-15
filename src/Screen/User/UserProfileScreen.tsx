import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';

import { ApiError } from '../../services/api';
import NotificationPreference from '../../components/NotificationPreference';
import AttendeeTabBar from '../../components/AttendeeTabBar';
import Avatar from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { colors, elevation, layout, radius, spacing, touchTarget, typography } from '../../theme/tokens';
import { confirmAction, notify } from '../../utils/dialogs';
import { linkedInUrl, openExternalUrl } from '../../utils/links';

function InfoRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowDivider]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text selectable style={styles.rowValue}>
        {value}
      </Text>
    </View>
  );
}

function NavRow({ label, onPress, destructive, last }: { label: string; onPress: () => void; destructive?: boolean; last?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.navRow, !last && styles.rowDivider, pressed && styles.pressed]}
    >
      <Text style={[styles.navLabel, destructive && styles.destructive]}>{label}</Text>
      <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={16} tintColor={colors.textMuted} />
    </Pressable>
  );
}

export default function UserProfileScreen() {
  const router = useRouter();
  const { user, logout, refreshUser, removePhoto, removingPhoto } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const signingOutRef = useRef(false);

  // Pick up changes made elsewhere (for example approval details) without blocking the screen.
  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshUser();
    setRefreshing(false);
  };

  const signOut = async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    setSigningOut(true);
    // Clearing the session unmounts every signed-in screen; the router returns to sign-in by itself.
    await logout();
  };

  const confirmRemoval = () => {
    const token = user?.token;
    if (!token || !user.photo_url || removingPhoto) return;
    confirmAction({
      title: 'Remove profile photo?',
      message: 'Your initials will replace your photo on your profile and in the attendee directory.',
      confirmLabel: 'Remove Photo',
      destructive: true,
      onConfirm: () => {
        void removePhoto(token).catch((error) => {
          if (error instanceof ApiError && error.status === 503) {
            notify('Photo removal temporarily unavailable', 'Please try again later.');
            return;
          }
          notify('Photo removal could not be confirmed', 'Refresh your profile and try again when connected.');
        });
      },
    });
  };

  const linkedIn = linkedInUrl(user?.linkedin_url);
  const version = Constants.expoConfig?.version;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.flex}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.headerTitle}>
            Profile
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
            disabled={removingPhoto}
            onPress={() => router.push('/profile-edit')}
            style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}
          >
            <SymbolView name={{ ios: 'square.and.pencil', android: 'edit', web: 'edit' }} size={16} tintColor={colors.primary} />
            <Text style={styles.editText}>Edit</Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl colors={[colors.primary]} onRefresh={() => void onRefresh()} refreshing={refreshing} tintColor={colors.primary} />}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.profileCard}>
            <Avatar name={user?.name} photoUrl={user?.photo_url} size={72} version={user?.photoVersion} />
            <View style={styles.profileCopy}>
              <Text style={styles.name}>{user?.name || 'Attendee'}</Text>
              {user?.designation ? <Text style={styles.subline}>{user.designation}</Text> : null}
              {user?.company_name ? <Text style={styles.subline}>{user.company_name}</Text> : null}
            </View>
          </View>

          {user?.token && user.photo_url ? (
            <Button
              label="Remove Photo"
              accessibilityHint="Asks for confirmation before removing your profile photo"
              variant="text"
              loading={removingPhoto}
              onPress={confirmRemoval}
            />
          ) : null}

          <Text accessibilityRole="header" style={styles.section}>
            Registration
          </Text>
          <View style={styles.card}>
            <InfoRow label="Conference" value={user?.conference_title || '—'} />
            <InfoRow label="Ticket Reference" value={user?.ticket_reference || '—'} />
            <InfoRow label="Email Address" value={user?.email || '—'} last />
          </View>
          <Text style={styles.note}>These details are set at registration and cannot be changed in the app.</Text>

          <Text accessibilityRole="header" style={styles.section}>
            Personal Details
          </Text>
          <View style={styles.card}>
            <InfoRow label="Phone" value={user?.phone || '—'} />
            <InfoRow label="City" value={[user?.city, user?.state].filter(Boolean).join(', ') || '—'} />
            <InfoRow label="Area of Interest" value={user?.area_of_interest || '—'} last={!user?.linkedin_url} />
            {user?.linkedin_url ? (
              <View style={styles.row}>
                <Text style={styles.rowLabel}>LinkedIn</Text>
                {linkedIn ? (
                  <Pressable accessibilityRole="link" accessibilityLabel="Open my LinkedIn profile" onPress={() => void openExternalUrl(linkedIn)}>
                    <Text style={[styles.rowValue, styles.link]}>{user.linkedin_url}</Text>
                  </Pressable>
                ) : (
                  <Text style={styles.rowValue}>{user.linkedin_url}</Text>
                )}
              </View>
            ) : null}
          </View>

          <Text accessibilityRole="header" style={styles.section}>
            Account
          </Text>
          <View style={styles.card}>
            {user?.token ? <NotificationPreference key={user.id} token={user.token} /> : null}
            <NavRow label="Change Password" onPress={() => router.push('/change-password')} />
            <NavRow destructive label="Delete Account" last onPress={() => router.push('/delete-account')} />
          </View>

          <Button
            label="Sign Out"
            loading={signingOut}
            onPress={() =>
              confirmAction({ title: 'Sign out?', message: 'You will need to sign in again to use the app.', confirmLabel: 'Sign Out', onConfirm: () => void signOut() })
            }
            style={styles.signOut}
            variant="secondary"
          />
          <Text style={styles.version}>Cloud Adoption Solutions{version ? ` · v${version}` : ''}</Text>
        </ScrollView>
        <AttendeeTabBar />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  headerTitle: { ...typography.screenTitle },
  editButton: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  editText: { ...typography.bodyStrong, color: colors.primaryText },
  pressed: { opacity: 0.75 },
  content: { padding: layout.screenPadding, paddingBottom: spacing.xxxl, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...elevation.card,
  },
  profileCopy: { flex: 1 },
  name: { ...typography.sectionTitle },
  subline: { ...typography.secondary, marginTop: 2 },
  section: { ...typography.label, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: spacing.xl, marginBottom: spacing.sm },
  card: { borderRadius: radius.lg, backgroundColor: colors.surface, paddingHorizontal: spacing.lg, ...elevation.card },
  row: { paddingVertical: spacing.md },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  rowLabel: { ...typography.caption, marginBottom: 2 },
  rowValue: { ...typography.body },
  link: { color: colors.primaryText },
  note: { ...typography.caption, marginTop: spacing.sm },
  navRow: { minHeight: touchTarget + 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navLabel: { ...typography.bodyStrong },
  destructive: { color: colors.danger },
  signOut: { marginTop: spacing.xl },
  version: { ...typography.caption, textAlign: 'center', marginTop: spacing.lg },
});
