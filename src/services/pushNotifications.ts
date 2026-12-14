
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

// Create Android notification channel
export async function createAndroidNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;

  await Notifications.setNotificationChannelAsync('default', {
    name: 'General Notifications',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    sound: 'default',
  });
}

// Request permission and generate FCM token
export async function requestFcmPermissionAndGetToken(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return null;

    const messaging = getMessaging();

    if (Platform.OS === 'android') {
      await createAndroidNotificationChannel();

      if (Number(Platform.Version) >= 33) {
        const permission = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
        );

        if (permission !== PermissionsAndroid.RESULTS.GRANTED) {
          console.log('Android notification permission not granted.');
          return null;
        }
      }
    }

    if (Platform.OS === 'ios') {
      await registerDeviceForRemoteMessages(messaging);

      const authStatus = await requestPermission(messaging);

      const enabled =
        authStatus === AuthorizationStatus.AUTHORIZED ||
        authStatus === AuthorizationStatus.PROVISIONAL;

      if (!enabled) {
        console.log('FCM permission not granted.');
        return null;
      }
    }

    const token = await getToken(messaging);

    console.log('FCM token generated successfully.');

    return token;
  } catch (error) {
    console.error('FCM token generation failed:', error);
    return null;
  }
}

// Listen for FCM token refresh
export function subscribeToFcmTokenRefresh(
  callback: (token: string) => void
): () => void {
  const messaging = getMessaging();

  return onTokenRefresh(messaging, callback);
}
