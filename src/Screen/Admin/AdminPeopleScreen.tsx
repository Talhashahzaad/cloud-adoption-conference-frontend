import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import SuperAdminTabBar from '../../components/SuperAdminTabBar';
import Avatar from '../../components/ui/Avatar';
import Banner from '../../components/ui/Banner';
import Button from '../../components/ui/Button';
import ScreenHeader from '../../components/ui/ScreenHeader';
import StateView from '../../components/ui/StateView';
import TextField from '../../components/ui/TextField';
import { useAuth } from '../../context/AuthContext';
import { useApiData } from '../../hooks/useApiData';
import { errorMessage, fetchAllPages, registrationApi, type RegistrationEntry } from '../../services/api';
import { colors, elevation, layout, radius, spacing, touchTarget, typography } from '../../theme/tokens';
import AdminBottomNav from './AdminBottomNav';

type ReviewStatus = RegistrationEntry['approval_status'];
type Decision = 'approved' | 'rejected';

const FILTERS: ReviewStatus[] = ['pending', 'approved', 'rejected'];

const STATUS: Record<ReviewStatus, { label: string; fg: string; bg: string }> = {
  pending: { label: 'Pending review', fg: colors.warning, bg: colors.warningSoft },
  approved: { label: 'Approved', fg: colors.success, bg: colors.successSoft },
  rejected: { label: 'Rejected', fg: colors.danger, bg: colors.dangerSoft },
};

