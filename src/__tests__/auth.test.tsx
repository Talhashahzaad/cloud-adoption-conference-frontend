import { Image } from 'expo-image';
import { useEffect } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import Avatar from '../components/ui/Avatar';
import { AuthProvider, mapApiUser, useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { ApiError, request } from '../services/http';
import { unregisterDeviceForUser } from '../services/pushNotifications';
import { clearSession, loadSession, saveProfile, saveSession } from '../services/sessionStorage';

jest.mock('expo-image', () => ({
  Image: Object.assign(() => null, { clearMemoryCache: jest.fn(async () => true), clearDiskCache: jest.fn(async () => true) }),
}));

jest.mock('../services/sessionStorage', () => ({
  loadSession: jest.fn(),
  saveSession: jest.fn(async () => undefined),
  saveProfile: jest.fn(async () => undefined),
  clearSession: jest.fn(async () => undefined),
  clearPushRegistration: jest.fn(async () => undefined),
}));

jest.mock('../services/pushNotifications', () => ({
  registerDeviceForUser: jest.fn(async () => undefined),
  unregisterDeviceForUser: jest.fn(async () => undefined),
  subscribeToFcmTokenRefresh: jest.fn(() => () => undefined),
}));

jest.mock('../services/api', () => {
  const actual = jest.requireActual('../services/api');
  return { ...actual, api: { ...actual.api, me: jest.fn(), removeProfilePhoto: jest.fn(), logout: jest.fn(async () => ({})) } };
});

const mockedLoad = loadSession as jest.Mock;
const mockedMe = api.me as jest.Mock;
const mockedLogout = api.logout as jest.Mock;
const mockedClear = clearSession as jest.Mock;
const mockedUnregister = unregisterDeviceForUser as jest.Mock;

type Auth = ReturnType<typeof useAuth>;
let auth: Auth;

/** Publishes the latest context value to the test after each commit. */
function Probe({ onValue }: { onValue: (value: Auth) => void }) {
  const value = useAuth();
  useEffect(() => {
    onValue(value);
  });
  return value.user ? <Avatar name={value.user.name} photoUrl={value.user.photo_url} /> : null;
}

async function mount(): Promise<ReactTestRenderer> {
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = create(
      <AuthProvider>
        <Probe
          onValue={(value) => {
            auth = value;
          }}
        />
      </AuthProvider>,
    );
  });
  return renderer;
}

const flush = () => act(async () => undefined);

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const apiUser = { id: 7, name: 'Test Attendee', email: 'a@example.test', role: { id: 3, name: 'User' }, registrations: [] };
const stored = { token: 'tok_valid', profile: { id: 7, name: 'Test Attendee', role: 'User' } };

beforeEach(() => {
  mockedLoad.mockReset();
  mockedMe.mockReset();
  mockedLogout.mockReset().mockResolvedValue({});
});

describe('session restoration (UAT TC-08)', () => {
  it('starts in a restoring state so sign-in is not shown prematurely', async () => {
    const pending = deferred<null>();
    mockedLoad.mockReturnValue(pending.promise);
    await mount();
    expect(auth.status).toBe('restoring');
    expect(auth.isLoading).toBe(true);
    await act(async () => pending.resolve(null));
    expect(auth.status).toBe('signedOut');
  });

  it('restores a stored session and confirms it with GET /me', async () => {
    mockedLoad.mockResolvedValue(stored);
    mockedMe.mockResolvedValue({ success: true, data: apiUser });
    await mount();
    await flush();
    expect(auth.status).toBe('signedIn');
    expect(auth.user?.token).toBe('tok_valid');
    expect(auth.user?.email).toBe('a@example.test');
    expect(mockedMe).toHaveBeenCalledWith('tok_valid', { silent: true });
  });

  it('ends the session when the server says the token is invalid', async () => {
    mockedLoad.mockResolvedValue(stored);
    mockedMe.mockRejectedValue(new ApiError('Unauthenticated.', { kind: 'unauthorized', status: 401 }));
    await mount();
    await flush();
    expect(auth.status).toBe('signedOut');
    expect(auth.user).toBeNull();
    expect(auth.sessionEndReason).toBe('expired');
    expect(mockedClear).toHaveBeenCalled();
  });

  it('keeps the user signed in through a network failure', async () => {
    mockedLoad.mockResolvedValue(stored);
    mockedMe.mockRejectedValue(new ApiError('offline', { kind: 'network' }));
    await mount();
    await flush();
    expect(auth.status).toBe('signedIn');
    expect(auth.user?.token).toBe('tok_valid');
    expect(mockedClear).not.toHaveBeenCalled();
  });

  it('keeps the user signed in through a server error', async () => {
    mockedLoad.mockResolvedValue(stored);
    mockedMe.mockRejectedValue(new ApiError('boom', { kind: 'server', status: 503 }));
    await mount();
    await flush();
    expect(auth.status).toBe('signedIn');
    expect(mockedClear).not.toHaveBeenCalled();
  });

  it('does not let a slow /me response restore a session after logout', async () => {
    const slow = deferred<{ success: boolean; data: typeof apiUser }>();
    mockedLoad.mockResolvedValue(stored);
    mockedMe.mockReturnValue(slow.promise);
    await mount();
    await flush();
    expect(auth.status).toBe('signedIn');

    await act(async () => {
      await auth.logout();
    });
    expect(auth.status).toBe('signedOut');

    await act(async () => slow.resolve({ success: true, data: apiUser }));
    expect(auth.status).toBe('signedOut');
    expect(auth.user).toBeNull();
  });
});

