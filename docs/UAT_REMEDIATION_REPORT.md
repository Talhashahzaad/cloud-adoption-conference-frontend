# CAS Conference App: UAT remediation report

Date: 14 December 2026 · App: Expo SDK 57.0.33, React Native 0.86.3 · Backend reference: commit `f9bdf96`

## Read this first

**The app is not production-ready, and this work does not make it so.** Every code-level UAT
defect that could be fixed in the frontend has been fixed and tested as far as this environment
allows. Nothing was run on an iPhone or Android device, and nothing was run against production.

What "verified" means in this report:

| Label | Meaning | What it cannot prove |
|---|---|---|
| **Unit** | Jest tests in `src/__tests__` (91 tests) | Anything native |
| **Local API** | The app's real service layer run against the Laravel backend at commit `f9bdf96` on a local machine (SQLite, PHP 8.3, log mailer), with multipart bodies produced by the same encoder Expo's `fetch` uses on a device (27 checks) | Production hosting, MySQL behaviour, real email, native file access |
| **Web UI** | The exported web build driven in Chrome against that local backend (11 flow checks, 24 screenshots) | Native rendering, native pickers, keystore |
| **Device** | A physical iPhone or Android phone | — **none performed** |
| **Production** | The live API | — **none performed; zero requests were sent to it** |

Three things stand between this code and a release:

1. A TestFlight build must confirm the ticket upload on a real iPhone. The cause is certain and the
   fix is proven at the encoder and server level, but the native file read has not run on a device.
2. The 20 authenticated production checks are still blocked on test credentials.
3. Business sign-off is needed on account-deletion data retention before App Store review.

---

## A. What was delivered

- Updated source (this repository), with `node_modules`, `.git`, `.expo`, build output and `.env` excluded from the archive.
- 91 unit/regression tests, a local-backend integration scenario, ESLint configuration.
- This report.

Not delivered: before/after screenshots of the native app (none could be generated), a store build, any production change.

---

## B. UAT traceability

Original baseline: 37 cases (19 Pass, 4 Fail, 10 Blocked, 3 Partial, 1 N/A).

"Blocked" cases were investigated rather than assumed to be defects. TC-16 to TC-23 were blocked
by two things: testers were unsure whether attendees register themselves (they do), and the chain
depends on the ticket upload that failed in TC-14.

