import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AttendeeTabBar from '../../components/AttendeeTabBar';
import StateView from '../../components/ui/StateView';
import { useAuth } from '../../context/AuthContext';
import { useApiData } from '../../hooks/useApiData';
import { conferenceData, agendaData } from '../../services/conferenceAccess';
import { type AgendaItem } from '../../services/api';
import { colors, elevation, layout, radius, spacing, touchTarget, typography } from '../../theme/tokens';
import { compareDateOnly, formatDateOnly, todayDateOnly } from '../../utils/dates';
import { initialsOf } from '../../utils/people';

const SESSION_COLORS = ['#7C3AED', '#067647', '#B54708', '#8B55ED', '#C4232F', '#0B7285'];

function durationLabel(duration: string | number): string {
  const text = String(duration ?? '').trim();
  if (!text) return '';
  return /[a-zA-Z]/.test(text) ? text : `${text} min`;
}

function SessionCard({ item, color }: { item: AgendaItem; color: string }) {
  const location = [item.place, item.room].filter(Boolean).join(' · ');
  const duration = durationLabel(item.duration);
  return (
    <View style={[styles.sessionCard, { borderTopColor: color }]}>
      {item.room ? (
        <View style={[styles.trackPill, { borderColor: color }]}>
          <Text style={[styles.trackText, { color }]}>{item.room}</Text>
        </View>
      ) : null}
      <Text style={styles.sessionTitle}>{item.session_name}</Text>
      {item.presenter ? (
        <View style={styles.speakerRow}>
          <View style={[styles.initials, { backgroundColor: color }]}>
            <Text allowFontScaling={false} style={styles.initialsText}>
              {initialsOf(item.presenter)}
            </Text>
          </View>
          <Text style={styles.speakerName}>{item.presenter}</Text>
        </View>
      ) : null}
      <View style={styles.line} />
      {duration ? (
        <View style={styles.metaRow}>
          <SymbolView name={{ ios: 'clock', android: 'schedule', web: 'schedule' }} size={16} tintColor={colors.textMuted} />
          <Text style={styles.metaText}>{duration}</Text>
        </View>
      ) : null}
      {location ? (
        <View style={styles.metaRow}>
          <SymbolView name={{ ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' }} size={16} tintColor={colors.textMuted} />
          <Text style={styles.metaText}>{location}</Text>
        </View>
      ) : null}
    </View>
  );
}

export default function UserAgendaScreen() {
  const { user } = useAuth();
  const token = user?.token;
  const [chosenDay, setChosenDay] = useState<string | null>(null);

  const { data, loading, refreshing, error, reload, refresh } = useApiData<AgendaItem[]>(
    token ? () => conferenceData(token, user?.conference_id, () => agendaData(token)) : null,
    [token, user?.conference_id],
  );
  const sessions = useMemo(() => data ?? [], [data]);

  // Days that actually have sessions, in calendar order.
  const days = useMemo(() => Array.from(new Set(sessions.map((item) => item.session_date))).sort(compareDateOnly), [sessions]);

  // Default to today when it is a conference day, otherwise the first day with sessions.
  const selectedDay = useMemo(() => {
    if (chosenDay && days.includes(chosenDay)) return chosenDay;
    const today = todayDateOnly();
    return days.includes(today) ? today : days[0] ?? null;
  }, [chosenDay, days]);

  const daySessions = useMemo(() => sessions.filter((item) => item.session_date === selectedDay), [sessions, selectedDay]);

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.flex}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>
            Agenda
          </Text>
          <Text numberOfLines={2} style={styles.eventName}>
            {user?.conference_title || 'My Conference'}
          </Text>
        </View>

        {days.length > 0 ? (
          <View>
            <ScrollView contentContainerStyle={styles.dayRow} horizontal showsHorizontalScrollIndicator={false}>
              {days.map((day) => {
                const selected = day === selectedDay;
                return (
                  <Pressable
                    key={day}
                    accessibilityLabel={formatDateOnly(day, { weekday: 'long', month: 'long', day: 'numeric' })}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setChosenDay(day)}
                    style={[styles.dayChip, selected && styles.dayChipActive]}
                  >
                    <Text style={[styles.dayChipText, selected && styles.dayChipTextActive]}>
                      {formatDateOnly(day, { weekday: 'short', month: 'short', day: 'numeric' })}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl colors={[colors.primary]} onRefresh={() => void refresh()} refreshing={refreshing} tintColor={colors.primary} />}
          showsVerticalScrollIndicator={false}
          style={styles.flex}
        >
          {error && data?.length ? <StateView kind="error" message={error} onRetry={() => void reload()} /> : null}
          {loading && !data ? (
            <StateView kind="loading" message="Loading agenda…" />
          ) : error && !data?.length ? (
            <StateView kind="error" message={error} onRetry={() => void reload()} />
          ) : sessions.length === 0 ? (
            <StateView kind="empty" title="No sessions yet" message="The agenda for this conference has not been published." />
          ) : (
            <>
              <Text style={styles.dayHeading}>
                {formatDateOnly(selectedDay, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} · {daySessions.length}{' '}
                session{daySessions.length === 1 ? '' : 's'}
              </Text>
              {daySessions.map((item, index) => (
                <SessionCard key={item.id} color={SESSION_COLORS[index % SESSION_COLORS.length]} item={item} />
              ))}
            </>
          )}
        </ScrollView>
        <AttendeeTabBar />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: { paddingHorizontal: layout.screenPadding, paddingTop: spacing.md, paddingBottom: spacing.sm },
  title: { ...typography.screenTitle },
  eventName: { ...typography.secondary, marginTop: 2 },
  dayRow: { paddingHorizontal: layout.screenPadding, gap: spacing.sm, paddingBottom: spacing.sm },
  dayChip: {
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  dayChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayChipText: { ...typography.bodyStrong, color: colors.textSecondary },
  dayChipTextActive: { color: colors.onPrimary },
  content: { padding: layout.screenPadding, paddingTop: spacing.sm, paddingBottom: spacing.xxxl, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  dayHeading: { ...typography.label, marginBottom: spacing.md },
  sessionCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderTopWidth: 3,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...elevation.card,
  },
  trackPill: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 2, marginBottom: spacing.sm },
  trackText: { fontSize: 12, lineHeight: 16, fontWeight: '700' },
  sessionTitle: { ...typography.sectionTitle, fontSize: 17 },
  speakerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  initials: { width: 32, height: 32, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  initialsText: { color: colors.onPrimary, fontSize: 12, fontWeight: '800' },
  speakerName: { ...typography.bodyStrong, flex: 1 },
  line: { height: StyleSheet.hairlineWidth, backgroundColor: colors.divider, marginVertical: spacing.md },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  metaText: { ...typography.secondary, color: colors.textSecondary, flex: 1 },
});
