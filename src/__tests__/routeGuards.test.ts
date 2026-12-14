/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';

/**
 * Every route file must be declared in the root layout, inside the guard for its audience.
 * Expo Router mounts undeclared route files automatically and unguarded, so a new screen that
 * is not added to the layout would be reachable by anyone through a deep link.
 */
const appDir = path.join(__dirname, '..', 'app');
const layout = fs.readFileSync(path.join(appDir, '_layout.tsx'), 'utf8');

const routes = fs
  .readdirSync(appDir)
  .filter((file) => file.endsWith('.tsx') && !file.startsWith('_') && !file.startsWith('+'))
  .map((file) => file.replace(/\.tsx$/, ''));

function guardBlock(guard: string): string {
  const start = layout.indexOf(`<Stack.Protected guard={${guard}}>`);
  if (start < 0) throw new Error(`Guard ${guard} not found in _layout.tsx`);
  return layout.slice(start, layout.indexOf('</Stack.Protected>', start));
}

const declared = (block: string) => Array.from(block.matchAll(/<Stack\.Screen name="([^"]+)" \/>/g)).map((match) => match[1]);

describe('role-based route guards', () => {
  it('declares every route file exactly once', () => {
    const all = declared(layout);
    expect([...all].sort()).toEqual([...routes].sort());
    expect(new Set(all).size).toBe(all.length);
  });

  it('keeps every admin route behind the admin guard', () => {
    const admin = declared(guardBlock("role === 'admin'"));
    expect(admin.sort()).toEqual(routes.filter((route) => route.startsWith('admin-') && route !== 'admin-login').sort());
  });

  it('keeps every super admin route behind the super admin guard', () => {
    const superAdmin = declared(guardBlock("role === 'super admin'"));
    expect(superAdmin.sort()).toEqual(routes.filter((route) => route.startsWith('superadmin-')).sort());
  });

  it('only exposes sign-in, registration and recovery screens while signed out', () => {
    expect(declared(guardBlock('signedOut')).sort()).toEqual(['admin-login', 'forget-password', 'register', 'verify-email']);
  });

  it('keeps attendee screens, including account deletion, behind the attendee guard', () => {
    const attendee = declared(guardBlock("role === 'user'"));
    for (const route of ['dashboard', 'agenda', 'charts', 'people', 'saved', 'profile', 'profile-edit', 'change-password', 'delete-account']) {
      expect(attendee).toContain(route);
    }
    expect(attendee.some((route) => route.includes('admin'))).toBe(false);
  });
});
