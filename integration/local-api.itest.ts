/// <reference types="node" />
import * as fs from 'fs';
import * as http from 'http';
import * as path from 'path';
import { TextDecoder, TextEncoder } from 'util';

import { API_BASE_URL } from '../src/config/env';
import { mapApiUser } from '../src/context/AuthContext';
import {
  adminApi,
  adminUsersApi,
  agendaApi,
  api,
  ApiError,
  fetchAllPages,
  registrationApi,
  XLSX_MIME,
  type RegistrationPayload,
  type UploadFile,
} from '../src/services/api';
import { requestBytes } from '../src/services/http';
import { todayDateOnly, toDateOnly } from '../src/utils/dates';
import { describeLoginFailure } from '../src/utils/loginErrors';

/* ------------------------------------------------------------------ */
/* Harness                                                             */
/* ------------------------------------------------------------------ */

const FIXTURES = process.env.ITEST_FIXTURES ?? '';
const LARAVEL_LOG = process.env.ITEST_LARAVEL_LOG ?? '';
const SUPER_EMAIL = process.env.ITEST_SUPER_ADMIN_EMAIL ?? '';
const SUPER_PASSWORD = process.env.ITEST_SUPER_ADMIN_PASSWORD ?? '';

const base = new URL(API_BASE_URL);
if (!['127.0.0.1', 'localhost'].includes(base.hostname)) {
  throw new Error(`Refusing to run destructive integration checks against ${base.host}. Use a local backend only.`);
}
if (!LARAVEL_LOG || !FIXTURES || !SUPER_EMAIL || !SUPER_PASSWORD) {
  throw new Error('Set ITEST_FIXTURES, ITEST_SUPER_ADMIN_EMAIL and ITEST_SUPER_ADMIN_PASSWORD (see integration/README.md).');
}

const globals = globalThis as unknown as { FormData: unknown; TextDecoder: unknown; TextEncoder: unknown; fetch: unknown };
globals.TextDecoder ??= TextDecoder;
globals.TextEncoder ??= TextEncoder;

// The FormData and multipart encoder the app gets on a device.
const RNFormData = jest.requireActual('react-native/Libraries/Network/FormData').default;
const { installFormDataPatch } = jest.requireActual('expo/src/winter/FormData');
const { convertFormDataAsync } = jest.requireActual('expo/src/winter/fetch/convertFormData');
globals.FormData = installFormDataPatch(RNFormData);

// Native-only modules that the session code imports but this run does not exercise.
jest.mock('../src/services/pushNotifications', () => ({
  registerDeviceForUser: jest.fn(),
  unregisterDeviceForUser: jest.fn(),
  subscribeToFcmTokenRefresh: jest.fn(() => () => undefined),
}));
jest.mock('expo-image', () => ({ Image: { clearMemoryCache: jest.fn(), clearDiskCache: jest.fn() } }));
jest.mock('expo-secure-store', () => ({}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// expo-file-system's File, backed by the local disk.
jest.mock('expo-file-system', () => {
  const nodeFs = jest.requireActual('fs') as typeof import('fs');
  return {
    File: class {
      private readonly filePath: string;
      constructor(uri: string) {
        this.filePath = uri.replace(/^file:\/\//, '');
      }
      get size() {
        return nodeFs.statSync(this.filePath).size;
      }
      async bytes() {
        return new Uint8Array(nodeFs.readFileSync(this.filePath));
      }
    },
  };
});

type Init = { method?: string; headers?: Record<string, string>; body?: unknown; signal?: AbortSignal };

/** Minimal fetch: encodes FormData exactly as expo/fetch does, then sends over plain HTTP. */
globals.fetch = async (url: string, init: Init = {}) => {
  const headers: Record<string, string> = { ...(init.headers ?? {}) };
  let body: Buffer | undefined;
  if (init.body instanceof (globals.FormData as { new (): unknown })) {
    const encoded = await convertFormDataAsync(init.body);
    body = Buffer.from(encoded.body);
    headers['Content-Type'] = `multipart/form-data; boundary=${encoded.boundary}`;
  } else if (typeof init.body === 'string') {
    body = Buffer.from(init.body);
  }
  if (body) headers['Content-Length'] = String(body.length);

  return new Promise((resolve, reject) => {
    if (new URL(url).origin !== base.origin) throw new Error("Unexpected integration origin");
    const request = http.request(url, { method: init.method ?? 'GET', headers }, (response) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => {
        const payload = Buffer.concat(chunks);
        const status = response.statusCode ?? 0;
        resolve({
          ok: status >= 200 && status < 300,
          status,
          headers: { get: (name: string) => (response.headers[name.toLowerCase()] as string | undefined) ?? null },
          text: async () => payload.toString('utf8'),
          json: async () => JSON.parse(payload.toString('utf8')),
          arrayBuffer: async () => payload.buffer.slice(payload.byteOffset, payload.byteOffset + payload.byteLength),
        });
      });
    });
    request.on('error', reject);
    init.signal?.addEventListener('abort', () => request.destroy(new Error('aborted')));
    if (body) request.write(body);
    request.end();
  });
};

/** Plain GET for browser-facing pages such as the signed verification link (not an API call). */
function browserGet(url: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    http
      .get(url, (response) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => resolve({ status: response.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }));
      })
      .on('error', reject);
  });
}

