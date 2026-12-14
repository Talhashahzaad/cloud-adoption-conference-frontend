import { ApiError } from '../services/http';

export type LoginFailure =
  | { kind: 'verify_email' }
  | { kind: 'message'; tone: 'error' | 'info' | 'warning'; text: string; fieldErrors?: Record<string, string[]> };

/**
 * Translates a failed POST /login into what the screen should do.
 * The 403 responses with a `code` are expected business states, not server faults.
 */
export function describeLoginFailure(error: unknown): LoginFailure {
  if (!(error instanceof ApiError)) {
    return { kind: 'message', tone: 'error', text: 'Unable to sign in. Please try again.' };
  }

  switch (error.code) {
    case 'email_not_verified':
      return { kind: 'verify_email' };
    case 'pending_approval':
      return {
        kind: 'message',
        tone: 'info',
        text: 'Your registration is waiting for approval by the conference team. You will be able to sign in once it has been approved.',
      };
    case 'registration_rejected':
      return {
        kind: 'message',
        tone: 'warning',
        text: 'Your registration was not approved. Please contact the conference organisers if you think this is a mistake.',
      };
    case 'account_inactive':
      return {
        kind: 'message',
        tone: 'warning',
        text: 'This account has been deactivated. Please contact a super admin.',
      };
    default:
      break;
  }

  if (error.kind === 'unauthorized') {
    return { kind: 'message', tone: 'error', text: 'Incorrect email or password.' };
  }
  if (error.kind === 'validation') {
    return { kind: 'message', tone: 'error', text: error.message, fieldErrors: error.fieldErrors };
  }
  return { kind: 'message', tone: 'error', text: error.message };
}
