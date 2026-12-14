import { api } from '../services/api';
import { ApiError, request, setUnauthorizedHandler, toApiError } from '../services/http';

const BASE = 'https://api.lifesciencesdreamin.com/api';

type FetchArgs = [string, { method?: string; headers?: Record<string, string>; body?: unknown }];

function mockFetch(status: number, body: unknown, headers: Record<string, string> = {}) {
  const fn = jest.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name: string) => headers[name] ?? headers[name.toLowerCase()] ?? null },
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  }));
  (globalThis as unknown as { fetch: unknown }).fetch = fn;
  return fn as unknown as jest.Mock<Promise<unknown>, FetchArgs>;
}

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error('Expected the request to fail');
}

afterEach(() => setUnauthorizedHandler(null));

describe('error normalisation', () => {
  it('maps HTTP statuses to kinds', () => {
    const cases: [number, string][] = [
      [401, 'unauthorized'],
      [403, 'forbidden'],
      [404, 'not_found'],
      [409, 'conflict'],
      [413, 'too_large'],
      [422, 'validation'],
      [429, 'rate_limited'],
      [500, 'server'],
      [503, 'server'],
      [418, 'http'],
    ];
    for (const [status, kind] of cases) expect(toApiError(status, {}).kind).toBe(kind);
  });

  it('keeps Laravel field errors and exposes the first message per field', () => {
    const error = toApiError(422, {
      message: 'The email has already been taken.',
      errors: { email: ['The email has already been taken.'], 'rows.3.ticket_reference': ['Row 3: duplicate.'] },
    });
    expect(error.fieldError('email')).toBe('The email has already been taken.');
    expect(error.fieldErrors['rows.3.ticket_reference']).toEqual(['Row 3: duplicate.']);
    expect(error.message).toBe('The email has already been taken.');
  });

  it('carries business codes from login', () => {
    expect(toApiError(403, { success: false, code: 'pending_approval', message: 'Your account is waiting for admin approval.' }).code).toBe('pending_approval');
  });

  it('never shows backend text for server faults', () => {
    const error = toApiError(500, { message: 'SQLSTATE[HY000]: General error', error: 'stack trace...' });
    expect(error.message).not.toMatch(/SQLSTATE|stack/);
  });

  it('reads Retry-After', () => {
    expect(toApiError(429, {}, '120').retryAfterSeconds).toBe(120);
    expect(toApiError(429, {}, null).retryAfterSeconds).toBeUndefined();
  });
});

describe('request()', () => {
  it('sends JSON with a bearer token to the API', async () => {
    const fetchMock = mockFetch(200, { success: true, data: { id: 1 } });
    const response = await request<{ id: number }>('/me', { token: 'secret-token' });
    expect(response.data).toEqual({ id: 1 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE}/me`);
    expect(init.headers?.Authorization).toBe('Bearer secret-token');
    expect(init.headers?.['Content-Type']).toBeUndefined(); // no body, no content type
  });

  it('sets the JSON content type only for JSON bodies', async () => {
    const fetchMock = mockFetch(200, { success: true });
    await request('/login', { method: 'POST', body: { email: 'a@b.co', password: 'x' } });
    expect(fetchMock.mock.calls[0][1].headers?.['Content-Type']).toBe('application/json');
  });

  it('never sets Content-Type for multipart, so the HTTP stack can add the boundary', async () => {
    const fetchMock = mockFetch(200, { success: true });
    const form = new FormData();
    form.append('conference_id', '1');
    await request('/admin/tickets/import', { method: 'POST', token: 't', form });
    const init = fetchMock.mock.calls[0][1];
    expect(Object.keys(init.headers ?? {}).map((key) => key.toLowerCase())).not.toContain('content-type');
    expect(init.body).toBe(form);
  });

  it('refuses to send a token to a host outside the API', async () => {
    const fetchMock = mockFetch(200, { success: true });
    const error = await failure(request('https://evil.example/api/me', { token: 'secret-token' }));
    expect(error.kind).toBe('untrusted_url');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('treats success:false on a 2xx as a failure', async () => {
    mockFetch(200, { success: false, message: 'Nope.' });
    const error = await failure(request('/anything'));
    expect(error.message).toBe('Nope.');
  });

  it('notifies the session owner on 401, with the token that failed', async () => {
    mockFetch(401, { message: 'Unauthenticated.' });
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    const error = await failure(request('/bookmarks', { token: 'expired-token' }));
    expect(error.kind).toBe('unauthorized');
    expect(handler).toHaveBeenCalledWith('expired-token');
  });

  it('does not notify on 401 when asked not to (session probe, logout)', async () => {
    mockFetch(401, { message: 'Unauthenticated.' });
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    await failure(request('/me', { token: 't', notifyUnauthorized: false }));
    expect(handler).not.toHaveBeenCalled();
  });

  it('reports connectivity problems as transient network errors, not as sign-outs', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(async () => {
      throw new TypeError('Network request failed');
    });
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    const error = await failure(request('/me', { token: 't' }));
    expect(error.kind).toBe('network');
    expect(error.isTransient).toBe(true);
    expect(handler).not.toHaveBeenCalled();
  });

  it('times out instead of loading forever', async () => {
    (globalThis as unknown as { fetch: unknown }).fetch = jest.fn(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => reject(new Error('Aborted')));
        }),
    );
    const error = await failure(request('/slow', { timeoutMs: 20 }));
    expect(error.kind).toBe('timeout');
  });

  it('survives a non-JSON error page (e.g. a 413 from the web server)', async () => {
    mockFetch(413, '<html><body>Request Entity Too Large</body></html>');
    const error = await failure(request('/admin/tickets/import', { method: 'POST', token: 't', form: new FormData() }));
    expect(error.kind).toBe('too_large');
    expect(error.message).not.toMatch(/html/i);
  });
});

it('sends a bodyless authenticated photo DELETE and requires explicit null confirmation', async () => {
  const fetch = mockFetch(200, { success: true, data: { photo_url: null } });
  await expect(api.removeProfilePhoto('fixture')).resolves.toEqual({ photo_url: null });
  const [url, options] = fetch.mock.calls[0];
  expect(url).toBe(BASE + '/profile/photo');
  expect(options.method).toBe('DELETE');
  expect(options.body).toBeUndefined();
  expect(options.headers).toEqual({ Accept: 'application/json', Authorization: 'Bearer fixture' });
  mockFetch(200, { success: true, data: {} });
  await expect(api.removeProfilePhoto('fixture')).rejects.toThrow();
  mockFetch(500, { success: false });
  await expect(api.removeProfilePhoto('fixture')).rejects.toMatchObject({ status: 500 });
});
