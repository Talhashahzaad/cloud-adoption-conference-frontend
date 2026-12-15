import { SymbolView } from 'expo-symbols';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import AttendeeDetailSheet, { type AttendeeDetail } from '../../components/AttendeeDetailSheet';
import AttendeeTabBar from '../../components/AttendeeTabBar';
import Avatar from '../../components/ui/Avatar';
import LinkedInButton from '../../components/ui/LinkedInButton';
import StateView from '../../components/ui/StateView';
import { useAuth } from '../../context/AuthContext';
import { useApiData } from '../../hooks/useApiData';
import { useBookmarkToggle } from '../../hooks/useBookmarkToggle';
import { conferenceData, savedData } from '../../services/conferenceAccess';
import { type BookmarkItem } from '../../services/api';
import { colors, layout, radius, spacing, touchTarget, typography } from '../../theme/tokens';

export default function UserSavedScreen() {
  const { user } = useAuth();
  const token = user?.token;
  const [selected, setSelected] = useState<{ item: BookmarkItem; index: number } | null>(null);

  const { data, loading, refreshing, error, reload, refresh, setData } = useApiData<BookmarkItem[]>(
    token ? () => conferenceData(token, user?.conference_id, () => savedData(token)) : null,
    [token, user?.conference_id, user?.photoVersion],
  );
  const bookmarks = data ?? [];

  // Bookmarks change on the People tab; re-read whenever this tab is shown again.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false; // the initial load already ran
        return;
      }
      void refresh();
    }, [refresh]),
  );

  const onSettled = useCallback(
    (registrationId: number, saved: boolean) => {
      if (saved) return;
      setData((current) => (current ? current.filter((bookmark) => bookmark.attendee.id !== registrationId) : current));
      setSelected((current) => (current?.item.attendee.id === registrationId ? null : current));
    },
    [setData],
  );
  const { toggle, savingIds } = useBookmarkToggle(token, onSettled);

  const detail: AttendeeDetail | null = selected && bookmarks.some(item => item.attendee.id === selected.item.attendee.id)
    ? {
        registrationId: selected.item.attendee.id,
        name: selected.item.attendee.name || 'Attendee',
        designation: selected.item.attendee.designation,
        company: selected.item.attendee.company_name,
        email: selected.item.attendee.email,
        phone: selected.item.attendee.phone,
        city: selected.item.attendee.city,
        state: selected.item.attendee.state,
        linkedin: selected.item.attendee.linkedin_url,
        photoUrl: selected.item.attendee.photo_url,
        colorSeed: selected.index,
      }
    : null;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.flex}>
        <View style={styles.content}>
          <Text accessibilityRole="header" style={styles.title}>
            Bookmarks
          </Text>
          {data && (!error || bookmarks.length > 0) ? <Text style={styles.count}>
            {bookmarks.length} saved attendee{bookmarks.length === 1 ? '' : 's'}
          </Text> : null}

          {error && bookmarks.length ? <StateView kind="error" message={error} onRetry={() => void reload()} /> : null}
          {loading && !bookmarks.length ? (
            <StateView kind="loading" message="Loading bookmarks…" />
          ) : error && !bookmarks.length ? (
            <StateView kind="error" message={error} onRetry={() => void reload()} />
          ) : (
            <FlatList
              contentContainerStyle={styles.list}
              data={bookmarks}
              ItemSeparatorComponent={Separator}
              keyExtractor={(bookmark) => String(bookmark.id)}
              ListEmptyComponent={
                <StateView kind="empty" title="No bookmarks yet" message="Bookmark attendees from the People tab to find them here." />
              }
              refreshControl={
                <RefreshControl colors={[colors.primary]} onRefresh={() => void refresh()} refreshing={refreshing} tintColor={colors.primary} />
              }
              renderItem={({ item, index }) => {
                const name = item.attendee.name || 'Attendee';
                const busy = savingIds.has(item.attendee.id);
                return (
                  <View style={styles.row}>
                    <Pressable
                      accessibilityHint="Shows attendee details"
                      accessibilityLabel={[name, item.attendee.designation, item.attendee.company_name].filter(Boolean).join(', ')}
                      accessibilityRole="button"
                      onPress={() => setSelected({ item, index })}
                      style={styles.identity}
                    >
                      <Avatar colorSeed={index} name={name} photoUrl={item.attendee.photo_url} size={44} />
                      <View style={styles.info}>
                        <Text numberOfLines={2} style={styles.name}>
                          {name}
                        </Text>
                        {item.attendee.designation ? (
                          <Text numberOfLines={1} style={styles.role}>
                            {item.attendee.designation}
                          </Text>
                        ) : null}
                        {item.attendee.company_name ? (
                          <Text numberOfLines={1} style={styles.role}>
                            {item.attendee.company_name}
                          </Text>
                        ) : null}
                      </View>
                    </Pressable>
                    <LinkedInButton name={name} url={item.attendee.linkedin_url} />
                    <Pressable
                      accessibilityLabel={`Remove bookmark for ${name}`}
                      accessibilityRole="button"
                      accessibilityState={{ busy }}
                      disabled={busy}
                      hitSlop={6}
                      onPress={() => void toggle(item.attendee.id, true)}
                      style={[styles.iconButton, busy && styles.busy]}
                    >
                      <SymbolView name={{ ios: 'bookmark.fill', android: 'bookmark', web: 'bookmark' }} size={22} tintColor={colors.primary} />
                    </Pressable>
                  </View>
                );
              }}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
        <AttendeeTabBar />
        <AttendeeDetailSheet
          attendee={detail}
          onClose={() => setSelected(null)}
          onToggleSave={selected ? () => void toggle(selected.item.attendee.id, true) : undefined}
          saved
        />
      </SafeAreaView>
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { flex: 1, padding: layout.screenPadding, paddingBottom: 0, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  title: { ...typography.screenTitle },
  count: { ...typography.secondary, marginTop: 2, marginBottom: spacing.md },
  list: { flexGrow: 1, paddingBottom: spacing.xl, backgroundColor: colors.surface, borderRadius: radius.lg, paddingHorizontal: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.sm },
  identity: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touchTarget },
  info: { flex: 1 },
  name: { ...typography.bodyStrong },
  role: { ...typography.secondary },
  iconButton: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  busy: { opacity: 0.4 },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.divider },
});
