import { API_BASE_URL, isTrustedApiUrl } from '../config/env';

export type ApiErrorKind =
  | 'network'
  | 'timeout'
  | 'cancelled'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'too_large'
  | 'validation'
  | 'rate_limited'
  | 'server'
  | 'http'
  | 'untrusted_url';

export type FieldErrors = Record<string, string[]>;

export type ApiResponse<T = unknown> = {
  serverDate?: string;
  success?: boolean;
  message?: string;
  code?: string;
  data?: T;
  meta?: {
    current_page?: number;
    last_page?: number;
    per_page?: number;
    total?: number;
  };
  errors?: FieldErrors;
};

/** Normalised failure for every API call. Screens branch on `kind` / `code`, never on message text. */
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number;
  readonly code?: string;
  readonly fieldErrors: FieldErrors;
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    options: { kind: ApiErrorKind; status?: number; code?: string; fieldErrors?: FieldErrors; retryAfterSeconds?: number },
  ) {
    super(message);
    this.name = 'ApiError';
    this.kind = options.kind;
    this.status = options.status ?? 0;
    this.code = options.code;
    this.fieldErrors = options.fieldErrors ?? {};
    this.retryAfterSeconds = options.retryAfterSeconds;
  }

  /** First validation message for a field, if the server reported one. */
  fieldError(field: string): string | undefined {
    return this.fieldErrors[field]?.[0];
  }

  /** True when the failure says nothing about the session (offline, timeout, 5xx). */
  get isTransient(): boolean {
    return this.kind === 'network' || this.kind === 'timeout' || this.kind === 'server' || this.kind === 'cancelled';
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** Message safe to show a user for any thrown value. */
export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof ApiError) return error.message;

  return fallback;
}

const DEFAULT_TIMEOUT_MS = 20000;
export const UPLOAD_TIMEOUT_MS = 90000;

type UnauthorizedHandler = (token: string) => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/** Registered by the auth provider so a server-confirmed 401 ends the local session exactly once. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type RequestOptions = {
  method?: HttpMethod;
  token?: string;
  /** JSON body. */
  body?: Record<string, unknown>;
  /** Multipart body. The HTTP stack generates the boundary; Content-Type is never set by hand. */
  form?: FormData;
  signal?: AbortSignal;
  timeoutMs?: number;
  accept?: string;
  /** Set false for the session probe so a 401 there is handled by its caller. */
  notifyUnauthorized?: boolean;
};

export function resolveUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
}

function defaultMessage(kind: ApiErrorKind, status: number): string {
  if (status === 503) return 'This service is temporarily unavailable. Please try again later.';
  switch (kind) {
    case 'unauthorized':
      return 'Your session has expired. Please sign in again.';
    case 'forbidden':
      return 'You do not have permission to do that.';
    case 'not_found':
      return 'We could not find what you were looking for.';
    case 'conflict':
      return 'This action conflicts with the current state of the account. Please contact support.';
    case 'too_large':
      return 'That file is too large for the server to accept.';
    case 'validation':
      return 'Please check the highlighted details and try again.';
    case 'rate_limited':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'server':
      return 'The server ran into a problem. Please try again shortly.';
    default:
      return 'We could not complete this request. Please check your details.';
  }
}

function kindForStatus(status: number): ApiErrorKind {
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 413) return 'too_large';
  if (status === 422) return 'validation';
  if (status === 429) return 'rate_limited';
  if (status >= 500) return 'server';
  return 'http';
}