| ID | Case | Original | Root cause / finding | Change made | Verified by | Still required |
|---|---|---|---|---|---|---|
| TC-01 | Install and launch | Pass | No defect. | Startup now shows a branded loading screen while the session is read. | iOS and Android bundles build. | Device launch |
| TC-02 | Admin signs in | Pass | A non-staff account signing in here was refused but its new token stayed valid on the server. | Shared sign-in handling; that token is now revoked. | Local API, Web UI | Production credentials |
| TC-03 | Super Admin signs in | Pass | No defect. | Shared sign-in handling. | Local API, Web UI | Production credentials |
| TC-04 | Existing user signs in | Pass | No defect. | Shared sign-in handling. | Local API, Web UI | Production credentials |
| TC-05 | Wrong password | Pass | No defect. | Message standardised: "Incorrect email or password." | Local API, Web UI | — |
| TC-06 | Empty / invalid fields | Pass | Email check was only "contains @". | Per-field errors; proper email check. | Unit, Web UI | — |
| TC-07 | Forgot password | Pass | Screen revealed whether an email was registered. | Neutral confirmation for unknown addresses; single API URL. | Type-check only | Real email on device |
| **TC-08** | Stays signed in after restart | **Fail** | The session was saved, but the entry route always rendered sign-in and nothing navigated away from it. The token was also kept in plain storage. | Entry gate forwards a restored session to the role's home; token moved to the device keystore; `GET /me` confirms it; a 401 ends the session, a network failure does not. | Unit (13 tests), Local API, Web UI (reopen with stored session lands on home) | **Device force-quit test** (keystore is native) |
| TC-09 | Sign out | Pass | Logout was implemented three times with different ordering. | One logout: remove device token, revoke server token, clear storage and image cache. | Unit, Local API, Web UI (Back and direct links stay on sign-in) | — |
| TC-10 | Conference list | Pass | Only the first 100 conferences were read. | Reads all pages; retry on error. | Local API, Web UI | — |
| TC-11 | Create conference | Pass / Partial | Dates were typed as text. | Native date pickers; per-field errors; date order checked. | Local API (dates round-trip unchanged), Web UI | Native picker on device |
| TC-12 | Edit conference | Pass | — | Same form. | Local API | — |
| TC-13 | Download template | Pass | With an expired session the server answered with a redirect, not a 401, so the app could not tell. | Shared download helper that detects this. | Local API (valid .xlsx returned) | Share sheet on device |
| **TC-14** | Upload filled template | **Fail** | **Certain.** This Expo SDK replaces the global `fetch`. Its multipart encoder rejects React Native's `{ uri, name, type }` file part and throws exactly "Unsupported FormDataPart implementation". | File part now exposes the file's bytes, which that encoder accepts. Extension, size (10 MiB) and empty-file checks; confirm step with filename; progress banner; imported tickets shown afterwards. | Unit (the old part reproduces the exact error; the new one encodes correctly), Local API (25 tickets imported and listed) | **TestFlight on a real iPhone**; production PHP upload limit |
| **TC-15** | Upload bad data | **Fail** | Same cause as TC-14, so validation never ran. | Row-by-row errors listed in a dialog; non-spreadsheets refused before upload. | Local API (row errors returned, nothing added) | Device |
| TC-16 | Register with valid ticket | Blocked | Not admin-only. Three real defects found: "Area of Interest" was forced as required though the API treats it as optional; the phone placeholder `+1 (555) 000-0000` is a format the API rejects (digits only, 10–15); the endpoint came from a build variable. | Form rebuilt to the documented contract. Conference is never chosen by the app. | Unit, Local API, Web UI (submits once, opens verification) | Production fixture |
| TC-17 | Mandatory fields | Blocked | The submit button was simply disabled, with no explanation. | Each missing field is named; entered values are kept. | Unit, Web UI (9 field errors, no API call) | — |
| TC-18 | Unknown ticket | Blocked | — | Server message shown on the ticket field (also: used ticket, email mismatch, closed registration). | Local API | — |
| TC-19 | Verify email | Blocked | The resend action depended on a build variable. | Verification screen after registration; resend with 60 s cooldown and 429 handling; wording never claims delivery. | Local API (link from the log mailer verifies; a tampered link returns 403; resend reply is identical for known and unknown addresses) | **Real email delivery** |
| TC-20 | Sign in before approval | Blocked | `pending_approval` and `registration_rejected` were shown as generic errors. | Each documented code has its own plain message. | Unit, Local API, Web UI | — |
| TC-21 | Watchlist shows registration | Blocked | Only the first 100 registrations were read. | Rebuilt list with name, email, ticket, conference, status; all pages. | Local API, Web UI | Production fixture |
| TC-22 | Approve | Blocked | No remarks; no refresh from server. | Detail sheet with optional remarks; list reloads after the decision; closed accounts show no actions. | Local API (approved with remarks, leaves pending) | — |
| TC-23 | Sign in after approval | Blocked | — | Conference taken from the approved registration. | Local API | — |
| TC-24 | Home | Pass | Load failures were silently swallowed. | Error and partial-data states; pull to refresh; map link validated. | Local API, Web UI | — |
| TC-25 | Agenda | Pass | Sessions showed a bookmark icon that did nothing (the API has no session bookmarks). | Day selector built from the real session dates; inert icon removed. | Local API, Web UI | Decide whether session bookmarks are wanted |
| **TC-26** | Infographics | Partial | The screen is called Infographics but its tab was labelled "Charts"; every attendee screen carried its own hand-copied tab bar with the highlight hard-coded. On the Bookmarks screen the Charts tab did nothing at all. | One shared tab bar; the highlight comes from the current route; label is "Infographics". | Unit, Web UI | Label fit on the smallest phones |
| **TC-27** | Attendees, LinkedIn | Pass (with defect) | The directory never passed `linkedin_url` to the row, so the "in" button had nothing to open. | Button shown only for a valid LinkedIn address, from the attendee record. Attendee detail sheet added. All pages read. | Unit, Local API (URL present before any bookmark) | Opening LinkedIn on device |
| **TC-28** | Bookmarks | Pass (with defect) | Only the Bookmarks screen passed the URL, which is why bookmarking seemed to "activate" the icon. | Same button in both places; per-row guard against double taps. | Local API (repeat tap creates one bookmark) | — |
| **TC-29** | Edit profile and photo | **Fail** | The screen refused to save unless a build variable `EXPO_PUBLIC_USER_PROFILE_URL` was present; the TestFlight build did not have it (`.env` is git-ignored). There was no photo feature. The profile screen also showed a hard-coded conference name and ticket number. | Saves through `PUT /profile`; real registration details; camera and library photo with resize, JPEG conversion and size check; private photo display. | Unit, Local API (text save, clear vs keep, photo stored byte-for-byte, photo needs the token) | **Camera, library, HEIC on device** |
| **TC-30** | Change password | N/A (missing) | Attendees had no route to it. | Shared screen for all roles, linked from Profile. | Unit, Local API, Web UI | — |
| **TC-31** | Delete account | Blocked (missing) | Not implemented. | Delete Account screen: consequences, password, confirmation; clears local data only after the server confirms. | Local API (wrong password keeps the session; success revokes the token and blocks sign-in; staff get 403) | **Retention decision**; disposable production account |
| **TC-32** | Super Admin features | Partial | (a) The Super Admin conference screen was a read-only list. (b) "Admin creation failed" is the backend's HTTP 500 text; the app was already sending the documented fields. | (a) Super Admin now uses the full conference screen. (b) Form rebuilt with field errors. | Local API (Super Admin creates a conference and an Admin; duplicate email → field error; Admin gets 403) | **(b) could not be reproduced locally; needs a credentialed production retest** |
| TC-33 | User cannot reach admin | Pass | Screens were hidden only by navigation; nothing stopped a direct link. | Role guards on every route. | Unit, Local API (403), Web UI (redirected) | — |
| TC-34 | Admin cannot reach Super Admin | Pass | Same. | Same. | Unit, Local API, Web UI | — |
| TC-35 | Navigation and back | Pass | Mixed `push`/`replace` could stack duplicate screens. | Shared tab bars; consistent headers. | Web UI | Swipe-back and Android back on device |
| TC-36 | Offline / background | Pass | Requests had no timeout; any error could look like a sign-out. | 20 s timeout (90 s uploads); offline never signs out; retry states; session re-checked on return to foreground. | Unit | Airplane-mode test on device |
| TC-37 | Dark mode, large text, keyboard | Partial / Blocked | The app has one light palette but let the system render native controls in dark mode. Text as small as 8–9 px. | Locked to light appearance; date picker forced light; 134 text sizes raised to 12 px or more; larger touch targets; keyboard-aware forms. | Web UI (layout at 390 and 320 pt) | **Dark mode, largest text size, VoiceOver, TalkBack on device** |

