import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AttendeeDetailSheet, { type AttendeeDetail } from '../../components/AttendeeDetailSheet';
import ScreenHeader from '../../components/ui/ScreenHeader';
import StateView from '../../components/ui/StateView';
import { useAuth } from '../../context/AuthContext';
import { useApiData } from '../../hooks/useApiData';
import { adminApi, fetchAllPages, type ConferenceInfo } from '../../services/api';
import { colors, layout, radius, spacing, touchTarget, typography } from '../../theme/tokens';
import PeopleDirectory, { type Person } from '../Common/PeopleDirectory';
import AdminBottomNav from './AdminBottomNav';

/**
 * Approved attendees of a conference, for staff.
 * This screen used to render hard-coded sample people; it now reads the admin attendee endpoint.
 */
export default function AdminAllPeopleScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const token = user?.token;
  const [chosenConferenceId, setConferenceId] = useState<number | null>(null);
  const [selected, setSelected] = useState<{ person: Person; index: number } | null>(null);

  const conferences = useApiData<ConferenceInfo[]>(
    token ? async () => (await fetchAllPages((page) => adminApi.conferences(token, page))).items : null,
    [token],
  );

  // Until the user picks one, show the first active conference.
  const defaultConference = conferences.data?.find((conference) => conference.status === 'active') ?? conferences.data?.[0];
  const conferenceId = chosenConferenceId ?? defaultConference?.id ?? null;

  const attendees = useApiData<Person[]>(
    token && conferenceId !== null
      ? async () =>
          (await fetchAllPages((page) => adminApi.conferenceAttendees(token, conferenceId, page))).items.map((item) => ({
            id: item.registration_id,
            name: item.user?.name || 'Attendee',
            role: item.user?.designation || '',
            company: item.user?.company_name || '',
            email: item.user?.email,
            phone: item.user?.phone,
            city: item.user?.city,
            state: item.user?.state,
            linkedin: item.user?.linkedin_url,
            photoUrl: item.user?.photo_url,
          }))
      : null,
    [token, conferenceId],
  );

  const detail: AttendeeDetail | null = selected
    ? {
        registrationId: selected.person.id,
        name: selected.person.name,
        designation: selected.person.role,
        company: selected.person.company,
        email: selected.person.email,
        phone: selected.person.phone,
        city: selected.person.city,
        state: selected.person.state,
        linkedin: selected.person.linkedin,
        photoUrl: selected.person.photoUrl,
        colorSeed: selected.index,
      }
    : null;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.flex}>
        <ScreenHeader title="Attendee Directory" onBack={() => router.back()} />
        <View style={styles.content}>
          {conferences.loading && !conferences.data ? (
            <StateView kind="loading" message="Loading conferences…" />
          ) : conferences.error && !conferences.data ? (
            <StateView kind="error" message={conferences.error} onRetry={() => void conferences.reload()} />
          ) : !conferences.data?.length ? (
            <StateView kind="empty" title="No conferences yet" message="Create a conference to see its attendees." />
          ) : (
            <>
              <View>
                <ScrollView contentContainerStyle={styles.chips} horizontal showsHorizontalScrollIndicator={false}>
                  {conferences.data.map((conference) => {
                    const active = conference.id === conferenceId;
                    return (
                      <Pressable
                        key={conference.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => setConferenceId(conference.id)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text numberOfLines={1} style={[styles.chipText, active && styles.chipTextActive]}>
                          {conference.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
              <PeopleDirectory
                data={attendees.data ?? []}
                error={attendees.error}
                loading={attendees.loading}
                onRefresh={() => void attendees.refresh()}
                onRetry={() => void attendees.reload()}
                onSelect={(person, index) => setSelected({ person, index })}
                refreshing={attendees.refreshing}
                title="Approved Attendees"
              />
            </>
          )}
        </View>
        <AdminBottomNav active="people" />
        <AttendeeDetailSheet attendee={detail} onClose={() => setSelected(null)} />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { flex: 1, padding: layout.screenPadding, paddingBottom: 0 },
  chips: { gap: spacing.sm, paddingBottom: spacing.md },
  chip: {
    minHeight: touchTarget,
    maxWidth: 240,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.bodyStrong, color: colors.textSecondary },
  chipTextActive: { color: colors.onPrimary },
});