function safeMessage(value: unknown): string {
  if (typeof value !== 'string' || value.length > 600 ||
      /SQLSTATE|stack trace|exception|bearer\s|password=|\.php:\d|<html|\bat \w+\.\w+ \(|api[_-]?key|authorization:|\{".*":/i.test(value)) return '';
  return value.trim();
}

function parseFieldErrors(value: unknown): FieldErrors {
  if (!value || typeof value !== 'object') return {};
  const result: FieldErrors = {};
  for (const [field, messages] of Object.entries(value as Record<string, unknown>)) {
    if (Array.isArray(messages)) {
      const texts = messages.map(safeMessage).filter(Boolean);
      if (texts.length) result[field] = texts;
    } else if (safeMessage(messages)) {
      result[field] = [safeMessage(messages)];
    }
  }
  return result;
}

/** Turns a non-2xx (or success:false) response into an ApiError. Exported for tests. */
export function toApiError(status: number, payload: unknown, retryAfterHeader?: string | null): ApiError {
  const body = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
  const kind = kindForStatus(status);
  const fieldErrors = status === 422 ? parseFieldErrors(body.errors) : {};
  const serverMessage = safeMessage(body.message);
  const firstFieldMessage = Object.values(fieldErrors)[0]?.[0];

  // Server faults never surface backend text: it may carry exception detail.
  let message: string;
  if (kind === 'server') message = defaultMessage(kind, status);
  else if (kind === 'validation') message = serverMessage || firstFieldMessage || defaultMessage(kind, status);
  else message = serverMessage || defaultMessage(kind, status);

  const retryAfter = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) : Number.NaN;
  return new ApiError(message, {
    kind,
    status,
    code: typeof body.code === 'string' ? body.code : undefined,
    fieldErrors,
    retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
  });
}

type RawResult = { response: Response; text: string; bytes?: Uint8Array };

async function send(path: string, options: RequestOptions, binary = false): Promise<RawResult> {
  const { method = 'GET', token, body, form, signal, timeoutMs, accept = 'application/json' } = options;
  const url = resolveUrl(path);

  // Never let a bearer token leave for a host other than the configured API.
  if (token && !isTrustedApiUrl(url)) {
    throw new ApiError('This request was blocked because it does not target the conference API.', {
      kind: 'untrusted_url',
    });
  }

  const headers: Record<string, string> = { Accept: accept };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !form) headers['Content-Type'] = 'application/json';

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs ?? (form ? UPLOAD_TIMEOUT_MS : DEFAULT_TIMEOUT_MS));
  const forwardAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', forwardAbort);
  }

  try {
    const response = await fetch(url, {
      method,
      redirect: 'error',
      headers,
      body: form ?? (body ? JSON.stringify(body) : undefined),
      signal: controller.signal,
    });
    // Keep the abort deadline active through the body download as well as the headers.
    if (binary && response.ok) return { response, text: '', bytes: new Uint8Array(await response.arrayBuffer()) };
    return { response, text: await response.text() };
  } catch (cause) {
    if (timedOut) {
      throw new ApiError('The server took too long to respond. Please try again.', { kind: 'timeout' });
    }
    if (signal?.aborted) {
      throw new ApiError('Request cancelled.', { kind: 'cancelled' });
    }
    // Keep native multipart exception details out of user-facing feedback.
    if (cause instanceof Error && /FormData/i.test(cause.message)) {
      throw new ApiError('The file could not be prepared for upload. Choose it again.', { kind: 'http' });
    }
    throw new ApiError("Can't reach the server. Check your connection and try again.", { kind: 'network' });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }
}

function reportUnauthorized(error: ApiError, options: RequestOptions): void {
  if (error.kind === 'unauthorized' && options.token && options.notifyUnauthorized !== false) {
    unauthorizedHandler?.(options.token);
  }
}

/** JSON request. Resolves with the parsed envelope, rejects with ApiError. */
export async function request<T = unknown>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  const { response, text } = await send(path, options);

  let payload: unknown = {};
  try {
    payload = text ? JSON.parse(text) : {};
  } catch {
    // A non-JSON body (proxy error page, 413 from the web server) is handled by status below.
    payload = {};
  }

  const envelope = (payload && typeof payload === 'object' ? payload : {}) as ApiResponse<T>;
  if (!response.ok || envelope.success === false) {
    // A 2xx carrying success:false is still a failure; classify it as a generic client error.
    const error = toApiError(response.ok ? 400 : response.status, payload, response.headers.get('Retry-After'));
    reportUnauthorized(error, options);
    throw error;
  }
  if (response.status !== 204 && (Array.isArray(payload) || !('data' in envelope || 'message' in envelope || 'success' in envelope || 'token' in envelope))) {
    throw new ApiError('The server returned an unexpected response. Please refresh before trying again.', { kind: 'http' });
  }
  if (envelope.message) envelope.message = safeMessage(envelope.message);
  if (envelope.success !== undefined && typeof envelope.success !== 'boolean') {
    throw new ApiError('We could not confirm the server response. Refresh before retrying.', { kind: 'http' });
  }
  if (path.startsWith('/conferences/')) envelope.serverDate = response.headers.get('Date') ?? undefined;
  return envelope;
}

/** Binary download (ticket template, CSV export). */
export async function requestBytes(
  path: string,
  options: RequestOptions = {},
): Promise<{ bytes: Uint8Array; contentType: string }> {
  // JSON is listed first so that failures come back as JSON errors. With a binary-only Accept
  // header Laravel answers an expired token with a redirect to the login route (which then fails
  // as 405) instead of a 401, and the session would never be recognised as ended.
  const accept = options.accept ? `application/json, ${options.accept}` : 'application/json, */*';
  const { response, bytes, text } = await send(path, { ...options, accept }, true);
  const contentType = response.headers.get('content-type') ?? '';

  if (!response.ok) {
    let payload: unknown = {};
    try {
      payload = contentType.includes('json') ? JSON.parse(text) : {};
    } catch {
      payload = {};
    }
    const error = toApiError(response.status, payload, response.headers.get('Retry-After'));
    reportUnauthorized(error, options);
    throw error;
  }

  // An HTML body on a download route means an intermediary answered instead of the API.
  if (!bytes?.length || /html|json/i.test(contentType)) {
    throw new ApiError('The server returned an unexpected page instead of the file.', { kind: 'http', status: response.status });
  }

  return { bytes, contentType };
}
