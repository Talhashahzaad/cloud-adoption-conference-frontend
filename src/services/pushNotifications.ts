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

/**
 * Associates this device with the signed-in account.
 *
 * The local record is keyed by user id. Previously only the token was remembered, so when a
 * sign-out failed to reach the server and a different person signed in on the same phone, the
 * registration was skipped and their notifications kept going to the previous account.
 */
export async function registerDeviceForUser(authToken: string, userId: number, knownDeviceToken?: string): Promise<void> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;
  try {
    const deviceToken = knownDeviceToken ?? (await requestFcmPermissionAndGetToken());
    if (!deviceToken) return;

    const existing = await loadPushRegistration();
    if (existing && existing.userId === userId && existing.deviceToken === deviceToken) return;

    await api.registerDeviceToken(authToken, deviceToken, Platform.OS);
    await savePushRegistration({ userId, deviceToken });
  } catch {
    // Push is best effort; a failure here must never block sign-in.
  }
}

/** Removes the server-side association before the session token is revoked. Best effort. */
export async function unregisterDeviceForUser(authToken: string): Promise<void> {
  const existing = await loadPushRegistration();
  if (!existing) return;
  await clearPushRegistration().catch(() => undefined);
  try {
    await api.unregisterDeviceToken(authToken, existing.deviceToken);
  } catch {
    // Offline or already revoked: the local record is still dropped so the next sign-in re-registers.
  }
}
