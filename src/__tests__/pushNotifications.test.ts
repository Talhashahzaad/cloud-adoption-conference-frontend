import { getToken, onTokenRefresh, requestPermission } from '@react-native-firebase/messaging';
import { api } from '../services/api';
import { registerDeviceForUser, subscribeToFcmTokenRefresh, unregisterDeviceForUser } from '../services/pushNotifications';
import { loadPushRegistration, savePushRegistration } from '../services/sessionStorage';

jest.mock('expo-notifications', () => ({}));
jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: () => ({}), onTokenRefresh: jest.fn(), registerDeviceForRemoteMessages: jest.fn(),
  getToken: jest.fn(), requestPermission: jest.fn(), AuthorizationStatus: { AUTHORIZED: 1, PROVISIONAL: 2 },
}));
jest.mock('../services/api', () => ({ api: { registerDeviceToken: jest.fn(), unregisterDeviceToken: jest.fn() } }));
jest.mock('../services/sessionStorage', () => ({
  loadPushRegistration: jest.fn(), savePushRegistration: jest.fn(), clearPushRegistration: jest.fn(async () => undefined),
}));

beforeEach(() => {
  (loadPushRegistration as jest.Mock).mockResolvedValue({ userId: 4, deviceToken: 'old' });
  (requestPermission as jest.Mock).mockResolvedValue(1);
  (getToken as jest.Mock).mockResolvedValue('old');
});

it('uses Firebase getToken on iOS and restores the association even for a cached token', async () => {
  await registerDeviceForUser('session', 4, () => true);
  expect(api.registerDeviceToken).toHaveBeenCalledWith('session', 'old', 'ios');
  expect(api.unregisterDeviceToken).not.toHaveBeenCalled();
});

it('rotates a Firebase token and unregisters the latest token before logout', async () => {
  const callback = (token: string) => registerDeviceForUser('session', 4, () => true, token);
  subscribeToFcmTokenRefresh(callback);
  await (onTokenRefresh as jest.Mock).mock.calls[0][1]('new');
  expect(savePushRegistration).toHaveBeenCalledWith({ userId: 4, deviceToken: 'new' });
  expect(api.unregisterDeviceToken).toHaveBeenCalledWith('session', 'old');
  (loadPushRegistration as jest.Mock).mockResolvedValue({ userId: 4, deviceToken: 'new' });
  await unregisterDeviceForUser('session');
  expect(api.unregisterDeviceToken).toHaveBeenLastCalledWith('session', 'new');
});

it('skips stale callbacks and does not register after denied iOS permission', async () => {
  await registerDeviceForUser('session', 4, () => false, 'stale');
  (requestPermission as jest.Mock).mockResolvedValue(0);
  await registerDeviceForUser('session', 4, () => true);
  expect(api.registerDeviceToken).not.toHaveBeenCalled();
});