function submittedLabel(createdAt?: string) {
  if (!createdAt) return '';
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime())) return '';
  const hours = Math.floor((Date.now() - created.getTime()) / 3600000);
  if (hours < 1) return 'Submitted just now';
  if (hours < 24) return `Submitted ${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  return `Submitted ${days} day${days === 1 ? '' : 's'} ago`;
}

/** A registration whose account was closed keeps its history but has no profile and cannot be reviewed. */
function isClosedAccount(entry: RegistrationEntry) {
  return entry.user?.id == null;
}

function StatusBadge({ status }: { status: ReviewStatus }) {
  const style = STATUS[status] ?? STATUS.pending;
  return (
    <View style={[styles.badge, { backgroundColor: style.bg }]}>
      <Text style={[styles.badgeText, { color: style.fg }]}>{style.label}</Text>
    </View>
  );
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text selectable style={styles.detailValue}>
        {value || '—'}
      </Text>
    </View>
  );
}

type Props = { variant?: 'admin' | 'superadmin' };

/** Registration Watchlist (UAT TC-21 / TC-22). Admin and Super Admin share it; only the navigation differs. */
export default function AdminPeopleScreen({ variant = 'admin' }: Props) {
  const router = useRouter();
  const { user } = useAuth();
  const token = user?.token;
  const [activeFilter, setActiveFilter] = useState<ReviewStatus>('pending');
  const [review, setReview] = useState<{ entry: RegistrationEntry; index: number } | null>(null);
  const [remarks, setRemarks] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [submitting, setSubmitting] = useState<Decision | null>(null);
  const [notice, setNotice] = useState('');
  const submittingRef = useRef(false);

  const { data, loading, refreshing, error, reload, refresh } = useApiData<RegistrationEntry[]>(
    token ? async () => (await fetchAllPages((page) => registrationApi.list(token, undefined, page))).items : null,
    [token],
  );
  const entries = useMemo(() => data ?? [], [data]);

  const counts = useMemo(() => {
    const result: Record<ReviewStatus, number> = { pending: 0, approved: 0, rejected: 0 };
    for (const entry of entries) {
      if (entry.approval_status in result) result[entry.approval_status] += 1;
    }
    return result;
  }, [entries]);

  const visible = useMemo(() => entries.filter((entry) => entry.approval_status === activeFilter), [entries, activeFilter]);

  const openReview = (entry: RegistrationEntry, index: number) => {
    setReview({ entry, index });
    setRemarks(entry.approval_remarks ?? '');
    setReviewError('');
  };

  const closeReview = useCallback(() => {
    if (submittingRef.current) return;
    setReview(null);
  }, []);

  const decide = async (decision: Decision) => {
    if (!token || !review || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(decision);
    setReviewError('');
    try {
      await registrationApi.updateApproval(token, review.entry.id, decision, remarks);
      const name = review.entry.user?.name || 'The attendee';
      setReview(null);
      setNotice(decision === 'approved' ? `${name} was approved. Email verification is still required to sign in.` : `${name} was rejected and cannot sign in.`);
      // Re-read from the server so status, counts and remarks reflect what was stored.
      await refresh();
    } catch (e) {
      setReviewError(errorMessage(e, 'Failed to update the registration.'));
    } finally {
      submittingRef.current = false;
      setSubmitting(null);
    }
  };

  const homeRoute = variant === 'superadmin' ? '/superadmin-dashboard' : '/admin-dashboard';
  const reviewEntry = review?.entry ?? null;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.flex}>
        <ScreenHeader title="Watchlist" onBack={() => router.replace(homeRoute)} />

        <View style={styles.top}>
          {data ? <>
          <Text style={styles.subtitle}>
            {entries.length} registration{entries.length === 1 ? '' : 's'}
          </Text>
          <View accessibilityRole="tablist" style={styles.filterRow}>
            {FILTERS.map((filter) => {
              const selected = activeFilter === filter;
              return (
                <Pressable
                  key={filter}
                  accessibilityLabel={`${filter}, ${counts[filter]}`}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => setActiveFilter(filter)}
                  style={[styles.filterButton, selected && styles.filterButtonActive]}
                >
                  <Text numberOfLines={1} style={[styles.filterText, selected && styles.filterTextActive]}>
                    {filter[0].toUpperCase() + filter.slice(1)} ({counts[filter]})
                  </Text>
                </Pressable>
              );
            })}
          </View>
          </> : null}
          {notice ? <Banner tone="success" message={notice} /> : null}
          {error && data ? <Banner tone="error" message={`${error} Pull down to try again.`} /> : null}
        </View>

        {loading && !data ? (
          <StateView kind="loading" message="Loading registrations…" />
        ) : error && !data ? (
          <StateView kind="error" message={error} onRetry={() => void reload()} />
        ) : (
          <FlatList
            contentContainerStyle={styles.list}
            data={visible}
            keyExtractor={(entry) => String(entry.id)}
            ListEmptyComponent={
              <StateView
                kind="empty"
                title={`No ${activeFilter} registrations`}
                message={activeFilter === 'pending' ? 'New registrations appear here once attendees sign up.' : undefined}
              />
            }
            refreshControl={
              <RefreshControl colors={[colors.primary]} onRefresh={() => void refresh()} refreshing={refreshing} tintColor={colors.primary} />
            }
            renderItem={({ item, index }) => {
              const closed = isClosedAccount(item);
              const name = item.user?.name || (closed ? 'Closed account' : 'Attendee');
              return (
                <Pressable
                  accessibilityHint="Opens the registration details"
                  accessibilityLabel={`${name}, ${STATUS[item.approval_status]?.label ?? item.approval_status}`}
                  accessibilityRole="button"
                  onPress={() => openReview(item, index)}
                  style={({ pressed }) => [styles.card, pressed && styles.pressed]}
                >
                  <View style={styles.cardHeader}>
                    <Avatar colorSeed={index} name={item.user?.name} photoUrl={item.user?.photo_url} size={44} />
                    <View style={styles.personInfo}>
                      <Text numberOfLines={2} style={styles.name}>
                        {name}
                      </Text>
                      <Text numberOfLines={1} style={styles.email}>
                        {item.user?.email || 'No email on record'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.cardMeta}>
                    <StatusBadge status={item.approval_status} />
                    <Text numberOfLines={1} style={styles.ticket}>
                      Ticket {item.ticket_reference || '—'}
                    </Text>
                  </View>
                  <Text numberOfLines={1} style={styles.conference}>
                    {item.conference?.title || '—'}
                  </Text>
                  {submittedLabel(item.created_at) ? <Text style={styles.submitted}>{submittedLabel(item.created_at)}</Text> : null}
                </Pressable>
              );
            }}
            showsVerticalScrollIndicator={false}
          />
        )}

        <Modal animationType="slide" onRequestClose={closeReview} transparent visible={reviewEntry !== null}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
            <View accessibilityViewIsModal style={styles.sheet}>
              <View style={styles.sheetHeader}>
                <Text accessibilityRole="header" style={styles.sheetTitle}>
                  Registration
                </Text>
                <Pressable accessibilityLabel="Close" accessibilityRole="button" hitSlop={8} onPress={closeReview} style={styles.close}>
                  <Text style={styles.closeText}>✕</Text>
                </Pressable>
              </View>
              {reviewEntry ? (
                <>
                  <View style={styles.cardHeader}>
                    <Avatar colorSeed={review?.index} name={reviewEntry.user?.name} photoUrl={reviewEntry.user?.photo_url} size={56} />
                    <View style={styles.personInfo}>
                      <Text style={styles.name}>{reviewEntry.user?.name || 'Closed account'}</Text>
                      <StatusBadge status={reviewEntry.approval_status} />
                    </View>
                  </View>
                  <Detail label="Email" value={reviewEntry.user?.email} />
                  <Detail label="Ticket reference" value={reviewEntry.ticket_reference} />
                  <Detail label="Conference" value={reviewEntry.conference?.title} />

                  {isClosedAccount(reviewEntry) ? (
                    <Banner tone="info" message="This account has been closed. The registration is kept for the record and can no longer be reviewed." />
                  ) : (
                    <>
                      <TextField
                        helper="Optional. Stored with the decision for other administrators."
                        label="Remarks"
                        maxLength={1000}
                        multiline
                        onChangeText={setRemarks}
                        value={remarks}
                      />
                      {reviewError ? <Banner tone="error" message={reviewError} /> : null}
                      <View style={styles.actions}>
                        {reviewEntry.approval_status !== 'rejected' ? (
                          <Button
                            disabled={submitting !== null}
                            label="Reject"
                            loading={submitting === 'rejected'}
                            onPress={() => void decide('rejected')}
                            style={styles.action}
                            variant="destructive"
                          />
                        ) : null}
                        {reviewEntry.approval_status !== 'approved' ? (
                          <Button
                            disabled={submitting !== null}
                            label="Approve"
                            loading={submitting === 'approved'}
                            onPress={() => void decide('approved')}
                            style={styles.action}
                          />
                        ) : null}
                      </View>
                    </>
                  )}
                </>
              ) : null}
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {variant === 'superadmin' ? <SuperAdminTabBar activeTab="People" /> : <AdminBottomNav active="people" />}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  top: { paddingHorizontal: layout.screenPadding, paddingTop: spacing.md },
  subtitle: { ...typography.secondary, marginBottom: spacing.md },
  filterRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  filterButton: {
    flex: 1,
    minHeight: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  filterButtonActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.textSecondary },
  filterTextActive: { color: colors.onPrimary },
  list: { flexGrow: 1, paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xxl },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md, ...elevation.card },
  pressed: { opacity: 0.8 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md },
  personInfo: { flex: 1, gap: 2, alignItems: 'flex-start' },
  name: { ...typography.bodyStrong, fontSize: 16 },
  email: { ...typography.secondary },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  badge: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 3 },
  badgeText: { fontSize: 12, lineHeight: 16, fontWeight: '700' },
  ticket: { ...typography.secondary, color: colors.textSecondary, flexShrink: 1 },
  conference: { ...typography.secondary, marginTop: spacing.sm },
  submitted: { ...typography.caption, marginTop: 2 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(16, 26, 48, 0.55)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  sheetTitle: { ...typography.sectionTitle },
  close: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 18, color: colors.text },
  detailRow: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  detailLabel: { ...typography.caption, marginBottom: 2 },
  detailValue: { ...typography.body },
  actions: { flexDirection: 'row', gap: spacing.md },
  action: { flex: 1 },
});
