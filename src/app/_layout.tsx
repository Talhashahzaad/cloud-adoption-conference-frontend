
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { AppState, Platform } from 'react-native';
import {
  getMessaging,
  onMessage,
  onNotificationOpenedApp,
  getInitialNotification,
} from '@react-native-firebase/messaging';

import { AuthProvider } from '../context/AuthContext';
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// function NotificationHandler() {
//   useEffect(() => {
//     const messaging = getMessaging();

//     // Foreground notification listener
//     const unsubscribeForeground = onMessage(messaging, async remoteMessage => {

//       console.log('FCM foreground notification:', remoteMessage);
//       const unsubscribeForeground = onMessage(messaging, async remoteMessage => {
//         await Notifications.scheduleNotificationAsync({
//           content: {
//             title: remoteMessage.notification?.title || 'New Notification',
//             body: remoteMessage.notification?.body || '',
//             data: remoteMessage.data,
//             sound: 'default',
//           },
//           trigger: null,
//         });
//       });
//     });

//     // Notification tapped while app was in background
//     const unsubscribeOpened = onNotificationOpenedApp(
//       messaging,
//       remoteMessage => {
//         console.log('FCM notification opened:', remoteMessage);
//       }


//     );

//     // Notification tapped when app was completely closed
//     getInitialNotification(messaging).then(remoteMessage => {
//       if (remoteMessage) {
//         console.log('FCM notification opened from quit state:', remoteMessage);
//       }
//     });

//     return () => {
//       unsubscribeForeground();
//       unsubscribeOpened();
//     };
//   }, []);

//   return null;
// }


function NotificationHandler() {
  useEffect(() => {
    if (Platform.OS === 'web') return;


    const messaging = getMessaging();

    const unsubscribeForeground = onMessage(messaging, async remoteMessage => {
      console.log('FCM foreground notification:', remoteMessage);

      await Notifications.scheduleNotificationAsync({
        content: {
          title: remoteMessage.notification?.title || 'New Notification',
          body: remoteMessage.notification?.body || '',
          data: remoteMessage.data,
          sound: 'default',
        },
        trigger: null,
      });
    });

    const unsubscribeOpened = onNotificationOpenedApp(
      messaging,
      remoteMessage => {
        console.log('FCM notification opened:', remoteMessage);
      }
    );

    getInitialNotification(messaging).then(remoteMessage => {
      if (remoteMessage) {
        console.log('FCM notification opened from quit state:', remoteMessage);
      }
    });

    return () => {
      unsubscribeForeground();
      unsubscribeOpened();
    };
  }, []);

  return null;
}


export default function RootLayout() {
  return (
    <AuthProvider>
      <NotificationHandler />
      <Stack screenOptions={{ headerShown: false }} />
    </AuthProvider>
  );
}