---

## C. Security report

No formal penetration test or certification was performed.

### Fixed

| # | Severity | Issue | Fix |
|---|---|---|---|
| 1 | High | Sanctum token stored in plain AsyncStorage. | Keychain / Keystore via `expo-secure-store`, device-only; older installs are migrated and the plain copy deleted. |
| 2 | Medium | No route guards: any signed-in or signed-out user could open any role's screens by direct link (the API still refused the data). | `Stack.Protected` guards per role; a test fails if a route is left unguarded. |
| 3 | Medium | The attendee CSV export printed the first 300 characters of attendee data, and push payloads, to the device log. | All 37 `console` statements removed from `src`. |
| 4 | Medium | The bearer token was attached to whatever URL a build variable or API field supplied. | Tokens are sent only to URLs inside the configured API; anything else is blocked before the request. |
| 5 | Medium | `linkedin_url` was opened unchecked. The API accepts non-web schemes there, so one attendee could plant a link that opens another app. | Only `https` LinkedIn addresses open; everything else hides the button. |
| 6 | Medium | Push registration was remembered by device token only. If sign-out failed to reach the server, the next person signing in on that phone was not registered and notifications kept going to the previous account. | Registration is tracked per user. |
| 7 | Low | Hard-coded sample people, admins, conference and ticket were shown as if real. | Removed; screens show API data or an empty state. |
| 8 | Low | No request timeouts. | Timeouts with a clear message. |
| 9 | Low | Private photos would have been cached on disk and shared between accounts on one device. | Memory-only cache keyed by viewer; cleared at sign-in, sign-out and deletion. |
| 10 | Low | Server error text was shown verbatim. | 5xx responses show a neutral message. |

### Open

