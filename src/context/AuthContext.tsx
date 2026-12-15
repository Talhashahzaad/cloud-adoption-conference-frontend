import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { Image } from 'expo-image';

import { api, ApiError, type ApiUser } from '../services/api';
import { clearPrivateReport } from '../services/fileShare';
import { setUnauthorizedHandler } from '../services/http';
import { registerDeviceForUser, subscribeToFcmTokenRefresh, unregisterDeviceForUser } from '../services/pushNotifications';
import { clearPushRegistration, clearSession, loadSession, saveProfile, saveSession } from '../services/sessionStorage';
import { roleKey } from '../utils/people';

export type User = {
  id?: number;
  name?: string;
  email?: string;
  phone?: string;
  company_name?: string;
  designation?: string;
  city?: string;
  state?: string;
  area_of_interest?: string;
  linkedin_url?: string;
  remarks?: string;
  /** Role name exactly as the API reports it: "User", "Admin" or "Super Admin". */
  role?: string;
  token?: string;
  status?: string;
  conference_id?: number;
  conference_title?: string;
  ticket_reference?: string;
  /** Attendee photo endpoint, or null when no photo is stored. */
  photo_url?: string | null;
  /** Bumped after each successful upload: the photo URL never changes, so this busts image caches. */
  photoVersion?: number;
};

export type AuthStatus = 'restoring' | 'signedOut' | 'signedIn';
export type SessionEndReason = 'expired' | 'deleted' | null;

