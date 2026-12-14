/** Up to two initials for an avatar placeholder. */
export function initialsOf(name: string | null | undefined, fallback = '?'): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return fallback;
  return parts
    .slice(0, 2)
    .map((part) => Array.from(part)[0] ?? '')
    .join('')
    .toUpperCase();
}

/** Canonical lower-case role name from the API's string or { name } forms. */
export function roleKey(role: unknown): 'user' | 'admin' | 'super admin' | null {
  const raw = typeof role === 'string' ? role : role && typeof role === 'object' ? (role as { name?: unknown }).name : null;
  const name = typeof raw === 'string' ? raw.trim().toLowerCase().replace(/\s+/g, ' ') : '';
  if (name === 'user' || name === 'admin' || name === 'super admin') return name;
  if (name === 'superadmin') return 'super admin';
  return null;
}
