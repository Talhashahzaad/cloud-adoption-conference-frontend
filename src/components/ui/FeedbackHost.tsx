import { useEffect, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, elevation, radius, spacing, touchTarget, typography } from '../../theme/tokens';
import { dismissFeedback, readFeedback, subscribeFeedback } from '../../utils/dialogs';
import Banner from './Banner';
import Button from './Button';

let sheetCount = 0;
const observers = new Set<() => void>();
function watchSheets(listener: () => void) {
  observers.add(listener);
  return () => { observers.delete(listener); };
}
function changeSheets(delta: number) {
  sheetCount += delta;
  observers.forEach(fn => fn());
}

// A native sheet owns its own overlay. Avoid presenting a second iOS modal over it.
export default function FeedbackHost({ sheet = false }: { sheet?: boolean }) {
  const visible = useSyncExternalStore(watchSheets, () => sheetCount > 0, () => false);
  const feedback = useSyncExternalStore(subscribeFeedback, readFeedback, () => null);
  const item = !sheet && visible ? null : feedback;
  useEffect(() => {
    if (!sheet) return;
    changeSheets(1);
    return () => changeSheets(-1);
  }, [sheet]);
  useEffect(() => {
    if (!item || item.confirmation || item.onDismiss || item.tone !== 'success') return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void AccessibilityInfo.isScreenReaderEnabled().then(enabled => {
      if (active && !enabled) timer = setTimeout(() => dismissFeedback(item), 5000);
    }).catch(() => undefined);
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [item]);
  if (!item) return null;
  const close = () => dismissFeedback(item);
  const confirm = item.confirmation;
  if (!confirm) return (
    <SafeAreaView pointerEvents="box-none" style={styles.toast} edges={['top', 'left', 'right']}>
      <View style={styles.card}>
        <ScrollView>
          <Banner tone={item.tone} message={item.title + '\n' + item.message} />
          <Pressable accessibilityRole="button" style={styles.dismiss} onPress={close}>
            <Text style={styles.link}>{item.onDismiss ? 'OK' : 'Dismiss'}</Text>
          </Pressable>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
  const content = (
    <SafeAreaView style={styles.backdrop} accessibilityViewIsModal>
      <View style={styles.card}>
        <ScrollView keyboardShouldPersistTaps="handled">
          <Text accessibilityRole="header" style={typography.sectionTitle}>{item.title}</Text>
          <Text style={styles.body}>{item.message}</Text>
          <Button label={confirm.confirmLabel} variant={confirm.destructive ? 'destructive' : 'primary'} onPress={() => dismissFeedback(item, confirm.onConfirm)} />
          {confirm.alternative ? <Button variant="secondary" label={confirm.alternative.label} onPress={() => dismissFeedback(item, confirm.alternative?.run)} /> : null}
          <Button variant="text" label="Cancel" onPress={close} />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
  return sheet ? content : <Modal transparent visible onRequestClose={close}>{content}</Modal>;
}

const styles = StyleSheet.create({
  toast: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 100, maxHeight: '65%', alignItems: 'center', padding: spacing.md },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,10,35,0.55)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  card: { width: '100%', maxWidth: 440, maxHeight: '100%', padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, ...elevation.card },
  body: { ...typography.body, marginVertical: spacing.lg },
  dismiss: { alignSelf: 'flex-end', minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: spacing.md },
  link: { ...typography.bodyStrong, color: colors.primaryText },
});
