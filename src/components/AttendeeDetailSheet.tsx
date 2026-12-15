import FeedbackHost from './ui/FeedbackHost';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { colors, radius, spacing, touchTarget, typography } from '../theme/tokens';
import { linkedInUrl, openExternalUrl } from '../utils/links';
import Avatar from './ui/Avatar';
import Button from './ui/Button';

export type AttendeeDetail = {
  registrationId: number;
  name: string;
  designation?: string | null;
  company?: string | null;
  email?: string | null;
  phone?: string | null;
  city?: string | null;
  state?: string | null;
  linkedin?: string | null;
  photoUrl?: string | null;
  colorSeed?: number;
};

function Row({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text selectable style={styles.rowValue}>
        {value}
      </Text>
    </View>
  );
}

type Props = {
  attendee: AttendeeDetail | null;
  onClose: () => void;
  saved?: boolean;
  onToggleSave?: () => void;
};

/** Attendee detail shown from the directory and from bookmarks. Uses only fields the API returned. */
export default function AttendeeDetailSheet({ attendee, onClose, saved, onToggleSave }: Props) {
  const linkedIn = linkedInUrl(attendee?.linkedin);
  const location = [attendee?.city, attendee?.state].filter(Boolean).join(', ');

  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible={attendee !== null}>
      <View style={styles.backdrop}>
        <Pressable accessibilityLabel="Close attendee details" accessibilityRole="button" onPress={onClose} style={styles.dismissArea} />
        <View accessibilityViewIsModal style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text accessibilityRole="header" style={styles.sheetTitle}>
              Attendee
            </Text>
            <Pressable accessibilityLabel="Close" accessibilityRole="button" hitSlop={8} onPress={onClose} style={styles.close}>
              <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} size={18} tintColor={colors.text} />
            </Pressable>
          </View>
          {attendee ? (
            <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
              <View style={styles.identity}>
                <Avatar colorSeed={attendee.colorSeed} name={attendee.name} photoUrl={attendee.photoUrl} size={88} />
                <Text style={styles.name}>{attendee.name}</Text>
                {attendee.designation ? <Text style={styles.subline}>{attendee.designation}</Text> : null}
                {attendee.company ? <Text style={styles.subline}>{attendee.company}</Text> : null}
              </View>
              <View style={styles.card}>
                <Row label="Email" value={attendee.email} />
                <Row label="Phone" value={attendee.phone} />
                <Row label="Location" value={location} />
              </View>
              {linkedIn ? (
                <Button label="Open LinkedIn Profile" onPress={() => void openExternalUrl(linkedIn)} style={styles.action} />
              ) : null}
              {onToggleSave ? (
                <Button
                  label={saved ? 'Remove Bookmark' : 'Bookmark Attendee'}
                  onPress={onToggleSave}
                  style={styles.action}
                  variant="secondary"
                />
              ) : null}
            </ScrollView>
          ) : null}
        </View>
      </View>
      {attendee ? <FeedbackHost sheet /> : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(16, 26, 48, 0.55)' },
  dismissArea: { flex: 1 },
  sheet: {
    maxHeight: '85%',
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingBottom: spacing.xl,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    paddingTop: spacing.sm,
  },
  sheetTitle: { ...typography.sectionTitle },
  close: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  body: { padding: spacing.lg, paddingTop: spacing.sm },
  identity: { alignItems: 'center', marginBottom: spacing.lg },
  name: { ...typography.sectionTitle, marginTop: spacing.md, textAlign: 'center' },
  subline: { ...typography.secondary, textAlign: 'center', marginTop: 2 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, paddingHorizontal: spacing.lg },
  row: { paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  rowLabel: { ...typography.caption, marginBottom: 2 },
  rowValue: { ...typography.body },
  action: { marginTop: spacing.md },
});
