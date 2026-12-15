import FeedbackHost from '../components/ui/FeedbackHost';
import StateView from '../components/ui/StateView';
import type { ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { getMessaging, onMessage } from '@react-native-firebase/messaging';
import * as Notifications from 'expo-notifications';

import { AuthProvider, useAuth } from '../context/AuthContext';
import { roleKey } from '../utils/people';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/** Shows FCM messages that arrive while the app is open. Payloads are never logged. */
function NotificationHandler() {
  const { user } = useAuth();
  const conferenceId = roleKey(user?.role) === 'user' ? user?.conference_id : undefined;
  useEffect(() => {
    if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;

    if (!conferenceId) return;
    return onMessage(getMessaging(), async (remoteMessage) => {
      if (remoteMessage.data?.conference_id !== String(conferenceId)) return;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: remoteMessage.notification?.title || 'New Notification',
          body: remoteMessage.notification?.body || '',
          sound: 'default',
        },
        trigger: null,
      });
    });
  }, [conferenceId]);

  return null;
}

/** Shown while the stored session is read, so the sign-in screen never flashes for a signed-in user. */
function SessionRestoreScreen() {
  return (
    <View style={styles.restore} accessibilityRole="progressbar" accessibilityLabel="Loading your session">
      <StatusBar style="light" />
      <Image contentFit="contain" source={require('../../assets/images/Logo White.png')} style={styles.logo} />
      <ActivityIndicator color="#FFFFFF" style={styles.spinner} />
    </View>
  );
}

/**
 * Navigation with role-based guards.
 *
 * A screen outside the active guard is not mounted at all, so neither a deep link nor a stale
 * back-stack entry can reach it; the router falls back to `index`, which forwards to the role's
 * home. These guards are a usability and defence-in-depth measure only: the API authorises every
 * request against the token, and a locally altered role grants nothing on the server.
 */
function RootNavigator() {
  const { status, user } = useAuth();

  if (status === 'restoring') return <SessionRestoreScreen />;

  const role = status === 'signedIn' ? roleKey(user?.role) : null;
  const signedOut = status === 'signedOut';

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Always present: renders sign-in when signed out, otherwise redirects to the role's home. */}
      <Stack.Screen name="index" />

      <Stack.Protected guard={signedOut}>
        <Stack.Screen name="admin-login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="forget-password" />
        <Stack.Screen name="verify-email" />
      </Stack.Protected>

      <Stack.Protected guard={role === 'user'}>
        <Stack.Screen name="dashboard" />
        <Stack.Screen name="agenda" />
        <Stack.Screen name="charts" />
        <Stack.Screen name="people" />
        <Stack.Screen name="saved" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="profile-edit" />
        <Stack.Screen name="change-password" />
        <Stack.Screen name="delete-account" />
      </Stack.Protected>

      <Stack.Protected guard={role === 'admin'}>
        <Stack.Screen name="admin-dashboard" />
        <Stack.Screen name="admin-events" />
        <Stack.Screen name="admin-people" />
        <Stack.Screen name="admin-all-people" />
        <Stack.Screen name="admin-tools" />
        <Stack.Screen name="admin-notifications" />
        <Stack.Screen name="admin-profile" />
        <Stack.Screen name="admin-profile-edit" />
        <Stack.Screen name="admin-change-password" />
      </Stack.Protected>

      <Stack.Protected guard={role === 'super admin'}>
        <Stack.Screen name="superadmin-dashboard" />
        <Stack.Screen name="superadmin-events" />
        <Stack.Screen name="superadmin-people" />
        <Stack.Screen name="superadmin-tools" />
        <Stack.Screen name="superadmin-notifications" />
        <Stack.Screen name="superadmin-users" />
        <Stack.Screen name="superadmin-user-list" />
        <Stack.Screen name="superadmin-admin-users" />
        <Stack.Screen name="superadmin-admin-create" />
        <Stack.Screen name="superadmin-admin-edit" />
        <Stack.Screen name="superadmin-role-management" />
        <Stack.Screen name="superadmin-profile" />
        <Stack.Screen name="superadmin-change-password" />
      </Stack.Protected>
    </Stack>
  );
}

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', backgroundColor: '#fff' }}>
      <StateView kind="error" message="This screen could not open. Try loading it again." onRetry={() => void retry()} />
    </View>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <NotificationHandler />
      <RootNavigator />
      <FeedbackHost />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  restore: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#6738E8' },
  logo: { width: 88, height: 88 },
  spinner: { marginTop: 24 },
});
