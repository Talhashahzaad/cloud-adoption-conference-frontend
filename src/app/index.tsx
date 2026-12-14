import { Redirect } from 'expo-router';

import { homeRouteFor, useAuth } from '../context/AuthContext';
import UserLoginScreen from '../Screen/User/UserLoginScreen';

/**
 * Entry gate. Signed-out users see sign-in; a restored or new session is forwarded to the
 * home screen for its role. This is what keeps a user signed in across app restarts (UAT TC-08):
 * the stored session used to be loaded but nothing navigated away from the sign-in screen.
 */
export default function Index() {
  const { status, user } = useAuth();
  const home = status === 'signedIn' ? homeRouteFor(user?.role) : null;
  if (home) return <Redirect href={home} />;
  return <UserLoginScreen />;
}
