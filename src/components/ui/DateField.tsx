import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';
import { formatDateOnly, parseDateOnly, parseLocalDateTime, toDateOnly, toLocalDateTime } from '../../utils/dates';

type Mode = 'date' | 'datetime';

type Props = {
  label: string;
  /** "YYYY-MM-DD" for date mode, local "YYYY-MM-DD HH:MM" for datetime mode, or '' when unset. */
  value: string;
  onChange: (value: string) => void;
  mode?: Mode;
  required?: boolean;
  error?: string;
  helper?: string;
  /** Inclusive bounds as "YYYY-MM-DD". */
  minimumDate?: string;
  maximumDate?: string;
  placeholder?: string;
  /** Shows a control that resets the field to unset (for optional fields). */
  clearable?: boolean;
};

function toDate(value: string, mode: Mode): Date | null {
  return mode === 'date' ? parseDateOnly(value) : parseLocalDateTime(value);
}

function toValue(date: Date, mode: Mode): string {
  return mode === 'date' ? toDateOnly(date) : toLocalDateTime(date);
}

function display(value: string, mode: Mode): string {
  const date = toDate(value, mode);
  if (!date) return '';
  if (mode === 'date') return formatDateOnly(value, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}

/**
 * Native date (or date + time) input used by every date field in the app.
 *
 * The value never passes through UTC: the picker's Date is read back with local getters, so the
 * calendar day the user tapped is the day that is sent to the API.
 * Cancelling a picker leaves the previous value untouched on both platforms.
 */
export default function DateField({
  label,
  value,
  onChange,
  mode = 'date',
  required,
  error,
  helper,
  minimumDate,
  maximumDate,
  placeholder,
  clearable,
}: Props) {
  const [iosVisible, setIosVisible] = useState(false);
  const [draft, setDraft] = useState<Date>(new Date());
  const { width } = useWindowDimensions();

  const current = toDate(value, mode);
  const min = parseDateOnly(minimumDate) ?? undefined;
  const max = parseDateOnly(maximumDate) ?? undefined;
  const shown = display(value, mode);
  const hint = placeholder ?? (mode === 'date' ? 'Select a date' : 'Select date and time');

  // Native controls may visually clamp an invalid initial value without firing a change.
  const bounded = (date: Date) => {
    if (min && date < min) return min;
    if (max && date > max) return max;
    return date;
  };

  const openAndroid = () => {
    const start = bounded(current ?? new Date());
    DateTimePickerAndroid.open({
      value: start,
      mode: 'date',
      minimumDate: min,
      maximumDate: max,
      onValueChange: (_event, picked) => {
        if (mode === 'date') {
          onChange(toDateOnly(picked));
          return;
        }
        // Android has no combined picker: ask for the time next, carrying the chosen day.
        DateTimePickerAndroid.open({
          value: new Date(picked.getFullYear(), picked.getMonth(), picked.getDate(), start.getHours(), start.getMinutes()),
          mode: 'time',
          is24Hour: false,
          onValueChange: (_event, time) => {
            onChange(toLocalDateTime(time));
          },
        });
      },
    });
  };

  const open = () => {
    Keyboard.dismiss();
    if (Platform.OS === 'android') {
      openAndroid();
      return;
    }
    setDraft(bounded(current ?? new Date()));
    setIosVisible(true);
  };

  const labelNode = (
    <Text style={styles.label}>
      {label}
      {required ? <Text style={styles.required} accessibilityLabel=", required"> *</Text> : null}
    </Text>
  );

  const footer = error ? (
    <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
      {error}
    </Text>
  ) : helper ? (
    <Text style={styles.helper}>{helper}</Text>
  ) : null;

  if (Platform.OS === 'web') {
    return (
      <View style={styles.group}>
        {labelNode}
        <input
          aria-label={label}
          aria-invalid={!!error}
          type={mode === 'date' ? 'date' : 'datetime-local'}
          value={value.replace(' ', 'T')}
          min={minimumDate && mode === 'datetime' ? minimumDate + 'T00:00' : minimumDate}
          max={maximumDate && mode === 'datetime' ? maximumDate + 'T23:59' : maximumDate}
          onChange={(event) => onChange(event.currentTarget.value.replace('T', ' '))}
          style={{
            boxSizing: 'border-box', width: '100%', minWidth: 0, minHeight: touchTarget + 4,
            padding: spacing.sm, fontSize: 16, borderRadius: radius.md, color: colors.text,
            background: colors.surfaceMuted, border: '1px solid ' + (error ? colors.danger : colors.border),
          }}
        />
        {footer}
      </View>
    );
  }

  return (
    <View style={styles.group}>
      {labelNode}
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}${required ? ', required' : ''}. ${shown || 'Not set'}`}
          accessibilityHint={mode === 'date' ? 'Opens the date picker' : 'Opens the date and time picker'}
          accessibilityState={{ expanded: iosVisible }}
          onPress={iosVisible ? () => setIosVisible(false) : open}
          style={({ pressed }) => [styles.field, styles.pressable, !!error && styles.fieldError, pressed && styles.pressed]}
        >
          <Text style={[styles.value, !shown && styles.placeholder]}>
            {shown || hint}
          </Text>
          <SymbolView name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} size={20} tintColor={colors.primary} />
        </Pressable>
        {clearable && value ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${label}`} hitSlop={6} onPress={() => { setIosVisible(false); onChange(''); }} style={styles.clear}>
            <SymbolView name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }} size={20} tintColor={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {footer}

      {/* The parent form is already a modal. Keep the picker inside its scroll view. */}
      {Platform.OS === 'ios' && iosVisible ? (
        <View style={styles.picker}>
          <DateTimePicker
            accessibilityLabel={label}
            display={mode === 'date' && width >= 375 ? 'inline' : 'spinner'}
            maximumDate={max}
            minimumDate={min}
            mode={mode}
            onValueChange={(_event, picked) => setDraft(picked)}
            themeVariant="light"
            accentColor={colors.primary}
            value={bounded(draft)}
          />
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" onPress={() => setIosVisible(false)} style={styles.action}>
              <Text style={styles.cancel}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onChange(toValue(bounded(draft), mode));
                setIosVisible(false);
              }}
              style={styles.action}
            >
              <Text style={styles.done}>Done</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { marginBottom: spacing.lg },
  label: { ...typography.label, marginBottom: spacing.xs + 2 },
  required: { color: colors.danger, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  field: {
    minHeight: touchTarget + 4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
  },
  pressable: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  fieldError: { borderColor: colors.danger },
  pressed: { opacity: 0.8 },
  value: { ...typography.body, flex: 1 },
  placeholder: { color: colors.placeholder },
  clear: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  error: { ...typography.secondary, color: colors.danger, marginTop: spacing.xs },
  helper: { ...typography.secondary, marginTop: spacing.xs },
  picker: { backgroundColor: colors.surface, marginTop: spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm },
  action: { minHeight: touchTarget, minWidth: 72, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md },
  cancel: { ...typography.button, color: colors.textMuted },
  done: { ...typography.button, color: colors.primaryText },
});
