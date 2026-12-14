import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '../../theme/tokens';

type Tone = 'error' | 'success' | 'info' | 'warning';

const TONES: Record<Tone, { fg: string; bg: string; ios: string; material: string }> = {
  error: { fg: colors.danger, bg: colors.dangerSoft, ios: 'exclamationmark.circle.fill', material: 'error' },
  success: { fg: colors.success, bg: colors.successSoft, ios: 'checkmark.circle.fill', material: 'check_circle' },
  info: { fg: colors.info, bg: colors.infoSoft, ios: 'info.circle.fill', material: 'info' },
  warning: { fg: colors.warning, bg: colors.warningSoft, ios: 'exclamationmark.triangle.fill', material: 'warning' },
};

/** Inline status message. Carries an icon as well as colour so meaning never depends on colour alone. */
export default function Banner({ tone, message }: { tone: Tone; message: string }) {
  const palette = TONES[tone];
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : 'text'}
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: palette.bg }]}
    >
      <SymbolView
        name={{ ios: palette.ios, android: palette.material, web: palette.material } as never}
        size={18}
        tintColor={palette.fg}
      />
      <Text style={[styles.text, { color: palette.fg }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.lg,
  },
  text: { ...typography.secondary, flex: 1, fontWeight: '600' },
});