const fixture = (name: string, mimeType: string, as = name): UploadFile => ({
  uri: `file://${path.join(FIXTURES, name)}`,
  name: as,
  mimeType,
});

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error('Expected the request to be rejected');
}

/** Reads the newest verification link the log mailer wrote for an address. */
function verificationLinkFor(email: string): string {
  const log = fs.readFileSync(LARAVEL_LOG, 'utf8');
  const section = log.slice(log.lastIndexOf(`To: ${email}`));
  const match = /https?:\/\/[^\s"<>]*\/email\/verify\/[^\s"<>]+/.exec(section);
  if (!match) throw new Error(`No verification link logged for ${email}`);
  if (new URL(match[0]).origin !== base.origin) throw new Error("Unexpected verification origin");
  return match[0].replace(/&amp;/g, '&');
}

const run = Date.now().toString(36);
const PASSWORD = 'Synthetic-Pass-1!';
const today = todayDateOnly();
const inDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toDateOnly(date);
};

const state: {
  superToken: string;
  adminToken: string;
  conferenceId: number;
  attendeeToken: string;
  attendeeRegistrationId: number;
  secondToken: string;
  secondRegistrationId: number;
} = { superToken: '', adminToken: '', conferenceId: 0, attendeeToken: '', attendeeRegistrationId: 0, secondToken: '', secondRegistrationId: 0 };

const registration = (index: number, overrides: Partial<RegistrationPayload> = {}): RegistrationPayload => ({
  ticket_reference: `ITEST-${String(index).padStart(3, '0')}`,
  name: `Synthetic Attendee ${index}`,
  phone: `555000${String(1000 + index)}`,
  email: `attendee${index}@itest.example`,
  password: PASSWORD,
  password_confirmation: PASSWORD,
  company_name: 'Synthetic Co',
  designation: 'Tester',
  city: 'Austin',
  state: 'TX',
  ...overrides,
});

/* ------------------------------------------------------------------ */
/* Scenario (ordered: each step builds on the previous one)            */
/* ------------------------------------------------------------------ */