describe('sign-in, sign-out and expiry', () => {
  it('signs in, persists the session and exposes the role as a string', async () => {
    mockedLoad.mockResolvedValue(null);
    await mount();
    await act(async () => {
      await auth.signIn('tok_new', { ...apiUser, role: { id: 1, name: 'Super Admin' } });
    });
    expect(auth.status).toBe('signedIn');
    expect(auth.user?.role).toBe('Super Admin');
    expect(saveSession).toHaveBeenCalledWith(expect.objectContaining({ token: 'tok_new' }));
    // The persisted profile must not duplicate the token.
    const profile = (saveSession as jest.Mock).mock.calls[0][0].profile;
    expect(JSON.stringify(profile)).not.toContain('tok_new');
  });

  it('logs out in a safe order and clears local data even if the server call fails', async () => {
    mockedLoad.mockResolvedValue(stored);
    mockedMe.mockResolvedValue({ success: true, data: apiUser });
    mockedLogout.mockRejectedValue(new ApiError('offline', { kind: 'network' }));
    await mount();
    await flush();

    await act(async () => {
      await auth.logout();
    });
    expect(auth.status).toBe('signedOut');
    expect(mockedUnregister).toHaveBeenCalledWith('tok_valid');
    expect(mockedLogout).toHaveBeenCalledWith('tok_valid');
    // Device token removal needs the session token, so it must run before the token is revoked.
    expect(mockedUnregister.mock.invocationCallOrder[0]).toBeLessThan(mockedLogout.mock.invocationCallOrder[0]);
    expect(mockedClear).toHaveBeenCalled();
  });

  it('signs out when any authenticated request returns 401 for the current token', async () => {
    mockedLoad.mockResolvedValue(stored);
    mockedMe.mockResolvedValue({ success: true, data: apiUser });
    await mount();
    await flush();

    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async () => ({
      ok: false,
      status: 401,
      headers: { get: () => null },
      text: async () => JSON.stringify({ message: 'Unauthenticated.' }),
    }));
    await act(async () => {
      await request('/bookmarks', { token: 'tok_valid' }).catch(() => undefined);
    });
    expect(auth.status).toBe('signedOut');
    expect(auth.sessionEndReason).toBe('expired');
  });

  it('ignores a 401 that belongs to an older token', async () => {
    mockedLoad.mockResolvedValue(stored);
    mockedMe.mockResolvedValue({ success: true, data: apiUser });
    await mount();
    await flush();

    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async () => ({
      ok: false,
      status: 401,
      headers: { get: () => null },
      text: async () => '{}',
    }));
    await act(async () => {
      await request('/bookmarks', { token: 'tok_from_previous_session' }).catch(() => undefined);
    });
    expect(auth.status).toBe('signedIn');
  });

  it('clears everything after a confirmed account deletion', async () => {
    mockedLoad.mockResolvedValue(stored);
    mockedMe.mockResolvedValue({ success: true, data: apiUser });
    await mount();
    await flush();
    await act(async () => {
      await auth.completeAccountDeletion(stored.token);
    });
    expect(auth.status).toBe('signedOut');
    expect(auth.sessionEndReason).toBe('deleted');
    expect(mockedClear).toHaveBeenCalled();
    // The server already revoked the token; no logout call is made with it.
    expect(mockedLogout).not.toHaveBeenCalled();
  });
});

describe('mapApiUser', () => {
  it('drops the previous notification audience for inactive or rejected registrations', () => {
    const previous = mapApiUser({ ...apiUser, registrations: [{ conference_id: 7, approval_status: 'approved' }] }, 'fixture');
    expect(mapApiUser({ id: 7 }, 'fixture', previous).conference_id).toBe(7);
    expect(mapApiUser(apiUser, 'fixture', previous).conference_id).toBeUndefined();
    expect(mapApiUser({ ...apiUser, registrations: [{ conference_id: 7, approval_status: 'rejected' }] }, 'fixture', previous).conference_id).toBeUndefined();
  });

  it('uses the approved registration for conference details', () => {
    const user = mapApiUser(
      {
        ...apiUser,
        registrations: [
          { id: 1, conference_id: 10, approval_status: 'rejected', ticket_reference: 'OLD', conference: { id: 10, title: 'Old' } },
          { id: 2, conference_id: 11, approval_status: 'approved', ticket_reference: 'NEW', conference: { id: 11, title: 'Current' } },
        ],
      },
      'tok',
    );
    expect(user.conference_id).toBe(11);
    expect(user.conference_title).toBe('Current');
    expect(user.ticket_reference).toBe('NEW');
  });

  it('never invents values the API did not send', () => {
    const user = mapApiUser({ id: 1, role: 'User' }, 'tok');
    expect(user.name).toBeUndefined();
    expect(user.conference_id).toBeUndefined();
    expect(user.photo_url).toBeNull();
  });
});

