import { request, requestBytes, UPLOAD_TIMEOUT_MS, type ApiResponse, type RequestOptions } from './http';
import { appendFilePart, type UploadFile } from './multipart';

export { ApiError, errorMessage, isApiError } from './http';
export type { ApiResponse } from './http';
export type { UploadFile } from './multipart';

/**
 * Backwards-compatible entry point used by screens that call an endpoint directly.
 * All requests share one base URL, one error model and one timeout policy.
 */
export function apiRequest<T = unknown>(
  path: string,
  options: Pick<RequestOptions, 'method' | 'token' | 'body' | 'signal'> = {},
): Promise<ApiResponse<T>> {
  return request<T>(path, options);
}

/* ---------- Resource types (mirroring the Laravel API resources) ---------- */

export type ApiRole = { id?: number; name?: string };

export type ApiRegistrationSummary = {
  id?: number;
  conference_id?: number;
  ticket_reference?: string;
  approval_status?: string;
  conference?: { id?: number; title?: string } | null;
};

/** UserResource: login, GET /me, PUT /profile. */
export type ApiUser = {
  id?: number;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  company_name?: string | null;
  designation?: string | null;
  city?: string | null;
  state?: string | null;
  area_of_interest?: string | null;
  linkedin_url?: string | null;
  remarks?: string | null;
  /** Present for attendees only: absolute URL, or null when no photo exists. */
  photo_url?: string | null;
  status?: string;
  email_verified_at?: string | null;
  role?: ApiRole | string | null;
  registrations?: ApiRegistrationSummary[];
};

export type ConferenceInfo = {
  id: number;
  title: string;
  slug?: string;
  conference_date?: string;
  active_start_date?: string;
  active_end_date?: string;
  venue_name?: string;
  venue_address?: string;
  venue_city?: string;
  venue_state?: string;
  google_map_url?: string;
  status?: string;
};

export type AgendaItem = {
  id: number;
  conference_id: number;
  session_name: string;
  presenter: string;
  session_date: string;
  duration: string | number;
  place: string;
  room: string;
};

/** AttendeeResource: /my-conference/attendees and admin attendee routes. */
export type Attendee = {
  registration_id: number;
  approval_status: string;
  ticket_reference?: string;
  user: {
    id?: number;
    name?: string | null;
    email?: string | null;
    phone?: string | null;
    company_name?: string | null;
    designation?: string | null;
    city?: string | null;
    state?: string | null;
    linkedin_url?: string | null;
    photo_url?: string | null;
  };
  conference?: { id?: number; title?: string };
};

export type BookmarkItem = {
  id: number;
  attendee: {
    /** Registration id: use for /bookmarks/{id} and attendee photo routes. */
    id: number;
    name?: string | null;
    email?: string | null;
    phone?: string | null;
    company_name?: string | null;
    designation?: string | null;
    city?: string | null;
    state?: string | null;
    area_of_interest?: string | null;
    linkedin_url?: string | null;
    photo_url?: string | null;
  };
  conference?: { id?: number; title?: string };
};

export type Infographics = {
  conference_id: number;
  total_attendees: number;
  geographic_distribution: { city: string; total: number }[];
  area_of_interest_breakdown: {
    area_of_interest: string | null;
    total: number;
  }[];
};

export type RegistrationPayload = {
  ticket_reference: string;
  name: string;
  company_name: string;
  designation: string;
  city: string;
  state: string;
  phone: string;
  email: string;
  password: string;
  password_confirmation: string;
  area_of_interest?: string;
  linkedin_url?: string;
  remarks?: string;
};

/**
 * PUT /profile. The six required keys are always sent. For the optional keys the API
 * distinguishes "omitted" (keep the stored value) from `null` (clear it), so they stay optional here.
 */
export type ProfilePayload = {
  name: string;
  phone: string;
  company_name: string;
  designation: string;
  city: string;
  state: string;
  area_of_interest?: string | null;
  linkedin_url?: string | null;
  remarks?: string | null;
};

export type ChangePasswordPayload = {
  current_password: string;
  password: string;
  password_confirmation: string;
};

const REQUIRED_PROFILE_FIELDS = ['name', 'phone', 'company_name', 'designation', 'city', 'state'] as const;
const OPTIONAL_PROFILE_FIELDS = ['area_of_interest', 'linkedin_url', 'remarks'] as const;

/** Builds the multipart body for a profile update that carries a photo. Exported for tests. */
export function buildProfileForm(payload: ProfilePayload, photo: UploadFile): FormData {
  const form = new FormData();
  // Laravel only parses multipart bodies on POST, so the documented method override is used.
  form.append('_method', 'PUT');
  for (const field of REQUIRED_PROFILE_FIELDS) form.append(field, payload[field]);
  for (const field of OPTIONAL_PROFILE_FIELDS) {
    const value = payload[field];
    // Multipart cannot express null. Omitted keeps the value; an empty string clears it
    // (Laravel converts empty strings to null, which the endpoint stores as cleared).
    if (value === undefined) continue;
    form.append(field, value ?? '');
  }
  appendFilePart(form, 'photo', photo);
  return form;
}

