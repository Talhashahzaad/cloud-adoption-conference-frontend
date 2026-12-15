import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { api } from '../services/api';
import { colors, spacing, touchTarget, typography } from '../theme/tokens';

export default function NotificationPreference({ token }: { token: string }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const pending = useRef<string | null>(null);
  const active = useRef<string | null>(null);

  const sync = useCallback(async (desired?: boolean) => {
    if (pending.current === token || active.current !== token) return;
    pending.current = token;
    setBusy(true);
    setError('');
    try {
      let saved: boolean;
      try {
        saved = await api.notificationPreference(token, desired);
      } catch (failure) {
        if (desired === undefined || active.current !== token) throw failure;
        // A response may be lost after the server commits the change.
        saved = await api.notificationPreference(token);
      }
      if (active.current !== token) return;
      setEnabled(saved);
      if (desired !== undefined && desired !== saved) setError('Your change was not saved. Please try again.');
    } catch {
      if (active.current !== token) return;
      setEnabled(null);
      setError('Could not confirm your notification setting. Check your connection and retry.');
    } finally {
      if (pending.current === token) pending.current = null;
      if (active.current === token) setBusy(false);
    }
  }, [token]);

  useFocusEffect(useCallback(() => {
    active.current = token;
    void sync();
    return () => { active.current = null; };
  }, [sync, token]));

  return (
    <View style={styles.group}>
      <View style={styles.row}>
        <Text style={styles.label}>Push notifications</Text>
        {busy ? <ActivityIndicator accessibilityLabel="Checking notification setting" color={colors.primary} /> : null}
        {enabled !== null ? (
          <Switch
            accessibilityLabel="Push notifications"
            accessibilityState={{ checked: enabled, disabled: busy, busy }}
            disabled={busy}
            value={enabled}
            onValueChange={(next) => { if (next !== enabled) void sync(next); }}
            trackColor={{ true: colors.primary }}
          />
        ) : null}
      </View>
      <Text style={styles.note}>Applies to your account on all devices. {Platform.OS === 'ios' ? 'Allow notifications separately in iPhone Settings.' : 'Device permissions are separate.'}</Text>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {enabled === null && !busy ? (
        <Pressable accessibilityRole="button" style={styles.retry} onPress={() => void sync()}>
          <Text style={styles.link}>Retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: touchTarget },
  label: { ...typography.bodyStrong, flex: 1 },
  note: { ...typography.caption },
  error: { ...typography.secondary, color: colors.danger, marginTop: spacing.xs },
  retry: { minHeight: touchTarget, justifyContent: 'center' },
  link: { ...typography.bodyStrong, color: colors.primaryText },
});
