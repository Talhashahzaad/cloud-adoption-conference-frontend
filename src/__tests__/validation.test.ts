import {
  isRegistrationPhone,
  registrationPasswordProblem,
  validateChangePassword,
  validateConference,
  validateProfile,
  validateRegistration,
  type RegistrationForm,
} from '../utils/validation';

const validRegistration: RegistrationForm = {
  ticket_reference: 'UAT-TEST-01',
  name: 'Test Attendee',
  phone: '15550001234',
  email: 'attendee@example.test',
  password: 'Str0ng!Pass',
  password_confirmation: 'Str0ng!Pass',
  company_name: 'Example Co',
  designation: 'Engineer',
  city: 'Austin',
  state: 'TX',
  area_of_interest: '',
  linkedin_url: '',
  remarks: '',
};

describe('registration validation (mirrors RegisterRequest)', () => {
  it('accepts a complete form with the optional fields empty', () => {
    expect(validateRegistration(validRegistration)).toEqual({});
  });

  it('flags every missing required field individually', () => {
    const errors = validateRegistration({ ...validRegistration, name: ' ', city: '', ticket_reference: '' });
    expect(Object.keys(errors).sort()).toEqual(['city', 'name', 'ticket_reference']);
  });

  it('does not require area of interest, LinkedIn or remarks', () => {
    const errors = validateRegistration(validRegistration);
    expect(errors.area_of_interest).toBeUndefined();
    expect(errors.linkedin_url).toBeUndefined();
    expect(errors.remarks).toBeUndefined();
  });

  it('requires digits-only phone numbers of 10 to 15 digits', () => {
    expect(isRegistrationPhone('15550001234')).toBe(true);
    expect(isRegistrationPhone('+1 (555) 000-1234')).toBe(false);
    expect(isRegistrationPhone('123456789')).toBe(false);
    expect(isRegistrationPhone('1234567890123456')).toBe(false);
    expect(validateRegistration({ ...validRegistration, phone: '+1 555 000 1234' }).phone).toBeDefined();
  });

  it('enforces the password policy and confirmation', () => {
    expect(registrationPasswordProblem('Str0ng!Pass')).toBeNull();
    expect(registrationPasswordProblem('short1!')).toMatch(/8 characters/);
    expect(registrationPasswordProblem('alllowercase1!')).toMatch(/upper and lower/);
    expect(registrationPasswordProblem('NoNumbers!!')).toMatch(/number/);
    expect(registrationPasswordProblem('NoSymbols123')).toMatch(/symbol/);
    expect(validateRegistration({ ...validRegistration, password_confirmation: 'different' }).password_confirmation).toBe(
      'Passwords do not match.',
    );
  });

  it('validates email shape and LinkedIn link when given', () => {
    expect(validateRegistration({ ...validRegistration, email: 'no-at-sign' }).email).toBeDefined();
    expect(validateRegistration({ ...validRegistration, linkedin_url: 'javascript:alert(1)' }).linkedin_url).toBeDefined();
    expect(validateRegistration({ ...validRegistration, linkedin_url: 'https://www.linkedin.com/in/x' }).linkedin_url).toBeUndefined();
  });
});

describe('profile validation (mirrors UpdateProfileRequest)', () => {
  const profile = {
    name: 'A',
    phone: '+1 (555) 000-1234',
    company_name: 'B',
    designation: 'C',
    city: 'D',
    state: 'E',
    area_of_interest: '',
    linkedin_url: '',
    remarks: '',
  };

  it('accepts formatted phone numbers and empty optional fields', () => {
    expect(validateProfile(profile)).toEqual({});
  });

  it('requires the six mandatory fields', () => {
    expect(Object.keys(validateProfile({ ...profile, name: '', state: ' ' })).sort()).toEqual(['name', 'state']);
  });
});

describe('change password validation (mirrors ChangePasswordRequest)', () => {
  it('accepts a valid change', () => {
    expect(validateChangePassword({ current_password: 'old-secret', password: 'new-secret-1', password_confirmation: 'new-secret-1' })).toEqual({});
  });

  it('rejects short, unchanged and unconfirmed passwords', () => {
    expect(validateChangePassword({ current_password: 'old', password: 'short', password_confirmation: 'short' }).password).toMatch(/8/);
    expect(validateChangePassword({ current_password: 'same-secret', password: 'same-secret', password_confirmation: 'same-secret' }).password).toMatch(/different/);
    expect(validateChangePassword({ current_password: 'old-secret', password: 'new-secret-1', password_confirmation: 'nope' }).password_confirmation).toBe('Passwords do not match.');
    expect(validateChangePassword({ current_password: '', password: '', password_confirmation: '' })).toEqual({
      current_password: expect.any(String),
      password: expect.any(String),
      password_confirmation: expect.any(String),
    });
  });
});

describe('conference validation (mirrors StoreConferenceRequest)', () => {
  const conference = {
    title: 'UAT Conference',
    conference_date: '2026-09-15',
    venue_name: 'Venue',
    venue_address: '1 Street',
    venue_city: 'City',
    venue_state: 'ST',
    active_start_date: '2026-08-15',
    active_end_date: '2026-10-15',
    google_map_url: 'https://maps.google.com/?q=venue',
  };

  it('accepts valid data, including equal (inclusive) bounds', () => {
    expect(validateConference(conference)).toEqual({});
    expect(validateConference({ ...conference, active_start_date: '2026-09-15', active_end_date: '2026-09-15' })).toEqual({});
  });

  it('rejects an end date before the start and a conference date before the start', () => {
    expect(validateConference({ ...conference, active_end_date: '2026-08-14' }).active_end_date).toBeDefined();
    expect(validateConference({ ...conference, conference_date: '2026-08-14' }).conference_date).toBeDefined();
  });

  it('rejects a maps link that is not a full http(s) URL', () => {
    expect(validateConference({ ...conference, google_map_url: 'maps.google.com' }).google_map_url).toBeDefined();
    expect(validateConference({ ...conference, google_map_url: 'javascript:alert(1)' }).google_map_url).toBeDefined();
  });
});