/**
 * Reads every page of a paginated list. Lists were previously fetched as a single page of 100
 * (tickets: 20), silently hiding anything beyond it.
 */
export async function fetchAllPages<T>(
  fetchPage: (page: number) => Promise<ApiResponse<T[]>>,
  maxPages = 50,
): Promise<{ items: T[]; total: number }> {
  const items: T[] = [];
  let total = 0;
  for (let page = 1; page <= maxPages; page += 1) {
    const response = await fetchPage(page);
    if (!Array.isArray(response.data) || response.data.some(row => row == null)) {
      throw new Error('Invalid list response');
    }
    const rows = response.data;
    items.push(...rows);
    total = response.meta?.total ?? items.length;
    const lastPage = response.meta?.last_page ?? 1;
    if (page >= lastPage || rows.length === 0) break;
  }
  return { items, total: Math.max(total, items.length) };
}

export const api = {
  login: (email: string, password: string) =>
    request<{ token: string; user: ApiUser }>('/login', {
      method: 'POST',
      body: { email, password },
    }),

  /** Session probe. `notifyUnauthorized: false` lets the auth provider decide what a 401 means. */
  me: (token: string, options: { silent?: boolean; signal?: AbortSignal } = {}) =>
    request<ApiUser>('/me', { token, signal: options.signal, notifyUnauthorized: !options.silent }),

  register: (payload: RegistrationPayload) =>
    request('/register', { method: 'POST', body: payload }),

  /** Request a password-reset email. */
  forgotPassword: (email: string) =>
    request('/forgot-password', { method: 'POST', body: { email } }),

  /** Public resend. The API answers generically whether or not the account exists. */
  resendVerification: (email: string) =>
    request('/resend-verification', { method: 'POST', body: { email } }),

  updateProfile: (token: string, payload: ProfilePayload) =>
    request<ApiUser>('/profile', { method: 'PUT', token, body: payload }),

  updateProfileWithPhoto: (token: string, payload: ProfilePayload, photo: UploadFile) =>
    request<ApiUser>('/profile', {
      method: 'POST',
      token,
      form: buildProfileForm(payload, photo),
      timeoutMs: UPLOAD_TIMEOUT_MS,
    }),

  removeProfilePhoto: async (token: string) => {
    const response = await request<{ photo_url: null }>('/profile/photo', { method: 'DELETE', token });
    if (response.success !== true || response.data?.photo_url !== null) {
      throw new Error('Photo removal could not be confirmed.');
    }
    return response.data;
  },

  logout: (token: string) =>
    request('/logout', { method: 'POST', token, timeoutMs: 8000, notifyUnauthorized: false }),

  /** Attendee self-service soft deletion. */
  deleteAccount: (token: string, currentPassword: string) =>
    request('/me', {
      method: 'DELETE',
      token,
      body: { current_password: currentPassword },
      notifyUnauthorized: false,
    }),

  async notificationPreference(token: string, enabled?: boolean): Promise<boolean> {
    const response = await request<{ push_notifications_enabled: boolean }>('/me/notifications', {
      token,
      method: enabled === undefined ? 'GET' : 'PUT',
      body: enabled === undefined ? undefined : { push_notifications_enabled: enabled },
    });
    const saved = response.data?.push_notifications_enabled;
    if (response.success !== true || typeof saved !== 'boolean') {
      throw new Error('Notification preference could not be confirmed.');
    }
    return saved;
  },

  registerDeviceToken: (authToken: string, deviceToken: string, platform: 'ios' | 'android') =>
    request('/device-token', {
      method: 'POST',
      token: authToken,
      body: { token: deviceToken, platform },
      timeoutMs: 8000,
      notifyUnauthorized: false,
    }),

  unregisterDeviceToken: (authToken: string, deviceToken: string) =>
    request('/device-token', {
      method: 'DELETE',
      token: authToken,
      body: { token: deviceToken },
      timeoutMs: 8000,
      notifyUnauthorized: false,
    }),

  changePassword: (token: string, payload: ChangePasswordPayload) =>
    request('/change-password', { method: 'PUT', token, body: payload }),

  conference: (id: number, token?: string) =>
    request<ConferenceInfo>(`/conferences/${id}`, { token }),

  publicConferences: () => request<ConferenceInfo[]>('/conferences'),

  myAgenda: (token: string) =>
    request<AgendaItem[]>('/my-conference/agenda', { token }),

  myAttendees: (token: string, page = 1, perPage = 100) =>
    request<Attendee[]>(`/my-conference/attendees?per_page=${perPage}&page=${page}`, { token }),

  myAttendee: (token: string, registrationId: number) =>
    request<Attendee>(`/my-conference/attendees/${registrationId}`, { token }),

  infographics: (token: string) =>
    request<Infographics>('/infographics', { token }),

  bookmarks: (token: string) =>
    request<BookmarkItem[]>('/bookmarks', { token }),

  addBookmark: (token: string, registrationId: number) =>
    request(`/bookmarks/${registrationId}`, { method: 'POST', token }),

  removeBookmark: (token: string, registrationId: number) =>
    request(`/bookmarks/${registrationId}`, { method: 'DELETE', token }),
};

