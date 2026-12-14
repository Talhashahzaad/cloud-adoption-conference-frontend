/**
 * Single source of truth for the API location.
 *
 * The app used to read a separate EXPO_PUBLIC_*_URL per endpoint. Any variable missing from an
 * EAS build silently disabled that feature (the "Profile update service is not configured"
 * UAT failure). Every endpoint is now derived from one base URL.
 *
 * EXPO_PUBLIC_* values are compiled into the JavaScript bundle. They are configuration, never secrets.
 */
export const PRODUCTION_API_BASE_URL = 'https://api.lifesciencesdreamin.com/api';

/** Normalises a configured base URL, or returns null when it must not be used. */
export function normalizeApiBaseUrl(raw: string | undefined | null, allowInsecure: boolean): string | null {
  const value = (raw ?? '').trim().replace(/\/+$/, '');
  if (!value) return null;

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }

  const isHttps = parsed.protocol === 'https:';
  // Plain HTTP is only tolerated for local development backends.
  if (!isHttps && !(allowInsecure && parsed.protocol === 'http:')) return null;
  if (parsed.username || parsed.password || parsed.search || parsed.hash) return null;

  // Guard against a base that already repeats the API segment (".../api/api").
  const path = parsed.pathname.replace(/\/+$/, '').replace(/(\/api)+$/, '/api');
  return `${parsed.protocol}//${parsed.host}${path}`;
}

const isDevelopment = typeof __DEV__ !== 'undefined' && __DEV__;

export const API_BASE_URL =
  normalizeApiBaseUrl(process.env.EXPO_PUBLIC_API_URL, isDevelopment) ?? PRODUCTION_API_BASE_URL;

/** Restrict private image headers to the two documented Laravel routes. */
export function isPrivatePhotoUrl(url: string, base = API_BASE_URL): boolean {
  if (!isTrustedApiUrl(url, base)) return false;
  const target = new URL(url);
  const suffix = target.pathname.slice(new URL(base).pathname.length);
  return !target.search && !target.hash && /^\/(profile|attendees\/[1-9]\d*)\/photo$/.test(suffix);
}

/**
 * True when `url` points inside the configured API. Bearer tokens are only ever attached to
 * URLs that pass this check, so a photo_url or redirect pointing elsewhere never receives one.
 */
export function isTrustedApiUrl(url: string | undefined | null, baseUrl: string = API_BASE_URL): boolean {
  if (!url) return false;
  try {
    const target = new URL(url);
    const base = new URL(baseUrl);
    if (target.protocol !== base.protocol || target.host !== base.host) return false;
    if (target.username || target.password) return false;
    const basePath = base.pathname.replace(/\/+$/, '');
    return target.pathname === basePath || target.pathname.startsWith(`${basePath}/`);
  } catch {
    return false;
  }
}
