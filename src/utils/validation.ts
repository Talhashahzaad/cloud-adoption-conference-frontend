import { compareDateOnly, isDateOnly } from './dates';
import { safeHttpUrl } from './links';

export type Errors<T extends string = string> = Partial<Record<T, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isEmail(value: string): boolean {
  return EMAIL.test(value.trim());
}

/** RegisterRequest: `digits_between:10,15` — digits only, no "+", spaces or punctuation. */
export function isRegistrationPhone(value: string): boolean {
  return /^\d{10,15}$/.test(value.trim());
}

/** Profile and admin phone fields are free text up to 20 characters. */
export function isProfilePhone(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= 20;
}

/**
 * RegisterRequest password policy: at least 8 characters with upper and lower case letters,
 * a number and a symbol. Returns the first unmet requirement, or null.
 */
export function registrationPasswordProblem(value: string): string | null {
  if (value.length < 8) return 'Use at least 8 characters.';
  // Case-mapping comparisons avoid Unicode property escapes, which not every JS engine build supports.
  const hasLower = value !== value.toUpperCase();
  const hasUpper = value !== value.toLowerCase();
  if (!hasLower || !hasUpper) return 'Include both upper and lower case letters.';
  if (!/\d/.test(value)) return 'Include at least one number.';
  const hasSymbol = Array.from(value).some(
    (char) => char.toLowerCase() === char.toUpperCase() && !/\d/.test(char),
  );
  if (!hasSymbol) return 'Include at least one symbol.';
  return null;
}

export type RegistrationForm = {
  ticket_reference: string;
  name: string;
  phone: string;
  email: string;
  password: string;
  password_confirmation: string;
  company_name: string;
  designation: string;
  city: string;
  state: string;
  area_of_interest: string;
  linkedin_url: string;
  remarks: string;
};

const REQUIRED_LABELS: Partial<Record<keyof RegistrationForm, string>> = {
  ticket_reference: 'Ticket reference',
  name: 'Full name',
  phone: 'Phone number',
  email: 'Email',
  company_name: 'Company',
  designation: 'Designation',
  city: 'City',
  state: 'State',
};

export function validateRegistration(form: RegistrationForm): Errors<keyof RegistrationForm> {
  const errors: Errors<keyof RegistrationForm> = {};
  for (const [field, label] of Object.entries(REQUIRED_LABELS) as [keyof RegistrationForm, string][]) {
    if (!form[field].trim()) errors[field] = `${label} is required.`;
  }
  if (!errors.email && !isEmail(form.email)) errors.email = 'Enter a valid email address.';
  if (!errors.phone && !isRegistrationPhone(form.phone)) {
    errors.phone = 'Enter 10 to 15 digits, numbers only (no spaces, "+" or dashes).';
  }
  if (!form.password) errors.password = 'Password is required.';
  else {
    const problem = registrationPasswordProblem(form.password);
    if (problem) errors.password = problem;
  }
  if (!form.password_confirmation) errors.password_confirmation = 'Confirm your password.';
  else if (form.password !== form.password_confirmation) errors.password_confirmation = 'Passwords do not match.';

  if (form.linkedin_url.trim() && !safeHttpUrl(form.linkedin_url)) {
    errors.linkedin_url = 'Enter a full link, for example https://www.linkedin.com/in/your-name.';
  }
  if (form.ticket_reference.trim().length > 100) errors.ticket_reference = 'Ticket reference is too long.';
  return errors;
}

export type ProfileForm = {
  name: string;
  phone: string;
  company_name: string;
  designation: string;
  city: string;
  state: string;
  area_of_interest: string;
  linkedin_url: string;
  remarks: string;
};

export function validateProfile(form: ProfileForm): Errors<keyof ProfileForm> {
  const errors: Errors<keyof ProfileForm> = {};
  const required: [keyof ProfileForm, string][] = [
    ['name', 'Name'],
    ['phone', 'Phone'],
    ['company_name', 'Company'],
    ['designation', 'Designation'],
    ['city', 'City'],
    ['state', 'State'],
  ];
  for (const [field, label] of required) {
    if (!form[field].trim()) errors[field] = `${label} is required.`;
  }
  if (!errors.phone && !isProfilePhone(form.phone)) errors.phone = 'Phone can be at most 20 characters.';
  if (form.linkedin_url.trim() && !safeHttpUrl(form.linkedin_url)) {
    errors.linkedin_url = 'Enter a full link, for example https://www.linkedin.com/in/your-name.';
  }
  return errors;
}

export type ChangePasswordForm = { current_password: string; password: string; password_confirmation: string };

/** ChangePasswordRequest: required, min 8, confirmed, different from the current password. */
export function validateChangePassword(form: ChangePasswordForm): Errors<keyof ChangePasswordForm> {
  const errors: Errors<keyof ChangePasswordForm> = {};
  if (!form.current_password) errors.current_password = 'Enter your current password.';
  if (!form.password) errors.password = 'Enter a new password.';
  else if (form.password.length < 8) errors.password = 'Use at least 8 characters.';
  else if (form.password === form.current_password) errors.password = 'The new password must be different from the current one.';
  if (!form.password_confirmation) errors.password_confirmation = 'Confirm your new password.';
  else if (form.password !== form.password_confirmation) errors.password_confirmation = 'Passwords do not match.';
  return errors;
}

export type ConferenceForm = {
  title: string;
  conference_date: string;
  venue_name: string;
  venue_address: string;
  venue_city: string;
  venue_state: string;
  active_start_date: string;
  active_end_date: string;
  google_map_url: string;
};

export function validateConference(form: ConferenceForm): Errors<keyof ConferenceForm> {
  const errors: Errors<keyof ConferenceForm> = {};
  const required: [keyof ConferenceForm, string][] = [
    ['title', 'Conference name'],
    ['conference_date', 'Conference date'],
    ['venue_name', 'Venue name'],
    ['venue_address', 'Venue address'],
    ['venue_city', 'Venue city'],
    ['venue_state', 'Venue state'],
    ['active_start_date', 'Active start date'],
    ['active_end_date', 'Active end date'],
    ['google_map_url', 'Google Maps link'],
  ];
  for (const [field, label] of required) {
    if (!form[field].trim()) errors[field] = `${label} is required.`;
  }
  for (const field of ['conference_date', 'active_start_date', 'active_end_date'] as const) {
    if (!errors[field] && !isDateOnly(form[field])) errors[field] = 'Choose a valid date.';
  }
  const datesValid = !errors.conference_date && !errors.active_start_date && !errors.active_end_date;
  if (datesValid) {
    // Both bounds are inclusive on the server (after_or_equal).
    if (compareDateOnly(form.active_end_date, form.active_start_date) < 0) {
      errors.active_end_date = 'Active end date cannot be before the active start date.';
    }
    if (compareDateOnly(form.conference_date, form.active_start_date) < 0) {
      errors.conference_date = 'Conference date cannot be before the active start date.';
    }
  }
  if (!errors.google_map_url) {
    const url = safeHttpUrl(form.google_map_url);
    if (!url || !/^https?:\/\//i.test(form.google_map_url.trim())) {
      errors.google_map_url = 'Enter a full link starting with https://';
    }
  }
  return errors;
}

/** Merges server field errors (first message each) over client ones. */
export function mergeServerErrors<T extends string>(fieldErrors: Record<string, string[]>, allowed: readonly T[]): Errors<T> {
  const result: Errors<T> = {};
  for (const field of allowed) {
    const message = fieldErrors[field]?.[0];
    if (message) result[field] = message;
  }
  return result;
}
