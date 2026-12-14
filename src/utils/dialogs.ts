import { Alert, Platform } from 'react-native';

type BrowserDialogs = { alert?: (message: string) => void; confirm?: (message: string) => boolean };

// Alert.alert is a no-op on react-native-web, so the development web build uses browser dialogs.
const browser = globalThis as unknown as BrowserDialogs;

/** Single informational dialog. One call per outcome: screens never stack alerts for one request. */
export function notify(title: string, message: string, onDismiss?: () => void): void {
  if (Platform.OS === 'web') {
    browser.alert?.(`${title}\n\n${message}`);
    onDismiss?.();
    return;
  }
  Alert.alert(title, message, [{ text: 'OK', onPress: onDismiss }], { cancelable: true, onDismiss });
}

/** Confirmation for an action that changes or removes data. */
export function confirmAction(options: {
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
}): void {
  const { title, message, confirmLabel, destructive, onConfirm } = options;
  if (Platform.OS === 'web') {
    if (browser.confirm?.(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}