/* ---------- Admin: Conference Management ---------- */

export type ConferencePayload = {
  title: string;
  conference_date: string; // YYYY-MM-DD
  venue_name: string;
  venue_address: string;
  venue_city: string;
  venue_state: string;
  active_start_date: string; // YYYY-MM-DD
  active_end_date: string; // YYYY-MM-DD
  google_map_url: string;
  status: 'active' | 'inactive';
};

export type Ticket = {
  id: number;
  conference_id: number;
  ticket_reference: string;
  ticket_holder_name?: string;
  ticket_holder_email?: string;
  ticket_source?: string;
  status: string;
};

/** Documented server-side limit for ticket spreadsheets (10 MiB). */
export const TICKET_IMPORT_MAX_BYTES = 10 * 1024 * 1024;
export const TICKET_IMPORT_EXTENSIONS = ['xlsx', 'xls', 'csv'] as const;
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Builds the multipart body for POST /admin/tickets/import. Exported for tests. */
export function buildTicketImportForm(conferenceId: number, file: UploadFile): FormData {
  const form = new FormData();
  form.append('conference_id', String(conferenceId));
  appendFilePart(form, 'file', file);
  return form;
}

export const adminApi = {
  dashboard: (token: string) => request<Record<string, unknown>>('/admin/dashboard', { token }),

  conferenceAttendees: (token: string, conferenceId: number, page = 1, perPage = 100) =>
    request<Attendee[]>(`/admin/conferences/${conferenceId}/attendees?per_page=${perPage}&page=${page}`, { token }),

  conferences: (token: string, page = 1) =>
    request<ConferenceInfo[]>(`/admin/conferences?per_page=100&page=${page}`, { token }),

  createConference: (token: string, payload: ConferencePayload) =>
    request<ConferenceInfo>('/admin/conferences', { method: 'POST', token, body: payload }),

  updateConference: (token: string, id: number, payload: ConferencePayload) =>
    request<ConferenceInfo>(`/admin/conferences/${id}`, { method: 'PUT', token, body: payload }),

  deleteConference: (token: string, id: number) =>
    request(`/admin/conferences/${id}`, { method: 'DELETE', token }),

  updateConferenceStatus: (token: string, id: number, status: 'active' | 'inactive') =>
    request(`/admin/conferences/${id}/status`, { method: 'PATCH', token, body: { status } }),

  /** The API returns tickets 20 per page; use fetchAllPages to read a whole conference. */
  tickets: (token: string, conferenceId: number, page = 1) =>
    request<Ticket[]>(`/admin/tickets?conference_id=${conferenceId}&page=${page}`, { token }),

  importTickets: (token: string, conferenceId: number, file: UploadFile) =>
    request('/admin/tickets/import', {
      method: 'POST',
      token,
      form: buildTicketImportForm(conferenceId, file),
      timeoutMs: UPLOAD_TIMEOUT_MS,
    }),

  ticketTemplate: (token: string) =>
    requestBytes('/admin/tickets/template', { token, accept: XLSX_MIME, timeoutMs: 60000 }),

  attendeeExport: (token: string) =>
    requestBytes('/admin/reports/attendees/export', { token, accept: 'text/csv', timeoutMs: 60000 }),
};

/* ---------- Admin: Agenda Management (per conference) ---------- */

export type AgendaPayload = {
  session_name: string;
  presenter: string;
  session_date: string; // YYYY-MM-DD (must be today or later when creating)
  duration: string; // free text, e.g. "60 min"
  place: string;
  room: string;
};

export const agendaApi = {
  list: (token: string, conferenceId: number) =>
    request<AgendaItem[]>(`/admin/conferences/${conferenceId}/agendas`, { token }),

  create: (token: string, conferenceId: number, payload: AgendaPayload) =>
    request<AgendaItem>(`/admin/conferences/${conferenceId}/agendas`, { method: 'POST', token, body: payload }),

  update: (token: string, conferenceId: number, agendaId: number, payload: AgendaPayload) =>
    request<AgendaItem>(`/admin/conferences/${conferenceId}/agendas/${agendaId}`, {
      method: 'PUT',
      token,
      body: payload,
    }),

  remove: (token: string, conferenceId: number, agendaId: number) =>
    request(`/admin/conferences/${conferenceId}/agendas/${agendaId}`, { method: 'DELETE', token }),
};

