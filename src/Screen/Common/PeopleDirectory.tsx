import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';

import Avatar from '../../components/ui/Avatar';
import LinkedInButton from '../../components/ui/LinkedInButton';
import StateView from '../../components/ui/StateView';
import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';

export type Person = {
  /** Registration id. */
  id: number;
  name: string;
  role: string;
  company: string;
  email?: string | null;
  phone?: string | null;
  city?: string | null;
  state?: string | null;
  linkedin?: string | null;
  photoUrl?: string | null;
  saved?: boolean;
};

type Props = {
  title?: string;
  data: Person[];
  loading?: boolean;
  refreshing?: boolean;
  error?: string;
  onRefresh?: () => void;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyMessage?: string;
  /** Omit to hide bookmarking (staff views). */
  onToggleSave?: (person: Person) => void;
  /** Registration ids with a bookmark request in flight. */
  savingIds?: ReadonlySet<number>;
  onSelect?: (person: Person, index: number) => void;
};

/**
 * Searchable attendee list. Every person shown comes from the API: the hard-coded sample
 * attendees this component used to fall back to have been removed.
 */
export default function PeopleDirectory({
  title = 'Attendees',
  emptyTitle = 'No attendees yet',
  emptyMessage = 'Approved attendees for this conference will appear here.',
  data,
  loading,
  refreshing,
  error,
  onRefresh,
  onRetry,
  onToggleSave,
  savingIds,
  onSelect,
}: Props) {
  const [query, setQuery] = useState('');

  const matches = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return data;
    return data.filter((person) => [person.name, person.role, person.company].some((value) => value.toLowerCase().includes(search)));
  }, [data, query]);

  const showInitialLoading = loading && data.length === 0;
  const showBlockingError = !!error && data.length === 0 && !loading;

  return (
    <View style={styles.root}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {!showInitialLoading && !showBlockingError ? <>
      <Text style={styles.count}>
        {data.length} attendee{data.length === 1 ? '' : 's'}
      </Text>

      <View style={styles.search}>
        <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={18} tintColor={colors.textMuted} />
        <TextInput
          accessibilityLabel="Search attendees by name, company or role"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setQuery}
          placeholder="Search name, company or role"
          placeholderTextColor={colors.placeholder}
          returnKeyType="search"
          style={styles.input}
          value={query}
        />
        {query ? (
          <Pressable accessibilityLabel="Clear search" accessibilityRole="button" hitSlop={8} onPress={() => setQuery('')} style={styles.clear}>
            <SymbolView name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }} size={18} tintColor={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      </> : null}
      {error && data.length ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
      {showInitialLoading ? (
        <StateView kind="loading" message="Loading attendees…" />
      ) : showBlockingError ? (
        <StateView kind="error" message={error} onRetry={onRetry} />
      ) : (
        <FlatList
          contentContainerStyle={styles.list}
          data={matches}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(person) => String(person.id)}
          ListEmptyComponent={
            query ? (
              <StateView kind="empty" title="No matches" message="Try a different name, company or role." />
            ) : (
              <StateView kind="empty" title={emptyTitle} message={emptyMessage} />
            )
          }
          ItemSeparatorComponent={Separator}
          refreshControl={
            onRefresh ? (
              <RefreshControl colors={[colors.primary]} onRefresh={onRefresh} refreshing={!!refreshing} tintColor={colors.primary} />
            ) : undefined
          }
          renderItem={({ item, index }) => {
            const busy = savingIds?.has(item.id) ?? false;
            return (
              <View style={styles.row}>
                <Pressable
                  accessibilityHint={onSelect ? 'Shows attendee details' : undefined}
                  accessibilityLabel={[item.name, item.role, item.company].filter(Boolean).join(', ')}
                  accessibilityRole={onSelect ? 'button' : 'text'}
                  disabled={!onSelect}
                  onPress={() => onSelect?.(item, index)}
                  style={styles.identity}
                >
                  <Avatar colorSeed={index} name={item.name} photoUrl={item.photoUrl} size={44} />
                  <View style={styles.info}>
                    <Text numberOfLines={2} style={styles.name}>
                      {item.name}
                    </Text>
                    {item.role ? (
                      <Text numberOfLines={1} style={styles.role}>
                        {item.role}
                      </Text>
                    ) : null}
                    {item.company ? (
                      <Text numberOfLines={1} style={styles.role}>
                        {item.company}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
                <LinkedInButton name={item.name} url={item.linkedin} />
                {onToggleSave ? (
                  <Pressable
                    accessibilityLabel={item.saved ? `Remove bookmark for ${item.name}` : `Bookmark ${item.name}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: !!item.saved, busy }}
                    disabled={busy}
                    hitSlop={6}
                    onPress={() => onToggleSave(item)}
                    style={[styles.iconButton, busy && styles.busy]}
                  >
                    <SymbolView
                      name={{
                        ios: item.saved ? 'bookmark.fill' : 'bookmark',
                        android: item.saved ? 'bookmark' : 'bookmark_border',
                        web: item.saved ? 'bookmark' : 'bookmark_border',
                      }}
                      size={22}
                      tintColor={item.saved ? colors.primary : colors.textMuted}
                    />
                  </Pressable>
                ) : null}
              </View>
            );
          }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  title: { ...typography.screenTitle },
  count: { ...typography.secondary, marginTop: 2 },
  search: {
    minHeight: touchTarget + 2,
    marginTop: spacing.md,
    marginBottom: spacing.md,
    paddingLeft: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: { flex: 1, ...typography.body, paddingVertical: spacing.sm },
  clear: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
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