it('ignores late profile and deletion responses from another session', async () => {
  mockedLoad.mockResolvedValue(null);
  await mount();
  await act(async () => {
    await auth.signIn('new-session', apiUser);
    await auth.applyServerUser('old-session', { ...apiUser, name: 'Previous account' });
    await auth.completeAccountDeletion('old-session');
  });
  expect(auth.user?.name).toBe(apiUser.name);
  expect(auth.status).toBe('signedIn');
});

it('clears local credentials before a delayed logout and preserves a new login', async () => {
  mockedLoad.mockResolvedValue(null);
  const delayed = deferred<void>();
  mockedUnregister.mockReturnValueOnce(delayed.promise);
  await mount();
  await act(async () => { await auth.signIn('first', apiUser); });
  let logout!: Promise<void>;
  await act(async () => { logout = auth.logout(); });
  expect(mockedClear).toHaveBeenCalledTimes(1);
  await act(async () => {
    await auth.signIn('second', apiUser);
    delayed.resolve();
    await logout;
  });
  expect(mockedClear).toHaveBeenCalledTimes(1);
  expect(auth.user?.token).toBe('second');
});

describe('attendee photo removal', () => {
  const withPhoto = { ...apiUser, photo_url: 'https://api.lifesciencesdreamin.com/api/profile/photo' };
  const remove = api.removeProfilePhoto as jest.Mock;

  beforeEach(() => {
    mockedLoad.mockResolvedValue(null);
    remove.mockReset();
  });

  async function signedIn() {
    const view = await mount();
    await act(async () => { await auth.signIn('current', withPhoto); });
    jest.clearAllMocks();
    return view;
  }

  it('submits once, persists the partial result, clears image cache and renders initials despite a stale refresh', async () => {
    const view = await signedIn();
    const slow = deferred<unknown>();
    mockedMe.mockReturnValueOnce(slow.promise);
    const pending = deferred<{ photo_url: null }>();
    remove.mockReturnValueOnce(pending.promise);
    let completion!: Promise<void>;
    await act(async () => {
      void auth.refreshUser();
      completion = auth.removePhoto('current');
      await auth.removePhoto('current');
    });
    expect(auth.removingPhoto).toBe(true);
    expect(auth.user?.photo_url).toBe(withPhoto.photo_url);
    expect(remove).toHaveBeenCalledTimes(1);
    await act(async () => {
      pending.resolve({ photo_url: null });
      await completion;
      slow.resolve({ data: withPhoto });
    });
    expect(auth.removingPhoto).toBe(false);
    expect(auth.user).toMatchObject({ name: apiUser.name, photo_url: null, photoVersion: 1 });
    expect(saveProfile).toHaveBeenCalledWith(expect.objectContaining({ photo_url: null }));
    expect(Image.clearMemoryCache).toHaveBeenCalledTimes(1);
    expect(view.root.findAllByProps({ accessibilityLabel: 'Test Attendee initials' }).length).toBeGreaterThan(0);
  });

  it('keeps the photo and permits retry when removal and reconciliation fail', async () => {
    await signedIn();
    remove.mockRejectedValueOnce(new Error('offline'));
    mockedMe.mockRejectedValueOnce(new Error('offline'));
    await act(async () => { await expect(auth.removePhoto('current')).rejects.toThrow('offline'); });
    expect(auth.user?.photo_url).toBe(withPhoto.photo_url);
    expect(auth.removingPhoto).toBe(false);
    expect(Image.clearMemoryCache).not.toHaveBeenCalled();
    remove.mockResolvedValueOnce({ photo_url: null });
    await act(async () => { await auth.removePhoto('current'); });
    expect(auth.user?.photo_url).toBeNull();
  });

  it('does not mistake a hidden photo for a successful delete during an outage', async () => {
    await signedIn();
    const error = new ApiError('Unavailable', { kind: 'server', status: 503 });
    remove.mockRejectedValueOnce(error);
    await act(async () => { await expect(auth.removePhoto('current')).rejects.toBe(error); });
    expect(mockedMe).not.toHaveBeenCalled();
    expect(auth.user?.photo_url).toBe(withPhoto.photo_url);
  });

  it('refreshes after a timeout without treating null as proof of deletion', async () => {
    await signedIn();
    remove.mockRejectedValueOnce(new Error('timeout'));
    mockedMe.mockResolvedValueOnce({ data: { ...apiUser, photo_url: null } });
    await act(async () => { await expect(auth.removePhoto('current')).rejects.toThrow('timeout'); });
    expect(mockedMe).toHaveBeenCalledWith('current', { silent: true });
    expect(auth.user?.photo_url).toBeNull();
    expect(Image.clearMemoryCache).toHaveBeenCalledTimes(1);
  });
});
