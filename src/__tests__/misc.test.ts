import { activeTabFor } from '../components/AttendeeTabBar';
import { fetchAllPages } from '../services/api';
import { ApiError } from '../services/http';
import { describeLoginFailure } from '../utils/loginErrors';
import { initialsOf, roleKey } from '../utils/people';

jest.mock('expo-router', () => ({ usePathname: () => '/', useRouter: () => ({ replace: jest.fn() }) }));

describe('attendee tab highlight (UAT TC-26)', () => {
  it('highlights the tab that matches the current route', () => {
    expect(activeTabFor('/charts')).toBe('infographics');
    expect(activeTabFor('/dashboard')).toBe('home');
    expect(activeTabFor('/agenda')).toBe('agenda');
    expect(activeTabFor('/people')).toBe('people');
    expect(activeTabFor('/saved')).toBe('saved');
    expect(activeTabFor('/profile')).toBe('profile');
  });

  it('keeps Profile highlighted on its sub-screens and highlights nothing elsewhere', () => {
    expect(activeTabFor('/profile-edit')).toBe('profile');
    expect(activeTabFor('/change-password')).toBe('profile');
    expect(activeTabFor('/delete-account')).toBe('profile');
    expect(activeTabFor('/admin-dashboard')).toBeNull();
    expect(activeTabFor('/charts/')).toBe('infographics');
  });
});

describe('login failure handling (UAT TC-20 / TC-23)', () => {
  const failure = (status: number, code?: string, message = 'server text') =>
    new ApiError(message, { kind: status === 401 ? 'unauthorized' : status === 403 ? 'forbidden' : 'validation', status, code });

  it('routes unverified accounts to email verification', () => {
    expect(describeLoginFailure(failure(403, 'email_not_verified'))).toEqual({ kind: 'verify_email' });
  });

  it('explains pending and rejected registrations instead of reporting a server error', () => {
    const pending = describeLoginFailure(failure(403, 'pending_approval'));
    const rejected = describeLoginFailure(failure(403, 'registration_rejected'));
    expect(pending).toMatchObject({ kind: 'message', tone: 'info' });
    expect(rejected).toMatchObject({ kind: 'message', tone: 'warning' });
    expect(JSON.stringify(pending)).toMatch(/approval/);
    expect(JSON.stringify(rejected)).toMatch(/not approved/);
  });

  it('reports wrong credentials plainly', () => {
    expect(describeLoginFailure(failure(401))).toMatchObject({ kind: 'message', tone: 'error', text: 'Incorrect email or password.' });
  });
});

describe('role parsing', () => {
  it('accepts the API string and object forms', () => {
    expect(roleKey('User')).toBe('user');
    expect(roleKey({ id: 2, name: 'Admin' })).toBe('admin');
    expect(roleKey('Super Admin')).toBe('super admin');
    expect(roleKey(' super   admin ')).toBe('super admin');
  });

  it('grants nothing for unknown or missing roles', () => {
    expect(roleKey('root')).toBeNull();
    expect(roleKey(undefined)).toBeNull();
    expect(roleKey({})).toBeNull();
  });

  it('builds initials safely', () => {
    expect(initialsOf('Sarah Chen')).toBe('SC');
    expect(initialsOf('  madonna ')).toBe('M');
    expect(initialsOf('')).toBe('?');
    expect(initialsOf(null)).toBe('?');
  });
});

describe('fetchAllPages', () => {
  it('reads every page so long lists are not silently truncated', async () => {
    const pages: Record<number, number[]> = { 1: [1, 2], 2: [3, 4], 3: [5] };
    const fetchPage = jest.fn(async (page: number) => ({ data: pages[page], meta: { last_page: 3, total: 5 } }));
    const result = await fetchAllPages(fetchPage);
    expect(result.items).toEqual([1, 2, 3, 4, 5]);
    expect(result.total).toBe(5);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  it('stops on a single unpaginated response and on the page cap', async () => {
    const single = jest.fn(async () => ({ data: [1] }));
    expect((await fetchAllPages(single)).items).toEqual([1]);
    expect(single).toHaveBeenCalledTimes(1);

    const endless = jest.fn(async () => ({ data: [1], meta: { last_page: 999 } }));
    await fetchAllPages(endless, 4);
    expect(endless).toHaveBeenCalledTimes(4);
  });
});
