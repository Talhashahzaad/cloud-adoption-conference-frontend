import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';

type Props = Omit<TextInputProps, 'style' | 'placeholderTextColor'> & {
  label: string;
  required?: boolean;
  error?: string;
  helper?: string;
  /** Renders a show/hide control and masks the value. */
  password?: boolean;
};

/**
 * Labelled input. The label is always visible (placeholders are hints only), required fields
 * are marked in text for screen readers as well as visually, and errors are announced.
 */
export default function TextField({ label, required, error, helper, password, multiline, editable = true, ...input }: Props) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  return (
    <View style={styles.group}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required} accessibilityLabel=", required"> *</Text> : null}
      </Text>
      <View
        style={[
          styles.field,
          multiline && styles.fieldMultiline,
          focused && styles.fieldFocused,
          !!error && styles.fieldError,
          !editable && styles.fieldDisabled,
        ]}
      >
        <TextInput
          {...input}
          accessibilityLabel={input.accessibilityLabel ?? `${label}${required ? ', required' : ''}`}
          accessibilityHint={error ?? helper}
          editable={editable}
          multiline={multiline}
          onBlur={(event) => {
            setFocused(false);
            input.onBlur?.(event);
          }}
          onFocus={(event) => {
            setFocused(true);
            input.onFocus?.(event);
          }}
          placeholderTextColor={colors.placeholder}
          secureTextEntry={password ? !revealed : input.secureTextEntry}
          selectionColor={colors.primary}
          style={[styles.input, multiline && styles.inputMultiline]}
          textAlignVertical={multiline ? 'top' : 'center'}
        />
        {password ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            hitSlop={8}
            onPress={() => setRevealed((value) => !value)}
            style={styles.toggle}
          >
            <SymbolView
              name={{
                ios: revealed ? 'eye.slash' : 'eye',
                android: revealed ? 'visibility_off' : 'visibility',
                web: revealed ? 'visibility_off' : 'visibility',
              }}
              size={20}
              tintColor={colors.textMuted}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : helper ? (
        <Text style={styles.helper}>{helper}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { marginBottom: spacing.lg },
  label: { ...typography.label, marginBottom: spacing.xs + 2 },
  required: { color: colors.danger, fontWeight: '700' },
  field: {
    minHeight: touchTarget + 4,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    paddingLeft: spacing.md,
  },
  fieldMultiline: { alignItems: 'flex-start', minHeight: 96 },
  fieldFocused: { borderColor: colors.primary, backgroundColor: colors.surface },
  fieldError: { borderColor: colors.danger },
  fieldDisabled: { backgroundColor: colors.divider },
  input: {
    flex: 1,
    ...typography.body,
    paddingVertical: spacing.sm,
    paddingRight: spacing.md,
  },
  inputMultiline: { minHeight: 88, paddingTop: spacing.md },
  toggle: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  error: { ...typography.secondary, color: colors.danger, marginTop: spacing.xs },
  helper: { ...typography.secondary, marginTop: spacing.xs },
});
