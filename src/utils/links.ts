import { Linking } from 'react-native';

const LINKEDIN_HOSTS = ['linkedin.com', 'lnkd.in'];

/**
 * Returns a safe http(s) URL, or null.
 *
 * Rejects every other scheme (javascript:, file:, data:, intent:, custom app schemes),
 * embedded credentials, whitespace and control characters. A bare host such as
 * "linkedin.com/in/someone" is upgraded to https because that is how people type profile links.
 */
export function safeHttpUrl(raw: string | null | undefined): string | null {
  const value = (raw ?? '').trim();
  if (!value || /[\s\u0000-\u001f]/.test(value)) return null;

  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(value);
  if (hasScheme && !/^https?:\/\//i.test(value)) return null;
  const candidate = hasScheme ? value : `https://${value}`;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username || url.password) return null;
  if (!url.hostname.includes('.')) return null;
  return url.toString();
}

function hostMatches(hostname: string, domains: string[]): boolean {
  const host = hostname.toLowerCase();
  return domains.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

/**
 * LinkedIn profile link, or null when the stored value is missing, unsafe, or not a LinkedIn
 * address. The "in" button promises LinkedIn, so it never opens an arbitrary website.
 */
export function linkedInUrl(raw: string | null | undefined): string | null {
  const url = safeHttpUrl(raw);
  if (!url) return null;
  const parsed = new URL(url);
  if (!hostMatches(parsed.hostname, LINKEDIN_HOSTS)) return null;
  parsed.protocol = 'https:';
  return parsed.toString();
}

/** Opens a previously validated URL. Resolves false instead of throwing when the OS cannot handle it. */
export async function openExternalUrl(url: string | null): Promise<boolean> {
  if (!url) return false;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
