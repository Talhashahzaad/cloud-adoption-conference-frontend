import { Platform, PermissionsAndroid } from 'react-native';
import * as Notifications from 'expo-notifications';

import {
  getMessaging,
  registerDeviceForRemoteMessages,
  requestPermission,
  getToken,
  onTokenRefresh,
  AuthorizationStatus,
} from '@react-native-firebase/messaging';

import { api } from './api';
import { clearPushRegistration, loadPushRegistration, savePushRegistration } from './sessionStorage';

// Device tokens are credentials for reaching this handset. They are never written to the log.

export async function createAndroidNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;

  await Notifications.setNotificationChannelAsync('default', {
    name: 'General Notifications',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    sound: 'default',
  });
}

/** Asks for notification permission and returns the FCM token, or null when unavailable or declined. */
export async function requestFcmPermissionAndGetToken(): Promise<string | null> {
  try {
    if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;

    const messaging = getMessaging();

    if (Platform.OS === 'android') {
      await createAndroidNotificationChannel();

      if (Number(Platform.Version) >= 33) {
        const permission = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
        if (permission !== PermissionsAndroid.RESULTS.GRANTED) return null;
      }
    }

    if (Platform.OS === 'ios') {
      await registerDeviceForRemoteMessages(messaging);

      const authStatus = await requestPermission(messaging);
      const enabled =
        authStatus === AuthorizationStatus.AUTHORIZED || authStatus === AuthorizationStatus.PROVISIONAL;
      if (!enabled) return null;
    }

    return await getToken(messaging);
  } catch {
    return null;
  }
}

export function subscribeToFcmTokenRefresh(callback: (token: string) => void): () => void {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return () => undefined;
  return onTokenRefresh(getMessaging(), callback);
}

// Serialize ownership changes with logout, without waiting on native permission prompts.
let pending = Promise.resolve();
function enqueue(operation: () => Promise<void>) {
  pending = pending.then(operation).catch(() => undefined);
  return pending;
}

export async function registerDeviceForUser(
  authToken: string,
  userId: number,
  isCurrent: () => boolean,
  knownDeviceToken?: string,
): Promise<void> {
  const platform = Platform.OS;
  if (platform !== 'ios' && platform !== 'android') return;
  const deviceToken = knownDeviceToken ?? (await requestFcmPermissionAndGetToken());
  if (!deviceToken || !isCurrent()) return;

  await enqueue(async () => {
    const previous = await loadPushRegistration();
    if (!isCurrent()) return;
    // Re-post on login even if cached locally. The server may have removed the association.
    if (knownDeviceToken && previous?.userId === userId && previous.deviceToken === deviceToken) return;
    await api.registerDeviceToken(authToken, deviceToken, platform);
    await savePushRegistration({ userId, deviceToken });
    if (previous?.userId === userId && previous.deviceToken !== deviceToken) {
      await api.unregisterDeviceToken(authToken, previous.deviceToken);
    }
  });
}

/** Best effort while the session is still valid. */
export function unregisterDeviceForUser(authToken: string): Promise<void> {
  return enqueue(async () => {
    const existing = await loadPushRegistration();
    if (!existing) return;
    await clearPushRegistration().catch(() => undefined);
    await api.unregisterDeviceToken(authToken, existing.deviceToken);
  });
}
