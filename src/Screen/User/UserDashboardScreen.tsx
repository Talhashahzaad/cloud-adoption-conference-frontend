import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useState, type ComponentProps } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AttendeeTabBar from '../../components/AttendeeTabBar';
import Avatar from '../../components/ui/Avatar';
import Banner from '../../components/ui/Banner';
import { useAuth } from '../../context/AuthContext';
import { useApiData } from '../../hooks/useApiData';
import type { AgendaItem, ConferenceInfo } from '../../services/api';
import { agendaData, chartData, conferenceDetails, accessFailure } from '../../services/conferenceAccess';
import { ApiError } from '../../services/http';
import StateView from '../../components/ui/StateView';
import { colors, elevation, layout, radius, spacing, touchTarget, typography } from '../../theme/tokens';
import { formatDateOnly } from '../../utils/dates';
import { openExternalUrl, safeHttpUrl } from '../../utils/links';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

type HomeData = { conference: ConferenceInfo | null; agenda: AgendaItem[] | null; totalAttendees: number | null; partial: string };

function ExploreCard({ title, detail, symbol, onPress }: { title: string; detail: string; symbol: SymbolName; onPress: () => void }) {
  return (
    <Pressable
      accessibilityHint={`Opens ${title}`}
      accessibilityLabel={`${title}. ${detail}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.exploreCard, pressed && styles.pressed]}
    >
      <View style={styles.exploreIcon}>
        <SymbolView name={symbol} size={22} tintColor={colors.primary} />
      </View>
      <View style={styles.exploreCopy}>
        <Text style={styles.exploreTitle}>{title}</Text>
        <Text style={styles.exploreDetail}>{detail}</Text>
      </View>
      <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={16} tintColor={colors.textMuted} />
    </Pressable>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View accessibilityLabel={`${label}: ${value}`} accessible style={styles.statCard}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function UserDashboardScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const token = user?.token;
  const conferenceId = user?.conference_id;
  const [logoReady, setLogoReady] = useState(false);

  const { data, loading, refreshing, error, refresh } = useApiData<HomeData>(
    token
      ? async () => {
          const conference = await conferenceDetails(token, conferenceId);
          const [agenda, charts] = await Promise.allSettled([agendaData(token), chartData(token)]);
          const missing: string[] = [];
          for (const [index, result] of [agenda, charts].entries()) {
            if (result.status === 'fulfilled') continue;
            if (result.reason instanceof ApiError && [401, 403, 404].includes(result.reason.status)) accessFailure(result.reason);
            missing.push(index === 0 ? 'Agenda' : 'Infographics');
          }
          return {
            conference,
            agenda: agenda.status === 'fulfilled' ? agenda.value : null,
            totalAttendees: charts.status === 'fulfilled' ? charts.value.total_attendees : null,
            partial: missing.join(' and '),
          };
        }
      : null,
    [token, conferenceId],
  );

  const conference = data?.conference ?? null;
  const agenda = data?.agenda ?? [];
  const conferenceTitle = conference?.title || user?.conference_title || 'My Conference';
  const conferenceDate = formatDateOnly(conference?.conference_date, { month: 'long', day: 'numeric', year: 'numeric' });
  const venueLine = [conference?.venue_name, conference?.venue_city, conference?.venue_state].filter(Boolean).join(', ') || 'Venue to be confirmed';
  const mapUrl = safeHttpUrl(conference?.google_map_url);
  const sessionDays = new Set(agenda.map((item) => item.session_date)).size;
  const pending = (loading || refreshing) && !data;
  const placeholder = pending ? '…' : '—';
  const attendeeCount = data?.totalAttendees != null ? String(data.totalAttendees) : placeholder;
  const sessionCount = data?.agenda ? String(agenda.length) : placeholder;
  const dayCount = data?.agenda ? String(sessionDays) : placeholder;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl colors={[colors.primary]} onRefresh={() => void refresh()} refreshing={refreshing} tintColor={colors.primary} />}
          showsVerticalScrollIndicator={false}
        >
          {pending ? <StateView kind="loading" message="Loading conference…" /> : null}
          <View style={styles.eventCard}>
            <View style={styles.eventTop}>
              <View style={styles.eventCopy}>
                <Text style={styles.eventEyebrow}>CLOUD ADOPTION SOLUTIONS</Text>
                <Text accessibilityRole="header" style={styles.eventTitle}>
                  {conferenceTitle}
                </Text>
              </View>
              <View style={styles.logoBox}>
                {!logoReady ? <Text style={styles.brand}>CAS</Text> : null}
                <Image accessibilityLabel="Cloud Adoption Solutions" contentFit="contain"
                  source={require('../../../assets/images/Logo White.png')} onLoad={() => setLogoReady(true)}
                  onError={() => setLogoReady(false)} style={[styles.logo, { opacity: logoReady ? 1 : 0 }]} />
              </View>
            </View>
            {conference ? <>
            <View style={styles.divider} />
            <View style={styles.detailLine}>
              <SymbolView name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} size={16} tintColor={colors.onPrimary} />
              <Text style={styles.eventDetailText}>{conferenceDate === '—' ? 'Date to be confirmed' : conferenceDate}</Text>
            </View>
            <View style={styles.detailLine}>
              <SymbolView name={{ ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' }} size={16} tintColor={colors.onPrimary} />
              <Text style={styles.eventDetailText}>{venueLine}</Text>
            </View>
            {conference?.venue_address ? <Text style={styles.eventAddress}>{conference.venue_address}</Text> : null}
            {mapUrl ? (
              <Pressable accessibilityLabel="Open venue in maps" accessibilityRole="link" onPress={() => void openExternalUrl(mapUrl)} style={styles.mapLink}>
                <Text style={styles.mapLinkText}>Open in Maps</Text>
                <SymbolView name={{ ios: 'arrow.up.right', android: 'open_in_new', web: 'open_in_new' }} size={14} tintColor={colors.onPrimary} />
              </Pressable>
            ) : null}
            </> : null}
          </View>
          {error ? <StateView kind="error" message={error} onRetry={() => void refresh()} /> : null}
          {data ? <>
          {data.partial ? <Banner tone="warning" message={`${data.partial} unavailable. Pull down to refresh.`} /> : null}

          <View style={styles.welcomeCard}>
            <Avatar name={user?.name} photoUrl={user?.photo_url} size={48} version={user?.photoVersion} />
            <View style={styles.welcomeCopy}>
              <Text numberOfLines={2} style={styles.welcomeTitle}>
                Welcome, {user?.name || 'Attendee'}
              </Text>
              <Text numberOfLines={2} style={styles.welcomeRole}>
                {[user?.designation, user?.company_name].filter(Boolean).join(' · ') || 'Attendee'}
              </Text>
            </View>
          </View>

          <Text accessibilityRole="header" style={styles.sectionTitle}>
            Explore
          </Text>
          <ExploreCard
            detail={data?.agenda?.length === 0 ? 'No sessions yet' : data?.agenda ? `${agenda.length} session${agenda.length === 1 ? '' : 's'} across ${sessionDays} day${sessionDays === 1 ? '' : 's'}` : 'Agenda unavailable'}
            onPress={() => router.replace('/agenda')}
            symbol={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
            title="Agenda"
          />
          <ExploreCard
            detail={data?.totalAttendees != null ? `${data.totalAttendees} approved attendee${data.totalAttendees === 1 ? '' : 's'}` : 'Find and bookmark attendees'}
            onPress={() => router.replace('/people')}
            symbol={{ ios: 'person.2', android: 'group', web: 'group' }}
            title="Attendees"
          />
          <ExploreCard
            detail="Attendance and interest breakdown"
            onPress={() => router.replace('/charts')}
            symbol={{ ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' }}
            title="Infographics"
          />

          <View style={styles.statsRow}>
            <Stat label="Attendees" value={attendeeCount} />
            <Stat label={sessionCount === '1' ? 'Session' : 'Sessions'} value={sessionCount} />
            <Stat label={dayCount === '1' ? 'Day' : 'Days'} value={dayCount} />
          </View>
          </> : null}
        </ScrollView>
        <AttendeeTabBar />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: layout.screenPadding, paddingBottom: spacing.xxxl, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  pressed: { opacity: 0.8 },
  eventCard: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    backgroundColor: '#6738E8',
    experimental_backgroundImage: 'linear-gradient(135deg, #4D3DD7 0%, #8B38F0 100%)',
  },
  eventTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  eventCopy: { flex: 1 },
  eventEyebrow: { color: '#E4D9FF', fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 0.8 },
  eventTitle: { color: colors.onPrimary, fontSize: 22, lineHeight: 28, fontWeight: '800', marginTop: spacing.xs },
  logoBox: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  brand: { color: colors.primary, fontWeight: '800' },
  logo: { position: 'absolute', width: 44, height: 44 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.35)', marginVertical: spacing.md },
  detailLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs + 2 },
  eventDetailText: { color: colors.onPrimary, fontSize: 14, lineHeight: 20, fontWeight: '600', flex: 1 },
  eventAddress: { color: '#EDE7FF', fontSize: 13, lineHeight: 18, marginLeft: spacing.xxl },
  mapLink: { minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2, alignSelf: 'flex-start', marginTop: spacing.xs },
  mapLinkText: { color: colors.onPrimary, fontSize: 14, lineHeight: 20, fontWeight: '700', textDecorationLine: 'underline' },
  welcomeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    marginBottom: spacing.xl,
    ...elevation.card,
  },
  welcomeCopy: { flex: 1 },
  welcomeTitle: { ...typography.bodyStrong, fontSize: 16 },
  welcomeRole: { ...typography.secondary, marginTop: 2 },
  sectionTitle: { ...typography.sectionTitle, marginBottom: spacing.md },
  exploreCard: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    marginBottom: spacing.md,
    ...elevation.card,
  },
  exploreIcon: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  exploreCopy: { flex: 1 },
  exploreTitle: { ...typography.bodyStrong },
  exploreDetail: { ...typography.secondary, marginTop: 2 },
  statsRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  statCard: { flex: 1, alignItems: 'center', paddingVertical: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface, ...elevation.card },
  statValue: { fontSize: 22, lineHeight: 28, fontWeight: '800', color: colors.text },
  statLabel: { ...typography.caption, marginTop: 2 },
});