type AuthContextType = {
  user: User | null;
  status: AuthStatus;
  /** True only while the stored session is being read at startup. */
  isLoading: boolean;
  /** Why the last session ended, so the sign-in screen can explain an unexpected sign-out. */
  sessionEndReason: SessionEndReason;
  clearSessionEndReason: () => void;
  /** Completes sign-in from a successful POST /login response. */
  signIn: (token: string, apiUser: ApiUser) => Promise<User>;
  /** Unregisters push, revokes the token server-side (best effort) and clears all local account data. */
  logout: () => Promise<void>;
  /** Clears local state after the server has confirmed the account no longer exists. */
  completeAccountDeletion: (token: string) => Promise<void>;
  /** Applies a UserResource returned by the API (PUT /profile, GET /me). */
  applyServerUser: (token: string, apiUser: ApiUser, options?: { photoChanged?: boolean }) => Promise<void>;
  removingPhoto: boolean;
  removePhoto: (token: string) => Promise<void>;
  /** Re-reads GET /me. Resolves the refreshed user, or null when the request could not be completed. */
  refreshUser: () => Promise<User | null>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const text = (value: unknown): string | undefined => (typeof value === 'string' && value !== '' ? value : undefined);

/** Maps a UserResource onto the app's user shape. Exported for tests. */
export function mapApiUser(apiUser: ApiUser, token: string, previous?: User | null): User {
  const registrations = Array.isArray(apiUser.registrations) ? apiUser.registrations : [];
  // The backend scopes attendee features to the approved registration.
  const registration = registrations.find((item) => item.approval_status === 'approved');
  // An explicit empty list revokes the previous conference audience. Partial updates may omit it.
  const priorConference = Array.isArray(apiUser.registrations) ? undefined : previous;
  const roleName = typeof apiUser.role === 'string' ? apiUser.role : apiUser.role?.name;

  return {
    id: apiUser.id,
    name: text(apiUser.name),
    email: text(apiUser.email),
    phone: text(apiUser.phone),
    company_name: text(apiUser.company_name),
    designation: text(apiUser.designation),
    city: text(apiUser.city),
    state: text(apiUser.state),
    area_of_interest: text(apiUser.area_of_interest),
    linkedin_url: text(apiUser.linkedin_url),
    remarks: text(apiUser.remarks),
    role: text(roleName) ?? previous?.role,
    token,
    status: apiUser.status,
    conference_id: registration?.conference?.id ?? registration?.conference_id ?? priorConference?.conference_id,
    conference_title: registration?.conference?.title ?? priorConference?.conference_title,
    ticket_reference: registration?.ticket_reference ?? priorConference?.ticket_reference,
    photo_url: apiUser.photo_url === undefined ? previous?.photo_url ?? null : apiUser.photo_url,
    photoVersion: previous?.photoVersion ?? 0,
  };
}

/** The persisted snapshot never contains the token (stored separately) or free-text remarks. */
function toStoredProfile(user: User): Omit<User, 'token' | 'remarks'> {
  const { token: _token, remarks: _remarks, ...profile } = user;
  return profile;
}

async function purgePrivateCaches(): Promise<void> {
  // Attendee photos are private API resources; nothing of them may outlive the session.
  await Promise.allSettled([clearPrivateReport(), Image.clearMemoryCache(), Image.clearDiskCache()]);
}

const REVALIDATE_INTERVAL_MS = 60_000;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>('restoring');
  const [sessionEndReason, setSessionEndReason] = useState<SessionEndReason>(null);

  const [removingPhoto, setRemovingPhoto] = useState(false);
  const photoRequest = useRef<string | null>(null);
  const userRef = useRef<User | null>(null);
  /** Incremented on every sign-in and sign-out so late async work from an older session is discarded. */
  const epochRef = useRef(0);
  const lastValidatedRef = useRef(0);

  const commitUser = useCallback((next: User | null) => {
    userRef.current = next;
    setUser(next);
    setStatus(next ? 'signedIn' : 'signedOut');
  }, []);

  /** Drops the local session without contacting the server. */
  const endSessionLocally = useCallback(
    async (reason: SessionEndReason) => {
      epochRef.current += 1;
      commitUser(null);
      setSessionEndReason(reason);
      await Promise.allSettled([clearSession(), clearPushRegistration(), purgePrivateCaches()]);
    },
    [commitUser],
  );

  /**
   * Confirms the stored token with GET /me.
   * - 401: the server says the token is invalid, expired or revoked -> end the session.
   * - offline / timeout / 5xx: says nothing about the token -> keep the session.
   */
  const validateSession = useCallback(
    async (token: string, epoch: number): Promise<User | null> => {
      try {
        const response = await api.me(token, { silent: true });
        if (epoch !== epochRef.current) return null;
        lastValidatedRef.current = Date.now();
        if (!response.data) return userRef.current;
        const previous = userRef.current;
        const next = mapApiUser(response.data, token, previous);
        if (previous && previous.photo_url !== next.photo_url) {
          epochRef.current += 1;
          next.photoVersion = (previous.photoVersion ?? 0) + 1;
          void Image.clearMemoryCache().catch(() => undefined);
        }
        commitUser(next);
        try {
          await saveProfile(toStoredProfile(next));
        } catch {
          // The in-memory profile is current; persistence is retried on the next change.
        }
        return next;
      } catch (error) {
        if (epoch !== epochRef.current) return null;
        if (error instanceof ApiError && error.kind === 'unauthorized') {
          await endSessionLocally('expired');
        }
        return null;
      }
    },
    [commitUser, endSessionLocally],
  );

  // Restore the session once at startup.
  useEffect(() => {
    const epoch = epochRef.current;
    let cancelled = false;

    const restore = async () => {
      let stored: Awaited<ReturnType<typeof loadSession<Omit<User, 'token'>>>> = null;
      try {
        stored = await loadSession<Omit<User, 'token'>>();
      } catch {
        stored = null;
      }
      if (cancelled || epoch !== epochRef.current) return;

      if (!stored?.token) {
        commitUser(null);
        return;
      }

      const restored: User = { ...(stored.profile ?? {}), token: stored.token };
      if (roleKey(restored.role)) {
        // A cached profile lets the right home screen open immediately, even offline.
        commitUser(restored);
        void validateSession(stored.token, epoch);
        return;
      }

      // No usable cached role: the server must tell us who this is before any screen is chosen.
      userRef.current = restored;
      const valid = await validateSession(stored.token, epoch);
      if (cancelled || epoch !== epochRef.current) return;
      if (!valid && userRef.current && !roleKey(userRef.current.role)) {
        // Offline with no cached role: role-based navigation is impossible right now. Show sign-in but
        // keep the stored token, so the session is restored on the next launch with connectivity.
        epochRef.current += 1;
        commitUser(null);
      }
    };

    void restore();
    return () => {
      cancelled = true;
    };
  }, [commitUser, endSessionLocally, validateSession]);

  // A 401 on any authenticated call ends the session, but only for the token that is still current.
  useEffect(() => {
    setUnauthorizedHandler((failedToken) => {
      if (userRef.current?.token === failedToken) void endSessionLocally('expired');
    });
    return () => setUnauthorizedHandler(null);
  }, [endSessionLocally]);

  // Re-check the session when the app returns to the foreground (covers tokens revoked while backgrounded).
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      const token = userRef.current?.token;
      if (state !== 'active' || !token) return;
      if (Date.now() - lastValidatedRef.current < REVALIDATE_INTERVAL_MS) return;
      lastValidatedRef.current = Date.now();
      void validateSession(token, epochRef.current);
    });
    return () => subscription.remove();
  }, [validateSession]);

  // Keep the push registration current when the platform rotates the device token.
  const token = user?.token;
  const userId = user?.id;
  useEffect(() => {
    if (!token || !userId) return;
    let revision = 0;
    const register = (deviceToken?: string) => {
      const current = ++revision;
      void registerDeviceForUser(token, userId, () => current === revision && userRef.current?.token === token, deviceToken);
    };
    const unsubscribe = subscribeToFcmTokenRefresh(register);
    // Reconcile the FCM token on both sign-in and cold session restore.
    register();
    return () => {
      revision++;
      unsubscribe();
    };
  }, [token, userId]);

  const signIn = useCallback(
    async (newToken: string, apiUser: ApiUser): Promise<User> => {
      const epoch = ++epochRef.current;
      const next = mapApiUser(apiUser, newToken, null);
      // A different account may have used this device: never show its cached private images.
      await purgePrivateCaches();
      if (epoch !== epochRef.current) throw new Error("Sign-in cancelled");
      try {
        await saveSession({ token: newToken, profile: toStoredProfile(next) });
      } catch {
        // Keystore unavailable: the session still works for this launch, it just will not persist.
      }
      if (epoch !== epochRef.current) throw new Error("Sign-in cancelled");
      lastValidatedRef.current = Date.now();
      setSessionEndReason(null);
      commitUser(next);
      return next;
    },
    [commitUser],
  );

  const logout = useCallback(async () => {
    const current = userRef.current;
    // Invalidate first so in-flight responses from this session cannot restore it.
    epochRef.current += 1;
    commitUser(null);
    setSessionEndReason(null);

    // Start local cleanup before network calls can stall or a new session begins.
    const cleanup = Promise.allSettled([clearSession(), purgePrivateCaches()]);
    if (current?.token) {
      // Order matters: the device token is removed while the session token is still valid.
      await unregisterDeviceForUser(current.token);
      try {
        await api.logout(current.token);
      } catch {
        // Offline or already revoked. Local data is cleared regardless.
      }
    }
    await cleanup;
  }, [commitUser]);

  const completeAccountDeletion = useCallback(async (token: string) => {
    if (userRef.current?.token !== token) return;
    // The server already revoked every token and removed device tokens and bookmarks.
    await endSessionLocally('deleted');
  }, [endSessionLocally]);

  const applyServerUser = useCallback(
    async (token: string, apiUser: ApiUser, options?: { photoChanged?: boolean }) => {
      const current = userRef.current;
      if (!current?.token || current.token !== token) return;
      epochRef.current += 1;
      const next = mapApiUser(apiUser, current.token, current);
      if (options?.photoChanged) next.photoVersion = (current.photoVersion ?? 0) + 1;
      commitUser(next);
      try {
        await saveProfile(toStoredProfile(next));
      } catch {
        // The in-memory profile is already current.
      }
    },
    [commitUser],
  );

  const refreshUser = useCallback(async () => {
    const current = userRef.current;
    if (!current?.token) return null;
    return validateSession(current.token, epochRef.current);
  }, [validateSession]);

  const removePhoto = useCallback(async (token: string) => {
    const owner = userRef.current;
    if (photoRequest.current || !owner?.photo_url || owner.token !== token) return;
    photoRequest.current = token;
    setRemovingPhoto(true);
    try {
      try {
        await api.removeProfilePhoto(token);
      } catch (error) {
        if (userRef.current?.token !== token) return;
        // A hidden photo during a Fileinfo outage also returns null. Only DELETE confirms success.
        if (error instanceof ApiError && error.status === 503) throw error;
        await validateSession(token, ++epochRef.current);
        if (userRef.current?.token !== token) return;
        throw error;
      }
      const current = userRef.current;
      if (current?.token !== token) return;
      // Invalidate every earlier /me response before committing the partial DELETE payload.
      epochRef.current += 1;
      const next = { ...current, photo_url: null, photoVersion: (current.photoVersion ?? 0) + 1 };
      commitUser(next);
      await Promise.allSettled([saveProfile(toStoredProfile(next)), Image.clearMemoryCache()]);
    } finally {
      photoRequest.current = null;
      setRemovingPhoto(false);
    }
  }, [commitUser, validateSession]);

  const clearSessionEndReason = useCallback(() => setSessionEndReason(null), []);

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      status,
      isLoading: status === 'restoring',
      sessionEndReason,
      clearSessionEndReason,
      signIn,
      logout,
      completeAccountDeletion,
      applyServerUser,
      removingPhoto,
      removePhoto,
      refreshUser,
    }),
    [user, status, sessionEndReason, clearSessionEndReason, signIn, logout, completeAccountDeletion, applyServerUser, removingPhoto, removePhoto, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

/** Home route for a role, used after sign-in and by the entry gate. */
export function homeRouteFor(role: string | undefined): '/dashboard' | '/admin-dashboard' | '/superadmin-dashboard' | null {
  switch (roleKey(role)) {
    case 'super admin':
      return '/superadmin-dashboard';
    case 'admin':
      return '/admin-dashboard';
    case 'user':
      return '/dashboard';
    default:
      return null;
  }
}
