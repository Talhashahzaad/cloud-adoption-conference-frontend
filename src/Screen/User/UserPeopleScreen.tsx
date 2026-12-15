import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AttendeeDetailSheet, { type AttendeeDetail } from '../../components/AttendeeDetailSheet';
import AttendeeTabBar from '../../components/AttendeeTabBar';
import { useAuth } from '../../context/AuthContext';
import { useApiData } from '../../hooks/useApiData';
import { useBookmarkToggle } from '../../hooks/useBookmarkToggle';
import { ApiError } from '../../services/http';
import { conferenceData, savedData } from '../../services/conferenceAccess';
import Banner from '../../components/ui/Banner';
import { api, fetchAllPages } from '../../services/api';
import { colors, layout } from '../../theme/tokens';
import PeopleDirectory, { type Person } from '../Common/PeopleDirectory';

export default function UserPeopleScreen() {
  const { user } = useAuth();
  const token = user?.token;
  const ownId = user?.id;
  const [selected, setSelected] = useState<{ person: Person; index: number } | null>(null);

  const { data, loading, refreshing, error, reload, refresh, setData } = useApiData<Person[]>(
    token
      ? () => conferenceData(token, user?.conference_id, async () => {
          const [attendees, bookmarks] = await Promise.all([
            fetchAllPages((page) => api.myAttendees(token, page)),
            savedData(token).catch(error => {
              if (error instanceof ApiError && [401, 403, 404].includes(error.status)) throw error;
              return null;
            }),
          ]);
          const savedIds = new Set(bookmarks?.map((bookmark) => bookmark.attendee.id));
          return attendees.items
            .filter((item) => item.user?.id !== ownId)
            .map((item) => ({
              id: item.registration_id,
              name: item.user?.name || 'Attendee',
              role: item.user?.designation || '',
              company: item.user?.company_name || '',
              email: item.user?.email,
              phone: item.user?.phone,
              city: item.user?.city,
              state: item.user?.state,
              // LinkedIn comes from the attendee record itself, independent of bookmark state.
              linkedin: item.user?.linkedin_url,
              photoUrl: item.user?.photo_url,
              saved: bookmarks ? savedIds.has(item.registration_id) : undefined,
            }));
        })
      : null,
    [token, user?.conference_id, ownId, user?.photoVersion],
  );

  const people = data ?? [];
  const savesUnavailable = people.some(person => person.saved === undefined);

  const onSettled = useCallback(
    (registrationId: number, saved: boolean) => {
      setData((current) => (current ? current.map((person) => (person.id === registrationId ? { ...person, saved } : person)) : current));
    },
    [setData],
  );
  const { toggle, savingIds } = useBookmarkToggle(token, onSettled);

  const selectedPerson = selected ? people.find((person) => person.id === selected.person.id) ?? null : null;
  const detail: AttendeeDetail | null = selectedPerson
    ? {
        registrationId: selectedPerson.id,
        name: selectedPerson.name,
        designation: selectedPerson.role,
        company: selectedPerson.company,
        email: selectedPerson.email,
        phone: selectedPerson.phone,
        city: selectedPerson.city,
        state: selectedPerson.state,
        linkedin: selectedPerson.linkedin,
        photoUrl: selectedPerson.photoUrl,
        colorSeed: selected?.index,
      }
    : null;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.flex}>
        <View style={styles.content}>
          {savesUnavailable ? <Banner tone="warning" message="Bookmarks could not be loaded. Pull down to retry." /> : null}
          <PeopleDirectory
            data={people}
            emptyMessage="Other approved attendees of your conference will appear here."
            emptyTitle="No other attendees yet"
            error={error}
            loading={loading}
            onRefresh={() => void refresh()}
            onRetry={() => void reload()}
            onSelect={(person, index) => setSelected({ person, index })}
            onToggleSave={savesUnavailable ? undefined : (person) => void toggle(person.id, !!person.saved)}
            refreshing={refreshing}
            savingIds={savingIds}
          />
        </View>
        <AttendeeTabBar />
        <AttendeeDetailSheet
          attendee={detail}
          onClose={() => setSelected(null)}
          onToggleSave={!savesUnavailable && selectedPerson ? () => void toggle(selectedPerson.id, !!selectedPerson.saved) : undefined}
          saved={!!selectedPerson?.saved}
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { flex: 1, padding: layout.screenPadding, paddingBottom: 0, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
});
