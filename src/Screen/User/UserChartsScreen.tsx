import { StatusBar } from 'expo-status-bar';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AttendeeTabBar from '../../components/AttendeeTabBar';
import StateView from '../../components/ui/StateView';
import { useAuth } from '../../context/AuthContext';
import { useApiData } from '../../hooks/useApiData';
import { conferenceData, chartData } from '../../services/conferenceAccess';
import { type Infographics } from '../../services/api';
import { colors, elevation, layout, radius, spacing, typography } from '../../theme/tokens';

const CHART_COLORS = ['#7C3AED', '#0B7285', '#C4232F', '#B54708', '#067647', '#8B55ED', '#1D4ED8', '#4B5568'];

type Bar = { name: string; total: number };

function BarList({ title, subtitle, bars }: { title: string; subtitle: string; bars: Bar[] }) {
  const max = bars.reduce((highest, bar) => Math.max(highest, bar.total), 0) || 1;
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.cardTitle}>
        {title}
      </Text>
      <Text style={styles.cardSub}>{subtitle}</Text>
      {bars.length === 0 ? <Text style={styles.noData}>No data yet.</Text> : null}
      {bars.map((bar, index) => (
        // Each bar is read as "label: value"; the number is printed, so meaning never relies on colour.
        <View key={`${bar.name}-${index}`} accessibilityLabel={`${bar.name}: ${bar.total}`} accessible style={styles.barRow}>
          <View style={styles.barLabels}>
            <Text numberOfLines={2} style={styles.barName}>
              {bar.name}
            </Text>
            <Text style={styles.barCount}>{bar.total}</Text>
          </View>
          <View style={styles.track}>
            <View
              style={[
                styles.bar,
                { width: `${Math.max(2, (bar.total / max) * 100)}%`, backgroundColor: CHART_COLORS[index % CHART_COLORS.length] },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Infographics. The route is /charts; the tab, title and home card all use the name "Infographics" (UAT TC-26). */
export default function UserChartsScreen() {
  const { user } = useAuth();
  const token = user?.token;

  const { data, loading, refreshing, error, reload, refresh } = useApiData<Infographics | null>(
    token ? () => conferenceData(token, user?.conference_id, () => chartData(token)) : null,
    [token, user?.conference_id],
  );

  const cities: Bar[] = (data?.geographic_distribution ?? []).map((row) => ({ name: row.city || 'Unknown', total: Number(row.total) || 0 }));
  const interests: Bar[] = (data?.area_of_interest_breakdown ?? []).map((row) => ({
    name: row.area_of_interest || 'Not specified',
    total: Number(row.total) || 0,
  }));

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl colors={[colors.primary]} onRefresh={() => void refresh()} refreshing={refreshing} tintColor={colors.primary} />}
          showsVerticalScrollIndicator={false}
        >
          <Text accessibilityRole="header" style={styles.title}>
            Infographics
          </Text>
          <Text style={styles.sub}>Conference attendance data</Text>

          {error && data ? <StateView kind="error" message={error} onRetry={() => void reload()} /> : null}
          {loading && !data ? (
            <StateView kind="loading" message="Loading infographics…" />
          ) : error && !data ? (
            <StateView kind="error" message={error} onRetry={() => void reload()} />
          ) : error && !data?.total_attendees ? null : !data || data.total_attendees === 0 ? (
            <StateView kind="empty" title="No data yet" message="Attendance figures appear once attendees are approved." />
          ) : (
            <>
              <View style={styles.hero}>
                <Text style={styles.heroLabel}>APPROVED ATTENDEES</Text>
                <Text style={styles.big}>{data.total_attendees}</Text>
                <Text numberOfLines={2} style={styles.heroSub}>
                  {user?.conference_title || 'My Conference'}
                </Text>
                <View style={styles.heroLine} />
                <View style={styles.metricRow}>
                  <View>
                    <Text style={styles.metric}>{cities.length}</Text>
                    <Text style={styles.metricLabel}>Cities</Text>
                  </View>
                  <View>
                    <Text style={styles.metric}>{interests.length}</Text>
                    <Text style={styles.metricLabel}>Interests</Text>
                  </View>
                </View>
              </View>
              <BarList bars={cities} subtitle="Attendees by city" title="Geographic Distribution" />
              <BarList bars={interests} subtitle="Attendees by stated interest" title="Areas of Interest" />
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
  content: { padding: layout.screenPadding, paddingBottom: spacing.xxxl, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  title: { ...typography.screenTitle },
  sub: { ...typography.secondary, marginTop: 2, marginBottom: spacing.lg },
  hero: { borderRadius: radius.lg, padding: spacing.lg, backgroundColor: '#6D36E8' },
  heroLabel: { color: '#E4D9FF', fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 0.8 },
  big: { color: colors.onPrimary, fontSize: 40, lineHeight: 48, fontWeight: '800', marginTop: spacing.xs },
  heroSub: { color: colors.onPrimary, fontSize: 14, lineHeight: 20 },
  heroLine: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.35)', marginVertical: spacing.md },
  metricRow: { flexDirection: 'row', gap: spacing.xxxl },
  metric: { color: colors.onPrimary, fontSize: 20, lineHeight: 26, fontWeight: '800' },
  metricLabel: { color: '#EDE7FF', fontSize: 12, lineHeight: 16, marginTop: 2 },
  card: { marginTop: spacing.lg, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface, ...elevation.card },
  cardTitle: { ...typography.sectionTitle, fontSize: 17 },
  cardSub: { ...typography.secondary, marginTop: 2 },
  noData: { ...typography.secondary, marginTop: spacing.md },
  barRow: { marginTop: spacing.md },
  barLabels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: spacing.md, marginBottom: spacing.xs },
  barName: { ...typography.body, flex: 1 },
  barCount: { ...typography.bodyStrong },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: colors.divider, overflow: 'hidden' },
  bar: { height: 8, borderRadius: radius.pill },
});
