import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';

type Variant = 'primary' | 'secondary' | 'destructive' | 'text';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

const FOREGROUND: Record<Variant, string> = {
  primary: colors.onPrimary,
  secondary: colors.primaryText,
  destructive: colors.onPrimary,
  text: colors.primaryText,
};

/**
 * Standard button. While `loading` the label stays in the layout (hidden) so the button
 * keeps its size, and presses are ignored, which is what prevents duplicate submissions.
 */
export default function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  style,
  testID,
}: Props) {
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && styles.pressed,
        disabled && !loading && styles.disabled,
        style,
      ]}
    >
      <Text style={[styles.label, { color: FOREGROUND[variant] }, loading && styles.hidden]} numberOfLines={2}>
        {label}
      </Text>
      {loading ? (
        <View style={styles.spinner} pointerEvents="none">
          <ActivityIndicator color={FOREGROUND[variant]} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touchTarget + 4,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: colors.primarySoft },
  destructive: { backgroundColor: colors.danger },
  text: { backgroundColor: 'transparent', minHeight: touchTarget },
  pressed: { opacity: 0.82 },
  disabled: { opacity: 0.45 },
  label: { ...typography.button, textAlign: 'center' },
  hidden: { opacity: 0 },
  spinner: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
});
