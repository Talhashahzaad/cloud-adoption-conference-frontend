import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '../../theme/tokens';
import Button from './Button';

type Props =
  | { kind: 'loading'; message?: string }
  | { kind: 'empty'; title: string; message?: string }
  | { kind: 'error'; message: string; onRetry?: () => void };

/** Shared loading / empty / error placeholder so data screens never render a blank area. */
export default function StateView(props: Props) {
  if (props.kind === 'loading') {
    return (
      <View style={styles.container} accessibilityRole="progressbar" accessibilityLabel={props.message ?? 'Loading'}>
        {[100, 82, 94].map(width => <View key={width} style={{ width: `${width}%`, height: 16, borderRadius: 8, backgroundColor: colors.divider }} />)}
        {props.message ? <Text style={styles.message}>{props.message}</Text> : null}
      </View>
    );
  }
  if (props.kind === 'empty') {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>{props.title}</Text>
        {props.message ? <Text style={styles.message}>{props.message}</Text> : null}
      </View>
    );
  }
  const unavailable = props.message.startsWith('Conference unavailable.');
  const heading = unavailable ? 'Conference unavailable'
    : props.message.startsWith("Can't reach") ? 'Connection unavailable'
    : props.message.includes('temporarily unavailable') ? 'Service unavailable' : 'Unable to load';
  return (
    <View style={styles.container} accessibilityRole="alert">
      <Text style={styles.title}>{heading}</Text>
      <Text style={styles.message}>{unavailable ? props.message.slice('Conference unavailable. '.length) : props.message}</Text>
      {!unavailable && props.onRetry ? <Button label="Try Again" variant="secondary" onPress={props.onRetry} style={styles.retry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xxxl, paddingHorizontal: spacing.xl, gap: spacing.sm },
  title: { ...typography.bodyStrong, textAlign: 'center' },
  message: { ...typography.secondary, textAlign: 'center' },
  retry: { marginTop: spacing.md, alignSelf: 'center', minWidth: 140 },
});