/* ---------- Admin: Registration Watchlist (approve / reject) ---------- */

/** RegistrationResource. The list exposes id, name, email and photo_url for the user. */
export type RegistrationEntry = {
  id: number;
  user: {
    id?: number | null;
    name?: string | null;
    email?: string | null;
    photo_url?: string | null;
    // Not part of RegistrationResource today; kept optional so screens degrade cleanly.
    phone?: string | null;
    linkedin_url?: string | null;
    company_name?: string | null;
    designation?: string | null;
  };
  conference: { id?: number | null; title?: string | null };
  ticket_reference?: string;
  ticket_source?: string;
  approval_status: 'pending' | 'approved' | 'rejected';
  approval_remarks?: string | null;
  approved_at?: string | null;
  created_at?: string;
};

export const registrationApi = {
  list: (token: string, status?: RegistrationEntry['approval_status'], page = 1) =>
    request<RegistrationEntry[]>(`/admin/registrations?per_page=100&page=${page}${status ? `&status=${status}` : ''}`, { token }),

  show: (token: string, registrationId: number) =>
    request<RegistrationEntry>(`/admin/registrations/${registrationId}`, { token }),

  updateApproval: (
    token: string,
    registrationId: number,
    approvalStatus: 'approved' | 'rejected',
    remarks?: string,
  ) =>
    request<RegistrationEntry>(`/admin/registrations/${registrationId}/approval`, {
      method: 'PATCH',
      token,
      body: {
        approval_status: approvalStatus,
        approval_remarks: remarks?.trim() ? remarks.trim() : null,
      },
    }),
};

/* ---------- Super Admin: Admin accounts ---------- */

export type AdminUser = {
  id: number;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  company_name?: string | null;
  designation?: string | null;
  city?: string | null;
  state?: string | null;
  area_of_interest?: string | null;
  linkedin_url?: string | null;
  remarks?: string | null;
  status?: string;
  role?: ApiRole;
};

export type AdminCreatePayload = {
  name: string;
  email: string;
  phone: string;
  company_name: string;
  designation: string;
  city: string;
  state: string;
  area_of_interest: string;
  password: string;
  password_confirmation: string;
  linkedin_url?: string;
  remarks?: string;
};

export const adminUsersApi = {
  list: (token: string) => request<AdminUser[]>('/admin/admins?per_page=100', { token }),
  show: (token: string, id: number | string) => request<AdminUser>(`/admin/admins/${id}`, { token }),
  create: (token: string, payload: AdminCreatePayload) =>
    request<AdminUser>('/admin/admins', { method: 'POST', token, body: payload }),
  update: (token: string, id: number | string, payload: Record<string, unknown>) =>
    request<AdminUser>(`/admin/admins/${id}`, { method: 'PUT', token, body: payload }),
  updateStatus: (token: string, id: number | string, status: 'approved' | 'rejected') =>
    request<AdminUser>(`/admin/admins/${id}/status`, { method: 'PATCH', token, body: { status } }),
  remove: (token: string, id: number | string) =>
    request(`/admin/admins/${id}`, { method: 'DELETE', token }),
};

/* ------------------------------------------------------------------ */
/* Admin push notifications                                            */
/* ------------------------------------------------------------------ */

export type NotificationItem = {
  id: number;
  conference: { id: number | null; title: string | null };
  title: string;
  message: string;
  scheduled_at: string | null;
  sent_at: string | null;
  created_by: { id: number | null; name: string | null };
  created_at: string;
  updated_at: string;
};

export type NotificationPayload = {
  conference_id: number;
  title: string;
  message: string;
  scheduled_at?: string | null;
};

export const notificationApi = {
  list: (token: string, conferenceId?: number | null) =>
    request<NotificationItem[]>(
      `/admin/notifications?per_page=100${conferenceId ? `&conference_id=${conferenceId}` : ''}`,
      { token },
    ),

  create: (token: string, payload: NotificationPayload) =>
    request<NotificationItem>('/admin/notifications', { method: 'POST', token, body: payload }),

  update: (token: string, id: number, payload: Partial<NotificationPayload>) =>
    request<NotificationItem>(`/admin/notifications/${id}`, { method: 'PUT', token, body: payload }),

  remove: (token: string, id: number) =>
    request(`/admin/notifications/${id}`, { method: 'DELETE', token }),

  send: (token: string, id: number) =>
    request<{ notification_id: number }>(`/admin/notifications/${id}/send`, { method: 'POST', token }),
};
