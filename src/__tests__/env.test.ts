import { isPrivatePhotoUrl, isTrustedApiUrl, normalizeApiBaseUrl } from '../config/env';

const BASE = 'https://api.lifesciencesdreamin.com/api';

describe('API base URL', () => {
  it('accepts the production URL and strips trailing slashes', () => {
    expect(normalizeApiBaseUrl(`${BASE}/`, false)).toBe(BASE);
    expect(normalizeApiBaseUrl(`  ${BASE}  `, false)).toBe(BASE);
  });

  it('collapses a duplicated /api segment', () => {
    expect(normalizeApiBaseUrl(`${BASE}/api`, false)).toBe(BASE);
  });

  it('refuses plain http outside development, and anything that is not a URL', () => {
    expect(normalizeApiBaseUrl('http://localhost:8000/api', false)).toBeNull();
    expect(normalizeApiBaseUrl('http://localhost:8000/api', true)).toBe('http://localhost:8000/api');
    expect(normalizeApiBaseUrl('', false)).toBeNull();
    expect(normalizeApiBaseUrl(undefined, false)).toBeNull();
    expect(normalizeApiBaseUrl('javascript:alert(1)', true)).toBeNull();
    expect(normalizeApiBaseUrl('https://user:pass@example.com/api', false)).toBeNull();
  });
});

it('only sends image credentials to documented private photo paths', () => {
  expect(isPrivatePhotoUrl(BASE + '/attendees/7/photo', BASE)).toBe(true);
  expect(isPrivatePhotoUrl(BASE + '/profile/photo', BASE)).toBe(true);
  expect(isPrivatePhotoUrl(BASE + '/redirect', BASE)).toBe(false);
  expect(isPrivatePhotoUrl(BASE + '/profile/photo?next=other', BASE)).toBe(false);
  expect(isPrivatePhotoUrl('https://other.test/api/profile/photo', BASE)).toBe(false);
});

describe('trusted origin check for bearer tokens', () => {
  it('trusts URLs inside the API', () => {
    expect(isTrustedApiUrl(`${BASE}/profile/photo`, BASE)).toBe(true);
    expect(isTrustedApiUrl(`${BASE}/attendees/12/photo`, BASE)).toBe(true);
  });

  it('rejects other hosts, look-alikes, other schemes and paths outside /api', () => {
    expect(isTrustedApiUrl('https://evil.example/api/profile/photo', BASE)).toBe(false);
    expect(isTrustedApiUrl('https://api.lifesciencesdreamin.com.evil.example/api/x', BASE)).toBe(false);
    expect(isTrustedApiUrl('https://api.lifesciencesdreamin.com@evil.example/api/x', BASE)).toBe(false);
    expect(isTrustedApiUrl('http://api.lifesciencesdreamin.com/api/profile/photo', BASE)).toBe(false);
    expect(isTrustedApiUrl('https://api.lifesciencesdreamin.com/apiv2/x', BASE)).toBe(false);
    expect(isTrustedApiUrl('https://api.lifesciencesdreamin.com/wp-admin', BASE)).toBe(false);
    expect(isTrustedApiUrl('file:///etc/passwd', BASE)).toBe(false);
    expect(isTrustedApiUrl(null, BASE)).toBe(false);
    expect(isTrustedApiUrl('not a url', BASE)).toBe(false);
  });
});