| # | Severity | Issue | Proposed resolution |
|---|---|---|---|
| A | Medium | `decode-uri-component` and `query-string` (both flagged High by npm audit: denial of service on malformed percent-encoding) are in the shipped bundle through `expo-router` 57. A crafted deep link could hang the app. | Fixed in `expo-router` 58, which means an SDK upgrade. Needs approval. |
| B | Medium (backend) | `POST /forgot-password` answers 422 for unknown addresses, so it reveals which emails are registered. The app no longer shows the difference, but the API still does. | Return the same response either way. |
| C | Low (backend) | Device tokens are stored per user-and-token pair. After an offline sign-out the old account's link to the phone survives on the server. | Make the device token unique and reassign it on registration. |
| D | Low (backend) | A truncated JPEG was accepted as a profile photo locally, because PHP's default `gd.jpeg_ignore_warning=1` hides the decode warning the validator relies on. The app always re-encodes photos, so it cannot send one. | Set `gd.jpeg_ignore_warning=0` or verify with `getimagesize` plus a full decode. |
| E | Release review | Account deletion is a soft delete; personal fields remain in the user row. Apple's guideline 5.1.1(v) expects associated personal data to be removed unless retention is legally required. | Business decision, already listed in the backend handoff. The in-app wording states what is kept. |
| F | Info | The backend archive supplied for this work contains a `.env` with SMTP and database credentials. | Rotate them if they are live, and keep `.env` out of shared archives. |
| G | Info | No certificate pinning. Not required by the brief; noted for completeness. | Decide per risk appetite. |

### Dependency audit (`npm audit`)

| | Critical | High | Moderate | Low |
|---|---|---|---|---|
| Before (original lockfile) | 3 | 12 | 4 | 1 |
| After | 3 | 12 | 27 | 1 |

- The 3 critical advisories (`cross-spawn`, `shell-quote`, `websocket-driver`) are in build and development tooling. They were present before this work. The iOS source map shows 0 source files from each in the shipped bundle.
- Of the 12 high entries, the only vulnerable code that is shipped is `decode-uri-component` and `query-string` (item A above). The rest are tooling, or the Firebase JS SDK, which React Native Firebase depends on but which is not in the bundle (0 source files).
- The 23 added moderate advisories come from the Jest and ESLint development toolchain added for testing. They are not shipped.
- `npm audit fix --force` was not run: every remaining fix is a major-version change (Expo 58, React Native 0.89, Firebase).
- `sharp` is listed under `dependencies`; it is a build-time tool and is not in the bundle. Moving it to `devDependencies` is safe but was left alone as unrelated.
- Nine Firebase JS packages declare Node ≥ 24.12; this environment ran Node 22.23. Builds and tests succeeded; EAS should use a matching Node version.

---

## D. UI/UX report

**Scope actually achieved.** 16 screens were rebuilt on shared components and design tokens.
The remaining staff screens kept their existing layout and received targeted fixes only. Visual
consistency across the whole app is therefore **improved but not complete**.

Rebuilt: attendee sign-in, admin sign-in, registration, email verification, home, agenda,
infographics, attendee directory, bookmarks, profile, edit profile, change password (all roles),
delete account, Watchlist (Admin and Super Admin), staff attendee directory, create admin.

Targeted fixes only: admin dashboard, conference/ticket/agenda management, notifications, admin
profile and edit, tools, Super Admin dashboard, profile, user lists, edit admin, role list, forgot password.

| Area | Change |
|---|---|
| Design tokens | `src/theme/tokens.ts`: colours, spacing, radius, type scale, touch-target size. Brand purple and assets unchanged. |
| Typography | System font kept. Rebuilt screens use one scale (26 / 18 / 15 / 13 / 12). On other screens 134 text sizes below 12 px were raised. |
| Colour contrast | Body greys such as `#97A1B2` on white (2.6:1) replaced with `#667085` (5.0:1 on white, 4.7:1 on the app background) on rebuilt screens. Placeholder text is 3.0:1; labels are always visible, so no field depends on it. |
| Buttons | One `Button` component: primary, secondary, destructive, text; fixed height while loading; ignores presses while busy. |
| Forms | One `TextField`: label always visible, required marker, inline error, focus state, show/hide password. |
| Dates | One `DateField` for conference date, both registration dates, agenda date and notification schedule. |
| States | Shared loading, empty and error views with a retry action. |
| Navigation | One attendee tab bar; tab accessibility roles and selected state on all three tab bars; headers with a 44 pt back control. |
| Touch targets | Conference card actions raised from 25 pt to 34 pt plus hit slop; LinkedIn and bookmark controls are 44/48 pt. |
| Dark mode | `userInterfaceStyle` set to `light` so native controls match the app. No dark theme was added. |
| Responsive | Content capped at 560 pt on wide screens; the conference header wraps instead of colliding on narrow screens. |

