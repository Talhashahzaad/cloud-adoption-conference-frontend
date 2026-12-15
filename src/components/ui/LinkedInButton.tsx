import { notify } from '../../utils/dialogs';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, radius, touchTarget } from '../../theme/tokens';
import { linkedInUrl, openExternalUrl } from '../../utils/links';

type Props = { name: string; url?: string | null };

/**
 * LinkedIn shortcut. Rendered only when the attendee has a valid LinkedIn address; it has no
 * dependency on bookmark state (UAT TC-27 / TC-28).
 */
export default function LinkedInButton({ name, url }: Props) {
  const target = linkedInUrl(url);
  if (!target) return null;

  const open = async () => {
    const opened = await openExternalUrl(target);
    if (!opened) notify('Unable to open LinkedIn', 'This profile link could not be opened on your device.');
  };

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Open ${name}'s LinkedIn profile`}
      hitSlop={6}
      onPress={() => void open()}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Text allowFontScaling={false} style={styles.text}>
        in
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  pressed: { opacity: 0.7 },
  text: { fontSize: 17, fontWeight: '900', color: colors.primaryText },
});