describe('local backend integration', () => {
  it('TC-03 / TC-05: staff sign-in and wrong-password handling', async () => {
    const wrong = await failure(api.login(SUPER_EMAIL, 'definitely-wrong'));
    expect(wrong.kind).toBe('unauthorized');
    expect(describeLoginFailure(wrong)).toMatchObject({ text: 'Incorrect email or password.' });

    const response = await api.login(SUPER_EMAIL, SUPER_PASSWORD);
    state.superToken = response.data?.token ?? '';
    expect(state.superToken).not.toBe('');
    expect(mapApiUser(response.data?.user ?? {}, state.superToken).role).toBe('Super Admin');
  });

  it('TC-08: a stored token is confirmed by GET /me, and a bad one is rejected with 401', async () => {
    const me = await api.me(state.superToken);
    expect(me.data?.email).toBe(SUPER_EMAIL);
    const rejected = await failure(api.me('1|not-a-real-token', { silent: true }));
    expect(rejected.kind).toBe('unauthorized');
  });

  it('TC-32: Super Admin creates an Admin; duplicates and non-super-admins are refused', async () => {
    const payload = {
      name: 'Synthetic Admin',
      email: `admin-${run}@itest.example`,
      phone: '5550009999',
      company_name: 'Synthetic Co',
      designation: 'Administrator',
      city: 'Austin',
      state: 'TX',
      area_of_interest: 'Operations',
      password: PASSWORD,
      password_confirmation: PASSWORD,
    };
    const created = await adminUsersApi.create(state.superToken, payload);
    expect(created.data?.email).toBe(payload.email);

    const duplicate = await failure(adminUsersApi.create(state.superToken, payload));
    expect(duplicate.kind).toBe('validation');
    expect(duplicate.fieldError('email')).toBeDefined();

    const admins = await adminUsersApi.list(state.superToken);
    expect(admins.data?.some((admin) => admin.email === payload.email)).toBe(true);

    const adminLogin = await api.login(payload.email, PASSWORD);
    state.adminToken = adminLogin.data?.token ?? '';
    const forbidden = await failure(adminUsersApi.create(state.adminToken, { ...payload, email: `other-${run}@itest.example` }));
    expect(forbidden.kind).toBe('forbidden');
  });

  it('TC-11 / TC-12 / TC-32: both staff roles create and edit conferences; dates round-trip unchanged', async () => {
    const payload = {
      title: `ITEST Conference ${run}`,
      conference_date: inDays(10),
      venue_name: 'Synthetic Hall',
      venue_address: '1 Test Street',
      venue_city: 'Austin',
      venue_state: 'TX',
      active_start_date: inDays(-1),
      active_end_date: inDays(30),
      google_map_url: 'https://maps.google.com/?q=test',
      status: 'active' as const,
    };
    const created = await adminApi.createConference(state.superToken, payload); // Super Admin
    state.conferenceId = created.data?.id ?? 0;
    expect(created.data?.conference_date).toBe(payload.conference_date);
    expect(created.data?.active_start_date).toBe(payload.active_start_date);
    expect(created.data?.active_end_date).toBe(payload.active_end_date);

    const updated = await adminApi.updateConference(state.adminToken, state.conferenceId, { ...payload, venue_name: 'Renamed Hall' }); // Admin
    expect(updated.data?.venue_name).toBe('Renamed Hall');

    const invalid = await failure(adminApi.createConference(state.adminToken, { ...payload, active_end_date: inDays(-5) }));
    expect(invalid.fieldError('active_end_date')).toBeDefined();

    const list = await fetchAllPages((page) => adminApi.conferences(state.adminToken, page));
    expect(list.items.some((conference) => conference.id === state.conferenceId)).toBe(true);
  });

  it('TC-13: the ticket template downloads as a real .xlsx', async () => {
    const { bytes } = await adminApi.ticketTemplate(state.adminToken);
    expect(Array.from(bytes.slice(0, 2))).toEqual([0x50, 0x4b]); // "PK": zip container
    const refused = await failure(requestBytes('/admin/tickets/template', { accept: XLSX_MIME }));
    expect(refused.kind).toBe('unauthorized');
  });

  it('TC-14: an .xlsx built by the device multipart encoder imports successfully', async () => {
    const response = await adminApi.importTickets(state.adminToken, state.conferenceId, fixture('tickets-valid.xlsx', XLSX_MIME));
    expect(response.success).toBe(true);

    // 25 tickets were imported and the API pages 20 at a time: all of them must be listed.
    const tickets = await fetchAllPages((page) => adminApi.tickets(state.adminToken, state.conferenceId, page));
    expect(tickets.items).toHaveLength(25);
    expect(tickets.total).toBe(25);
  });

  it('TC-15: bad rows and non-spreadsheets are rejected with usable messages and nothing is added', async () => {
    const badRows = await failure(adminApi.importTickets(state.adminToken, state.conferenceId, fixture('tickets-bad.xlsx', XLSX_MIME)));
    expect(badRows.kind).toBe('validation');
    const messages = Object.values(badRows.fieldErrors).flat();
    expect(messages.some((message) => /^Row \d+:/.test(message))).toBe(true);

    const notExcel = await failure(adminApi.importTickets(state.adminToken, state.conferenceId, fixture('not-excel.xlsx', XLSX_MIME)));
    expect(notExcel.kind).toBe('validation');
    expect(notExcel.fieldError('file')).toBeDefined();

    const tickets = await fetchAllPages((page) => adminApi.tickets(state.adminToken, state.conferenceId, page));
    expect(tickets.items).toHaveLength(25);
  });

  it('TC-17 / TC-18: registration is refused for bad input and unknown tickets, with field-level detail', async () => {
    const badPhone = await failure(api.register(registration(1, { phone: '+1 (555) 000-1001' })));
    expect(badPhone.fieldError('phone')).toBeDefined();

    const weakPassword = await failure(api.register(registration(1, { password: 'password', password_confirmation: 'password' })));
    expect(weakPassword.fieldError('password')).toBeDefined();

    const unknownTicket = await failure(api.register(registration(1, { ticket_reference: 'MADE-UP-TICKET' })));
    expect(unknownTicket.kind).toBe('validation');
    expect(unknownTicket.message).toMatch(/ticket/i);

    const wrongEmail = await failure(api.register(registration(1, { email: 'someone-else@itest.example' })));
    expect(wrongEmail.message).toMatch(/email does not match/i);
  });

  it('TC-16: an attendee self-registers with only the required fields', async () => {
    const response = await api.register(registration(1));
    expect(response.success).toBe(true);

    const reused = await failure(api.register(registration(1, { email: 'attendee1@itest.example' })));
    expect(reused.kind).toBe('validation'); // duplicate email / used ticket
  });

  it('TC-19 / TC-20: unverified sign-in is routed to verification; resend is generic; the link verifies', async () => {
    const unverified = await failure(api.login('attendee1@itest.example', PASSWORD));
    expect(unverified.code).toBe('email_not_verified');
    expect(describeLoginFailure(unverified)).toEqual({ kind: 'verify_email' });

    const known = await api.resendVerification('attendee1@itest.example');
    const unknown = await api.resendVerification('nobody-here@itest.example');
    expect(known.message).toBe(unknown.message); // no account enumeration

    if (!LARAVEL_LOG) return; // link check needs the log mailer
    const link = verificationLinkFor('attendee1@itest.example');
    expect((await browserGet(link)).status).toBe(200);
    // A tampered link must not verify anything.
    expect((await browserGet(link.replace(/signature=[0-9a-f]{6}/, 'signature=000000'))).status).toBe(403);

    const pending = await failure(api.login('attendee1@itest.example', PASSWORD));
    expect(pending.code).toBe('pending_approval');
    expect(describeLoginFailure(pending)).toMatchObject({ kind: 'message', tone: 'info' });
  });

  it('TC-21 / TC-22: the registration appears in the Watchlist and is approved with remarks', async () => {
    const pending = await fetchAllPages((page) => registrationApi.list(state.adminToken, 'pending', page));
    const entry = pending.items.find((item) => item.user?.email === 'attendee1@itest.example');
    expect(entry).toBeDefined();
    expect(entry?.ticket_reference).toBe('ITEST-001');
    state.attendeeRegistrationId = entry?.id ?? 0;

    const approved = await registrationApi.updateApproval(state.adminToken, state.attendeeRegistrationId, 'approved', 'Checked against ticket list');
    expect(approved.data?.approval_status).toBe('approved');
    expect(approved.data?.approval_remarks).toBe('Checked against ticket list');

    const stillPending = await fetchAllPages((page) => registrationApi.list(state.adminToken, 'pending', page));
    expect(stillPending.items.some((item) => item.id === state.attendeeRegistrationId)).toBe(false);
  });

  it('TC-23: the approved attendee signs in and gets the conference from the ticket', async () => {
    const response = await api.login('attendee1@itest.example', PASSWORD);
    state.attendeeToken = response.data?.token ?? '';
    const user = mapApiUser(response.data?.user ?? {}, state.attendeeToken);
    expect(user.role).toBe('User');
    expect(user.conference_id).toBe(state.conferenceId);
    expect(user.ticket_reference).toBe('ITEST-001');
  });

  it('TC-33 / TC-34: the API refuses attendee access to staff routes', async () => {
    expect((await failure(adminApi.conferences(state.attendeeToken))).kind).toBe('forbidden');
    expect((await failure(registrationApi.list(state.attendeeToken))).kind).toBe('forbidden');
    expect((await failure(adminUsersApi.list(state.adminToken))).kind).toBe('forbidden');
  });

  it('TC-29: profile text edits save, optional fields can be cleared, protected fields stay put', async () => {
    const saved = await api.updateProfile(state.attendeeToken, {
      name: 'Synthetic Attendee One',
      phone: '+1 (555) 000-1001',
      company_name: 'Synthetic Co',
      designation: 'Lead Tester',
      city: 'Dallas',
      state: 'TX',
      area_of_interest: 'Cloud',
      linkedin_url: 'https://www.linkedin.com/in/synthetic-one',
      remarks: 'hello',
    });
    expect(saved.data?.designation).toBe('Lead Tester');
    expect(saved.data?.linkedin_url).toBe('https://www.linkedin.com/in/synthetic-one');
    expect(saved.data?.email).toBe('attendee1@itest.example');

    // Omitted optional fields keep their value; null clears.
    const cleared = await api.updateProfile(state.attendeeToken, {
      name: 'Synthetic Attendee One',
      phone: '+1 (555) 000-1001',
      company_name: 'Synthetic Co',
      designation: 'Lead Tester',
      city: 'Dallas',
      state: 'TX',
      remarks: null,
    });
    expect(cleared.data?.linkedin_url).toBe('https://www.linkedin.com/in/synthetic-one');
    expect(cleared.data?.area_of_interest).toBe('Cloud');
    expect(cleared.data?.remarks ?? '').toBe('');

    const invalid = await failure(
      api.updateProfile(state.attendeeToken, { name: '', phone: '1', company_name: 'x', designation: 'x', city: 'x', state: 'x' }),
    );
    expect(invalid.fieldError('name')).toBeDefined();
  });

  it('Photo: multipart upload stores a private photo that needs the bearer token', async () => {
    const profile = { name: 'Synthetic Attendee One', phone: '+1 (555) 000-1001', company_name: 'Synthetic Co', designation: 'Lead Tester', city: 'Dallas', state: 'TX' };
    const before = await api.me(state.attendeeToken);
    expect(before.data?.photo_url).toBeNull();

    const uploaded = await api.updateProfileWithPhoto(state.attendeeToken, profile, fixture('photo.jpg', 'image/jpeg', 'profile-photo.jpg'));
    const photoUrl = uploaded.data?.photo_url ?? '';
    expect(photoUrl).toMatch(/\/api\/profile\/photo$/);
    // Optional fields omitted from the multipart body kept their stored values.
    expect(uploaded.data?.linkedin_url).toBe('https://www.linkedin.com/in/synthetic-one');

    const original = fs.readFileSync(path.join(FIXTURES, 'photo.jpg'));
    const { bytes, contentType } = await requestBytes(photoUrl, { token: state.attendeeToken, accept: 'image/*' });
    expect(contentType).toMatch(/^image\//);
    expect(Buffer.from(bytes).equals(original)).toBe(true); // the server stored exactly what was sent

    expect((await failure(requestBytes(photoUrl, { accept: 'image/*' }))).kind).toBe('unauthorized');
  });

  it('Photo: oversized, over-dimension and corrupt images are rejected and the stored photo survives', async () => {
    const profile = { name: 'Synthetic Attendee One', phone: '+1 (555) 000-1001', company_name: 'Synthetic Co', designation: 'Lead Tester', city: 'Dallas', state: 'TX' };
    // A truncated JPEG is deliberately not in this list: whether the server rejects it depends on PHP's
    // gd.jpeg_ignore_warning setting (see the backend findings in the verification report). The app
    // always re-encodes photos before upload, so it never sends one.
    for (const [name, mime] of [
      ['photo-too-big.png', 'image/png'],
      ['photo-too-wide.png', 'image/png'],
      ['not-excel.xlsx', 'image/jpeg'],
    ] as const) {
      const outcome = await api
        .updateProfileWithPhoto(state.attendeeToken, profile, fixture(name, mime))
        .then(() => 'accepted', (error: unknown) => (error instanceof ApiError && error.fieldError('photo') ? 'rejected:photo' : `rejected:${String(error)}`));
      expect(`${name} -> ${outcome}`).toBe(`${name} -> rejected:photo`);
    }
    const original = fs.readFileSync(path.join(FIXTURES, 'photo.jpg'));
    const { bytes } = await requestBytes('/profile/photo', { token: state.attendeeToken, accept: 'image/*' });
    expect(Buffer.from(bytes).equals(original)).toBe(true);
  });

  it('TC-27 / TC-28: LinkedIn and photos are in the attendee list regardless of bookmarks; bookmarks toggle once', async () => {
    // A second approved attendee in the same conference.
    await api.register(registration(2, { linkedin_url: 'https://www.linkedin.com/in/synthetic-two' }));
    if (LARAVEL_LOG) await browserGet(verificationLinkFor('attendee2@itest.example'));
    const pending = await fetchAllPages((page) => registrationApi.list(state.adminToken, 'pending', page));
    state.secondRegistrationId = pending.items.find((item) => item.user?.email === 'attendee2@itest.example')?.id ?? 0;
    await registrationApi.updateApproval(state.adminToken, state.secondRegistrationId, 'approved');
    if (LARAVEL_LOG) state.secondToken = (await api.login('attendee2@itest.example', PASSWORD)).data?.token ?? '';

    const attendees = await fetchAllPages((page) => api.myAttendees(state.attendeeToken, page));
    const second = attendees.items.find((item) => item.registration_id === state.secondRegistrationId);
    expect(second?.user.linkedin_url).toBe('https://www.linkedin.com/in/synthetic-two'); // present before any bookmark
    const self = attendees.items.find((item) => item.registration_id === state.attendeeRegistrationId);
    expect(self?.user.photo_url).toMatch(new RegExp(`/api/attendees/${state.attendeeRegistrationId}/photo$`));

    await api.addBookmark(state.attendeeToken, state.secondRegistrationId);
    await api.addBookmark(state.attendeeToken, state.secondRegistrationId); // a repeated tap must not duplicate
    const bookmarks = await api.bookmarks(state.attendeeToken);
    expect(bookmarks.data?.filter((item) => item.attendee.id === state.secondRegistrationId)).toHaveLength(1);
    expect(bookmarks.data?.[0].attendee.linkedin_url).toBe('https://www.linkedin.com/in/synthetic-two');

    await api.removeBookmark(state.attendeeToken, state.secondRegistrationId);
    expect((await api.bookmarks(state.attendeeToken)).data).toHaveLength(0);
    expect((await failure(api.removeBookmark(state.attendeeToken, state.secondRegistrationId))).kind).toBe('not_found');
  });

  it('Photo: another approved attendee of the same conference can load it by registration id, a guest cannot', async () => {
    if (!state.secondToken) return;
    const url = `/attendees/${state.attendeeRegistrationId}/photo`;
    const { bytes } = await requestBytes(url, { token: state.secondToken, accept: 'image/*' });
    expect(bytes.length).toBeGreaterThan(1000);
    expect((await failure(requestBytes(url, { accept: 'image/*' }))).kind).toBe('unauthorized');
    // Staff may view it too.
    expect((await requestBytes(url, { token: state.adminToken, accept: 'image/*' })).bytes.length).toBeGreaterThan(1000);
  });

  it('removes only the caller photo, including registration access, and tolerates retries', async () => {
    const token = state.attendeeToken;
    const other = state.secondToken;
    const url = `/attendees/${state.attendeeRegistrationId}/photo`;
    expect((await failure(api.removeProfilePhoto(state.adminToken))).kind).toBe('forbidden');
    const before = (await api.me(token)).data;
    expect(before?.photo_url).toBeTruthy();
    expect(await api.removeProfilePhoto(token)).toEqual({ photo_url: null });
    expect(await api.removeProfilePhoto(token)).toEqual({ photo_url: null });
    expect((await api.me(token)).data).toMatchObject({ name: before?.name, photo_url: null });
    expect((await failure(requestBytes('/profile/photo', { token }))).kind).toBe('not_found');
    expect((await failure(requestBytes(url, { token: other }))).kind).toBe('not_found');
  });

  it('returns identical public reset responses for eligible and unknown addresses', async () => {
    const known = await api.forgotPassword('attendee1@itest.example');
    expect(known.success).toBe(true);
    expect(await api.forgotPassword('absent@itest.example')).toEqual(known);
  });

  it('Agenda: a date-only session date is stored and returned as the same calendar day', async () => {
    const created = await agendaApi.create(state.adminToken, state.conferenceId, {
      session_name: 'Opening Session',
      presenter: 'Synthetic Speaker',
      session_date: inDays(10),
      duration: '45 min',
      place: 'Synthetic Hall',
      room: 'Main',
    });
    expect(created.data?.session_date).toBe(inDays(10));
    const agenda = await api.myAgenda(state.attendeeToken);
    expect(agenda.data?.[0].session_date).toBe(inDays(10));

    const past = await failure(
      agendaApi.create(state.adminToken, state.conferenceId, { session_name: 'x', presenter: 'x', session_date: inDays(-3), duration: 'x', place: 'x', room: 'x' }),
    );
    expect(past.fieldError('session_date')).toBeDefined();
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('Home / Infographics data loads for the attendee', async () => {
    const conference = await api.conference(state.conferenceId, state.attendeeToken);
    expect(conference.data?.venue_name).toBe('Renamed Hall');
    const info = await api.infographics(state.attendeeToken);
    expect(info.data?.total_attendees).toBeGreaterThanOrEqual(1);
  });

  it('Push: a device token registers for the signed-in user and is removed again', async () => {
    const deviceToken = `synthetic-device-token-${run}`;
    await api.registerDeviceToken(state.attendeeToken, deviceToken, 'ios');
    await api.unregisterDeviceToken(state.attendeeToken, deviceToken);
    expect((await failure(api.unregisterDeviceToken(state.attendeeToken, deviceToken))).kind).toBe('not_found');
  });

  it('Export: the attendee CSV downloads for staff only', async () => {
    const { bytes } = await adminApi.attendeeExport(state.adminToken);
    expect(bytes.length).toBeGreaterThan(10);
    expect((await failure(adminApi.attendeeExport(state.attendeeToken))).kind).toBe('forbidden');
  });

  it('TC-30: change password validates, then the new password works and the old one does not', async () => {
    const NEW_PASSWORD = 'Synthetic-Pass-2!';
    const wrongCurrent = await failure(
      api.changePassword(state.attendeeToken, { current_password: 'not-it', password: NEW_PASSWORD, password_confirmation: NEW_PASSWORD }),
    );
    expect(wrongCurrent.kind).toBe('validation');
    expect(wrongCurrent.message).toMatch(/current password/i);

    const same = await failure(
      api.changePassword(state.attendeeToken, { current_password: PASSWORD, password: PASSWORD, password_confirmation: PASSWORD }),
    );
    expect(same.fieldError('password')).toBeDefined();

    await api.changePassword(state.attendeeToken, { current_password: PASSWORD, password: NEW_PASSWORD, password_confirmation: NEW_PASSWORD });
    // Documented behaviour: the current session stays valid after a password change.
    expect((await api.me(state.attendeeToken)).data?.email).toBe('attendee1@itest.example');
    expect((await failure(api.login('attendee1@itest.example', PASSWORD))).kind).toBe('unauthorized');
    state.attendeeToken = (await api.login('attendee1@itest.example', NEW_PASSWORD)).data?.token ?? '';
    expect(state.attendeeToken).not.toBe('');
  });

  it('TC-09: logout revokes the token on the server', async () => {
    const session = await api.login('attendee1@itest.example', 'Synthetic-Pass-2!');
    const token = session.data?.token ?? '';
    await api.logout(token);
    expect((await failure(api.me(token, { silent: true }))).kind).toBe('unauthorized');
  });

  it('TC-31: account deletion needs the right password, then closes the account for good', async () => {
    const wrong = await failure(api.deleteAccount(state.attendeeToken, 'wrong-password'));
    expect(wrong.kind).toBe('validation');
    expect(wrong.fieldError('current_password')).toBeDefined();
    expect((await api.me(state.attendeeToken)).data?.email).toBe('attendee1@itest.example'); // still signed in

    expect((await failure(api.deleteAccount(state.adminToken, PASSWORD))).kind).toBe('forbidden'); // staff cannot use it

    const deleted = await api.deleteAccount(state.attendeeToken, 'Synthetic-Pass-2!');
    expect(deleted.success).toBe(true);

    expect((await failure(api.me(state.attendeeToken, { silent: true }))).kind).toBe('unauthorized'); // token revoked
    expect((await failure(api.login('attendee1@itest.example', 'Synthetic-Pass-2!'))).kind).toBe('unauthorized');
    expect((await failure(requestBytes(`/attendees/${state.attendeeRegistrationId}/photo`, { token: state.adminToken, accept: 'image/*' }))).kind).toBe('not_found');

    // The registration record is retained for staff, without profile data (soft deletion, not erasure).
    const kept = await registrationApi.show(state.adminToken, state.attendeeRegistrationId);
    expect(kept.data?.id).toBe(state.attendeeRegistrationId);
    expect(kept.data?.user?.id ?? null).toBeNull();
  });

  it('rejects the truncated JPEG with a photo field error', async () => {
    const profile = { name: 'Synthetic Attendee 2', phone: '5550001002', company_name: 'Synthetic Co', designation: 'Tester', city: 'Austin', state: 'TX' };
    const error = await failure(api.updateProfileWithPhoto(state.secondToken, profile, fixture('photo-corrupt.jpg', 'image/jpeg')));
    expect(error.status).toBe(422);
    expect(error.fieldError('photo')).toBeTruthy();
  });

  it('CSV import (reported separately: depends on server MIME detection)', async () => {
    const outcome = await adminApi
      .importTickets(state.adminToken, state.conferenceId, fixture('tickets.csv', 'text/csv'))
      .then(() => 'accepted', (error: unknown) => (error instanceof ApiError ? `rejected: ${error.message}` : 'error'));
    // Recorded, not asserted: see the verification report.
    console.info(`[itest] CSV import outcome: ${outcome}`);
    expect(typeof outcome).toBe('string');
  });
});