Removed because they did nothing: the "Push Notifications" switch on the profile (it changed
local state only), the session bookmark icon, and the "Verified" badges that were shown to every user unconditionally.

---

## E. Technical verification

Commands run, and their actual results:

| Check | Result |
|---|---|
| `npm ci` (original lockfile) | Succeeded |
| `npx tsc --noEmit` before changes | 0 errors |
| `npx tsc --noEmit` after | **0 errors** |
| ESLint (`eslint-config-expo`), original source | 20 errors, 14 warnings (the `lint` script had no config and could not run) |
| ESLint after | **0 errors, 0 warnings** |
| `npm test` | **11 suites, 91 tests passed** |
| Same suite at UTC−8, UTC+14, UTC+5:30 and UTC | Passed in all four. A deliberate UTC-conversion bug made 2–3 date tests fail, so the tests do detect the defect. |
| `npm run test:integration` (local backend) | **27 passed** |
| Web UI flow script | **11 of 11 passed**, no console errors |
| `npx expo export --platform ios` | Bundled, 1,365 modules, Hermes bytecode produced |
| `npx expo export --platform android` | Bundled, 1,508 modules |
| `npx expo export --platform web` | 38 static routes |
| `npx expo-doctor` | **19 of 21 passed.** The other 2 (config schema, React Native Directory) need the Expo API, which this environment could not reach. Not a pass. |
| SDK version alignment (offline, against the SDK's own manifest) | 35 packages checked, 0 mismatches |
| `any` / `as any` in `src` | 19 → 0 |
| Typed annotations suppressed (`ts-ignore`) | 0 |

Not executed, and why:

| Check | Reason |
|---|---|
| Any device or simulator test | No device, simulator or emulator available |
| EAS / TestFlight build | Paid cloud build; not approved |
| Any production API request | No credentials; restrictions in the brief |
| `expo install --check` | Needs the Expo API |
| VoiceOver / TalkBack | Needs a device |
| Performance measurement | Needs a device; no benchmark is claimed |

Four backend behaviours were reproduced locally against commit `f9bdf96` and are reported here:

1. **CSV ticket import is rejected.** `POST /admin/tickets/import` with a valid `.csv`
   (`ticket_reference,ticket_holder_name,ticket_holder_email,ticket_source` plus one row) returned
   422 "The file field must be a file of type: xlsx, xls, csv." Expected: accepted. Likely cause:
   the server identifies a small CSV as `text/plain`. Impact: admins cannot use CSV even though it is
   offered. Suggested fix: validate by extension for CSV (`extensions:xlsx,xls,csv` with `mimetypes`).
2. Truncated JPEG accepted (security item D).
3. **Forgot-password reveals registered emails.** `POST /forgot-password` returned 200 for a registered
   address and 422 `errors.email: "The selected email is invalid."` for an unregistered one. Expected:
   the same reply for both. The app now shows the same confirmation either way.
4. **File routes answer an expired token with a redirect.** `GET /admin/tickets/template` with an invalid
   token and a binary-only `Accept` header returned 302 to `/api/login`, which then answers 405. Expected:
   401. The app now sends `Accept: application/json` first, which yields a 401 it can act on.

---

## F. Changed files

**Added (30 source files + tests).** `src/config/env.ts` · `src/services/http.ts`, `multipart.ts`,
`sessionStorage.ts`, `photoPicker.ts`, `fileShare.ts` · `src/theme/tokens.ts` ·
`src/utils/dates.ts`, `links.ts`, `validation.ts`, `profileImage.ts`, `loginErrors.ts`, `people.ts`,
`dialogs.ts` · `src/hooks/useApiData.ts`, `useBookmarkToggle.ts` · `src/components/ui/` (Button,
TextField, DateField, Avatar, Banner, StateView, ScreenHeader, LinkedInButton) ·
`src/components/AttendeeTabBar.tsx`, `AttendeeDetailSheet.tsx`, `ChangePasswordForm.tsx` ·
`src/Screen/User/DeleteAccountScreen.tsx` · routes `change-password.tsx`, `delete-account.tsx` ·
`src/__tests__/` (11 files) · `integration/` · `eslint.config.js` · `.env.example` · this report.

**Modified (42).** `AuthContext`, `api.ts`, `pushNotifications.ts`, `_layout.tsx`, `index.tsx`, all
attendee screens, `PeopleDirectory`, and the admin and Super Admin screens listed in section D.
`app.json`, `package.json`, `package-lock.json`, `tsconfig.json`, `README.md`.

**Removed (4, all confirmed unreferenced or replaced).**
`SuperAdmin/SeatManagement.tsx` (sample data, no route) · `SuperAdmin/SuperAdminProfileEditScreen.tsx`
(no route) · `SuperAdmin/SuperAdminEventsScreen.tsx` and `SuperAdminPeopleScreen.tsx` (replaced by
the shared Admin screens). **If you unzip over an existing checkout, delete these four by hand.**

**Dependencies.** Runtime: `expo-secure-store ~57.0.4`, `expo-image-picker ~57.0.21`,
`expo-image-manipulator ~57.0.22` (the SDK 57 versions). Development: `jest`, `jest-expo ~57.0.6`,
`@types/jest`, `eslint ^9`, `eslint-config-expo ~57.0.2`. No SDK or React Native upgrade.

**Configuration.** `app.json`: `userInterfaceStyle` → `light`; plugins `expo-secure-store` and
`expo-image-picker` with camera and photo permission text (microphone permission disabled).
Bundle identifier, package name, slug, owner and EAS project ID are unchanged and match the brief.
`eas.json` unchanged. `tsconfig.json`: `types: ["jest"]`. Seventeen per-endpoint `EXPO_PUBLIC_*_URL`
variables replaced by one optional `EXPO_PUBLIC_API_URL`.

**Because native modules were added, the next build must be a new native build, not an over-the-air update.**

**Left out of the archive on purpose.** `.expo-route-check/` is a generated web export of an older build that
is committed in the repository; it is stale output and should be deleted and git-ignored. `.env` is
not included (it held only endpoint URLs, now unused); `.env.example` documents the single setting.

**Architecture decisions.**

- One HTTP client with one error type, so screens branch on a kind or code, never on message text.
- No state-management library was added. A 70-line data hook covers loading, refresh and stale responses.
- The directory structure was kept; new shared code went into the existing `services`, `components`, `hooks` layout.
- Admin and Super Admin now share the conference and Watchlist screens instead of maintaining two copies.

---

## G. Release readiness

| Item | Implemented | Verified locally | Device | Production |
|---|---|---|---|---|
| Session persistence | Yes | Yes | **Pending** | Pending credentials |
| Role guards | Yes | Yes | Pending | n/a |
| Ticket upload | Yes | Yes (encoder + local server) | **Pending — release blocker** | Pending; upload limit unverified |
| Template download / export | Yes | Yes | Pending | Pending |
| Registration | Yes | Yes | Pending | Needs synthetic ticket |
| Email verification | Yes | Link logic yes | Pending | **Real delivery unverified** |
| Watchlist | Yes | Yes | Pending | Pending credentials |
| LinkedIn | Yes | Yes | Pending | n/a |
| Profile edit | Yes | Yes | Pending | Pending credentials |
| Profile photo | Yes | Upload and privacy yes | **Camera, library, HEIC pending** | GD / storage unverified |
| Change password | Yes | Yes | Pending | Pending credentials |
| Account deletion | Yes | Yes | Pending | Needs disposable account |
| Date pickers | Yes | Date logic yes | **Pending** | n/a |
| Light-only appearance | Yes | Config only | **Pending** | n/a |
| Accessibility | Partly | No | **Pending** | n/a |

Requires backend or hosting action: CSV import (section E), forgot-password enumeration, device-token
uniqueness, `gd.jpeg_ignore_warning`, web PHP upload and POST limits, concurrent ticket claims (A04),
confirmation of the deployed commit, certificate renewal before 12 January 2027.

Requires a business decision: personal-data retention on deletion; whether session bookmarks are
wanted; whether attendees may register for more than one conference; the SDK upgrade that clears
security item A.

Requires release approval: EAS build, TestFlight submission, App Store submission. None was started.

### Known gaps in this delivery

- **Photo removal is not implemented.** The API has no remove-photo endpoint; none was invented.
- Staff screens listed under "targeted fixes only" are not yet on the shared design system.
- The "Role Management" screen lists people and roles but cannot change a role; no API exists for it. Its menu description ("Assign and change user roles") overstates it. Left unchanged, pending a decision.
- An unused `EditAdminModal` remains inside `UserManagementList.tsx`.
- The tab label "Infographics" is tight on 320 pt screens; it is set to shrink to fit, which needs a look on a small device.
- The web build keeps the session in browser storage. Web is a development aid, not a release target.
