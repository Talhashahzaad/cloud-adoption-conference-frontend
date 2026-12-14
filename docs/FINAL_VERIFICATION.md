# CAS Conference App · Independent completion review
14 December 2026 · iOS first · comparison against frontend 4d33ac3

**Decision — proceed to an authorized internal iPhone test build with an isolated HTTPS test API.** No signed build, device pass, TestFlight submission or production acceptance is implied. Set EXPO_PUBLIC_API_URL to the authorized test origin ending in /api and verify the effective URL before any mutation. Missing or invalid configuration falls back to production. No authenticated production tests were run.

## Basis and changes

The clean workspace was the earlier v1 app. I imported the changed source, manifests, lint configuration, tests and report from the extracted CAS-Conference-App-UAT-Remediation/CAC_claude delivery in Downloads. I compared the original screens, read the December 7 workbook, June scope PDF, Claude report and Laravel handoff, and verified local Laravel HEAD f9bdf96508c563bdb2f775faed28d9278bbf6f14. I did not find a separate latest production verification report. Deployment parity and production findings remain unverified. Laravel was read-only. Tests used an archive of that commit with copied dependencies, a new SQLite file, log mail and synthetic records. The loopback server was stopped.

The prior report is historical. Its 91 unit checks reproduced. Its original browser script and screenshots were absent. The new offline Chrome smoke test is independent. Its 27 integration cases include two observations with string-only assertions. Do not count those as validation passes. Native and web exports were independently built. The online Doctor result supersedes the earlier offline result.

## UAT evidence and residual risk

| Cases | Evidence and changes |
| --- | --- |
| 08–09 | Native storage uses SecureStore with device-only accessibility. Migration removes legacy plaintext. Cached roles restore immediately, temporary failures preserve sessions and a confirmed current-token 401 ends them. Tests cover restoration, stale 401s and logout. Serialized keychain changes, early cleanup and session checks prevent delayed writes, logout, profile edits and deletion from changing a later account. A storage failure can still prevent persistence. Web storage is for development. |
| 13–15 | Template download, 25-row XLSX import, pagination, invalid rows and non-spreadsheets exercised locally. DocumentPicker copies a single selection to cache. XLSX, XLS and CSV use extension-specific MIME types and the trimmed filename. Empty or known sizes above 10 MiB are refused. Unknown size relies on the server. Picker and submission use an immediate lock. 422 row messages and 413 including HTML error pages have separate handling. |
| 16–23 | Local self-registration, invalid input and ticket, verification and tampered link, resend, pending login, watchlist approval and approved sign-in exercised. Optional fields follow the newer API handoff despite broader mandatory-field wording in scope v1. The log mailer establishes link handling only. |
| 26–28 | /charts maps to Infographics by route. Directory, detail and saved entries use LinkedIn independently of bookmark state with HTTPS host validation. Local API checks exercised directory, bookmarks and authorized image access. Native browser handoff remains open. |
| 29–31 | One API base replaces per-endpoint configuration. Local profile update, upload, protected fields, password changes, incorrect and correct deletion passwords, rejected login after closure and retained registration history exercised. Deletion clears local state after confirmation. A lost response triggers /me reconciliation and now displays uncertainty. A separate 401 can expire a session. Soft deletion retains user and administrative data. |
| 32–34 | Super Admin uses the shared conference manager. Local creation of Admin and conference succeeded, duplicate email produced validation and unauthorized roles were refused. Stack.Protected groups gate deep links. Unit checks enumerate route declarations and roles. Creation of a new Super Admin role is outside the reported Admin-creation case. |
| 35–37 | Request sequence guards, offline restoration, timeout and error handling reviewed. Shared tokens now cover the remaining staff and reset screens. Staff tabs grow, Tools scrolls, and tab selection has an explicit accessibility attribute. Light appearance is intentional. Visual and keyboard acceptance still requires iOS. |

## Uploads and photo contract

The SDK 57 Expo FormData encoder accepts a file part exposing bytes(). The app opens the picked URI through expo-file-system File, retains uri/name/type and uses a browser File on web. The request layer adds the bearer token, leaves multipart Content-Type and boundary to fetch, and rejects redirects. The integration harness used the real Expo encoder, a disk adapter and Node HTTP. It did not exercise native providers, iOS networking or picker permissions.

Camera and system library selection feed ImageManipulator JPEG preparation with resizing and compression to 2 MiB or less. The server permits decodable JPEG, PNG or static WebP up to 4096 px per axis. POST /profile uses _method=PUT with required text fields and photo. The selected preview is temporary. Successful replacement increments the image version. Avatar now restricts credentials to the configured profile and numeric registration photo paths, requests JSON errors first, and uses viewer-specific memory caching. The API and avatar reject unrelated origins. App session cleanup also removes the cached attendee report. Copies deliberately shared outside the app remain external.

**No remove-only contract exists.** routes/api.php, UpdateProfileRequest, AuthController, ProfilePhoto, AttendeeAccountController, AttendeeAccountTest and UAT_FRONTEND_HANDOFF.md agree. Null or omission preserves the file. A supplied file replaces it. GET /profile/photo uses the caller and GET /attendees/{registration}/photo checks registration access. DELETE /me closes the account and removes the file. There is no documented clear flag or photo DELETE route. An independent removal action needs an explicit backend operation and response returning null photo_url. No endpoint was invented. Eight isolated account tests covered replacement, access, rejected uploads, rollback and deletion.

## Backend findings

| Observation | Classification and sanitized reproduction |
| --- | --- |
| CSV import | Confirmed local compatibility defect against the advertised validation list. ImportTicketRequest permits xlsx,xls,csv. A two-column ticket_reference,ticket_holder_email file with a valid synthetic row returned 422 listing those same types. The workbook calls for the Excel template. Separate business approval of CSV was not established. Use XLSX for UAT. |
| Truncated JPEG | Confirmed environment-dependent validation gap. PHP 8.3.16 with GD accepted a JPEG shortened by 100 bytes. Other corrupt and oversized fixtures were rejected and the previous image survived. Decodability alone does not prove completeness. Verify production GD policy before extrapolating. |
| Forgot password | Confirmed response discrepancy. A seeded address returned 200 and an unknown synthetic address 422. ForgotPasswordRequest uses an existence rule excluding deleted accounts. Generic frontend confirmation cannot equalize server responses. |
| File authentication | Reproduced Laravel content negotiation locally. Invalid synthetic bearer on the template route with image-only Accept returned 302, with application/json first returned 401. File downloads now request JSON errors first. No evidence of hosting failure. |
| Additional TC32 report | No local reproduction of the reported 500 on Super Admin creating an Admin. Current controller path succeeded, duplicate and permission checks worked. Production status unknown. No basis for a speculative backend patch. |

## Configuration and release gates

SDK 57.0.34, React Native 0.86.3, app 1.0.0, iOS com.lifesciencesdreamin.conference, existing project d3c23a1c-1856-49cd-ba1d-560146fc6d4d. Existing Firebase files, signing settings, remote version source, internal development and preview profiles and auto-increment production profile preserved. Claude added SecureStore, ImagePicker and ImageManipulator, camera and photo permission descriptions, no picker microphone permission, Jest and lint tooling. Online compatibility alignment updated Expo, build-properties, constants, dev-client, notifications, router, sharing, splash-screen and Jest typings. No new Expo project.

- Require a rebuilt native client. On a small iPhone and a current iPhone, test a clean install and a v1 upgrade, lock and unlock, force-quit, offline relaunch, token revocation, account switching, deletion, deep links and back history for each role.
- Exercise Files and iCloud XLSX, cancellation, rapid taps, bad rows, size limits, 413 and retry. Exercise camera, limited and denied library access, HEIC, JPEG replacement, another authorized viewer, logout and stale thumbnails. Check report sharing and cache cleanup.
- Verify real mail and reset links in an authorized test environment, notifications, APNs and device-token reassignment, LinkedIn, agenda dates, watchlist, Admin edit and status controls, VoiceOver, largest Dynamic Type, keyboard, safe areas and system dark appearance. Smoke-test existing Android behavior.
- Before release resolve retention and disclosure, outstanding backend findings, infrastructure limits, production release evidence and authenticated retest authorization. Review broader legacy scope such as configurable registration fields and notification preferences separately from this UAT verification. No production mutations or cloud submissions were made.
- npm audit reported 27 moderate, 12 high and 3 critical advisories. The critical entries were transitive cross-spawn, shell-quote and websocket-driver. Runtime reachability has not been independently established. Triage before release. The installed Node 24.11.0 also triggered Firebase engine warnings requiring at least 24.12.0. Use a compatible build environment. No forced upgrades were applied.

## Verification log

| Command | Result |
| --- | --- |
| npm test -- --runInBand | Claude baseline 91 passed. Final 94 passed in 11 suites. Added stale profile/deletion, delayed logout and private image allowlist tests. Context runs in a renderer with mocked native storage, networking and push. Route checks also inspect source. |
| npm run typecheck | Passed. A stale ignored v1 router declaration initially rejected two new routes. Removed that cache from the type input. All current routes were checked against navigation and exported. |
| npx eslint src integration and npx eslint integration/web-smoke.cjs | Passed. |
| npm run test:integration | Sandbox initially could not reach loopback. With local access 27 cases completed, 25 substantive checks and 2 diagnostics as detailed above. Real service requests used only 127.0.0.1:8765. The local-origin guard also covers signed mail links and transport requests. This run preceded final UI, private-image URL and cache refinements. |
| php vendor/bin/phpunit tests/Feature/AttendeeAccountTest.php | Passed 8 tests with 180 assertions in the disposable copy after configuring separate storage, array cache and mail, and SQLite in memory. |
| npx expo install --check, npx expo install --fix, npx --yes expo-doctor | Offline versions were inconclusive. Online Doctor initially passed 20/21 with nine compatibility mismatches. Final online checks reported dependencies up to date and 21/21 passed. |
| npx expo export --platform all --max-workers 3 --output-dir dist/verified | Successful iOS and Android Hermes bundles and 38 static web routes including framework routes. Scans for private-key markers and integration credential markers found none. Existing Firebase client configuration is public application metadata. Do not place server credentials in public environment variables. |
| node integration/web-smoke.cjs | Passed with external Playwright and Chrome at 320 × 640. All requests were intercepted and only local export files served. Exercised empty and invalid login, reset, staff login switch, registration navigation, protected deep link, cached attendee navigation, Infographics selection and reload, and both staff Home/Tools tabs. The first run exposed a missing selected state on web. Retesting passed after the explicit ARIA fix. No assertion of equivalence to Claude’s 11 flows. |
| npm audit --json | 42 advisories, detailed above. |

## Route and design inventory

The 36 application routes below are grouped by role. The same screen can back multiple routes. Coverage describes source usage and the smoke checks above. Pixel-level approval across all screens and accessibility sizes remains pending.

| Area | Routes | Shared treatment |
| --- | --- | --- |
| Entry and authentication | index, admin-login, register, forget-password, verify-email | Sign-in, recovery, form labels, errors, keyboard handling and verification states |
| Attendee | dashboard, agenda, charts, people, saved, profile, profile-edit, change-password, delete-account | Attendee tab bar, cards, directory, avatars, LinkedIn, date controls, shared password form and confirmation |
| Admin | admin-dashboard, admin-events, admin-people, admin-all-people, admin-tools, admin-notifications, admin-profile, admin-profile-edit, admin-change-password | Staff tabs, conferences, ticket picker and validation report, agenda editor, watchlist, directory, report sharing, notifications and profile forms |
| Super Admin | superadmin-dashboard, superadmin-events, superadmin-people, superadmin-tools, superadmin-notifications, superadmin-users, superadmin-user-list, superadmin-admin-users, superadmin-admin-create, superadmin-admin-edit, superadmin-role-management, superadmin-profile, superadmin-change-password | Shared staff conference, people, notification and password screens, staff tabs, user lists, detail modals, Admin forms and roles |

The original estimate of 16 migrated screens depends on counting wrappers. The final screen-module list distinguishes direct use from delegation. Existing brand assets, native system fonts and role-specific layouts were retained. Shared sizing, foreground contrast, borders, spacing and type replace repeated staff literals. Some bespoke controls and decorative styles remain. Tools and export are embedded workflows. No separate reports route was added.

- AdminAllPeopleScreen — theme tokens
- AdminBottomNav — theme tokens
- AdminChangePasswordScreen — shared form or component
- AdminDashboardScreen — theme tokens
- AdminEventsScreen — theme tokens
- AdminLoginScreen — theme tokens
- AdminNotificationsScreen — theme tokens
- AdminPeopleScreen — theme tokens
- AdminProfileEditScreen — theme tokens
- AdminProfileScreen — theme tokens
- AdminToolsScreen — theme tokens
- PeopleDirectory — theme tokens
- AdminCreateScreen — theme tokens
- AdminEditScreen — theme tokens
- AdminUsers — theme tokens
- RoleManagement — theme tokens
- SuperAdminDashboardScreen — theme tokens
- SuperAdminProfileScreen — theme tokens
- SuperAdminToolsScreen — theme tokens
- SuperAdminUserManagementScreen — theme tokens
- UserList — theme tokens
- UserManagementList — theme tokens
- DeleteAccountScreen — theme tokens
- UserAgendaScreen — theme tokens
- UserChartsScreen — theme tokens
- UserDashboardScreen — theme tokens
- UserForgetPasswordScreen — theme tokens
- UserLoginScreen — theme tokens
- UserPeopleScreen — theme tokens
- UserProfileEditScreen — theme tokens
- UserProfileScreen — theme tokens
- UserRegistrationScreen — theme tokens
- UserSavedScreen — theme tokens
- VerifyEmailScreen — theme tokens

## File changes against v1

The four retired Super Admin modules had no remaining source, import or route references. Events and People delegate to shared Admin variants. The obsolete tracked web export was moved to ignored local storage. Generated builds, installed packages, ignored local configuration and test scratch files are excluded.

### Added (49)

- .env.example
- docs/FINAL_VERIFICATION.md
- docs/UAT_REMEDIATION_REPORT.md
- eslint.config.js
- integration/README.md
- integration/jest.config.js
- integration/local-api.itest.ts
- integration/web-smoke.cjs
- src/Screen/User/DeleteAccountScreen.tsx
- src/__tests__/auth.test.tsx
- src/__tests__/dates.test.ts
- src/__tests__/env.test.ts
- src/__tests__/http.test.ts
- src/__tests__/links.test.ts
- src/__tests__/misc.test.ts
- src/__tests__/multipart.test.ts
- src/__tests__/profileImage.test.ts
- src/__tests__/routeGuards.test.ts
- src/__tests__/sessionStorage.test.ts
- src/__tests__/validation.test.ts
- src/app/change-password.tsx
- src/app/delete-account.tsx
- src/components/AttendeeDetailSheet.tsx
- src/components/AttendeeTabBar.tsx
- src/components/ChangePasswordForm.tsx
- src/components/ui/Avatar.tsx
- src/components/ui/Banner.tsx
- src/components/ui/Button.tsx
- src/components/ui/DateField.tsx
- src/components/ui/LinkedInButton.tsx
- src/components/ui/ScreenHeader.tsx
- src/components/ui/StateView.tsx
- src/components/ui/TextField.tsx
- src/config/env.ts
- src/hooks/useApiData.ts
- src/hooks/useBookmarkToggle.ts
- src/services/fileShare.ts
- src/services/http.ts
- src/services/multipart.ts
- src/services/photoPicker.ts
- src/services/sessionStorage.ts
- src/theme/tokens.ts
- src/utils/dates.ts
- src/utils/dialogs.ts
- src/utils/links.ts
- src/utils/loginErrors.ts
- src/utils/people.ts
- src/utils/profileImage.ts
- src/utils/validation.ts

### Modified (48)

- .gitignore
- app.json
- package-lock.json
- package.json
- src/Screen/Admin/AdminAllPeopleScreen.tsx
- src/Screen/Admin/AdminBottomNav.tsx
- src/Screen/Admin/AdminChangePasswordScreen.tsx
- src/Screen/Admin/AdminDashboardScreen.tsx
- src/Screen/Admin/AdminEventsScreen.tsx
- src/Screen/Admin/AdminLoginScreen.tsx
- src/Screen/Admin/AdminNotificationsScreen.tsx
- src/Screen/Admin/AdminPeopleScreen.tsx
- src/Screen/Admin/AdminProfileEditScreen.tsx
- src/Screen/Admin/AdminProfileScreen.tsx
- src/Screen/Admin/AdminToolsScreen.tsx
- src/Screen/Common/PeopleDirectory.tsx
- src/Screen/SuperAdmin/AdminCreateScreen.tsx
- src/Screen/SuperAdmin/AdminEditScreen.tsx
- src/Screen/SuperAdmin/AdminUsers.tsx
- src/Screen/SuperAdmin/RoleManagement.tsx
- src/Screen/SuperAdmin/SuperAdminDashboardScreen.tsx
- src/Screen/SuperAdmin/SuperAdminProfileScreen.tsx
- src/Screen/SuperAdmin/SuperAdminToolsScreen.tsx
- src/Screen/SuperAdmin/SuperAdminUserManagementScreen.tsx
- src/Screen/SuperAdmin/UserList.tsx
- src/Screen/SuperAdmin/UserManagementList.tsx
- src/Screen/User/UserAgendaScreen.tsx
- src/Screen/User/UserChartsScreen.tsx
- src/Screen/User/UserDashboardScreen.tsx
- src/Screen/User/UserForgetPasswordScreen.tsx
- src/Screen/User/UserLoginScreen.tsx
- src/Screen/User/UserPeopleScreen.tsx
- src/Screen/User/UserProfileEditScreen.tsx
- src/Screen/User/UserProfileScreen.tsx
- src/Screen/User/UserRegistrationScreen.tsx
- src/Screen/User/UserSavedScreen.tsx
- src/Screen/User/VerifyEmailScreen.tsx
- src/app/_layout.tsx
- src/app/index.tsx
- src/app/superadmin-events.tsx
- src/app/superadmin-people.tsx
- src/components/ExportDataLoader.tsx
- src/components/SuperAdminTabBar.tsx
- src/context/AuthContext.tsx
- src/hooks/useAttendeeDataExport.ts
- src/services/api.ts
- src/services/pushNotifications.ts
- tsconfig.json

### Removed (37)

- .expo-route-check/+not-found.html
- .expo-route-check/_expo/.routes.json
- .expo-route-check/_expo/static/js/web/entry-96b747932c20dfb85b94bdab124e7f5a.js
- .expo-route-check/_sitemap.html
- .expo-route-check/admin-all-people.html
- .expo-route-check/admin-change-password.html
- .expo-route-check/admin-dashboard.html
- .expo-route-check/admin-events.html
- .expo-route-check/admin-login.html
- .expo-route-check/admin-people.html
- .expo-route-check/admin-profile-edit.html
- .expo-route-check/admin-profile.html
- .expo-route-check/admin-tools.html
- .expo-route-check/agenda.html
- ".expo-route-check/assets/assets/expo.icon/Assets/Logo White.341a563f148e3555016da61bd8108de3.svg"
- .expo-route-check/assets/assets/images/icon.4f38d9a02b1dcfabc4baa52ca7abae77.png
- .expo-route-check/charts.html
- .expo-route-check/dashboard.html
- .expo-route-check/favicon.ico
- .expo-route-check/forget-password.html
- .expo-route-check/index.html
- .expo-route-check/people.html
- .expo-route-check/profile-edit.html
- .expo-route-check/profile.html
- .expo-route-check/register.html
- .expo-route-check/saved.html
- .expo-route-check/superadmin-dashboard.html
- .expo-route-check/superadmin-events.html
- .expo-route-check/superadmin-people.html
- .expo-route-check/superadmin-profile.html
- .expo-route-check/superadmin-tools.html
- .expo-route-check/superadmin-users.html
- .expo-route-check/verify-email.html
- src/Screen/SuperAdmin/SeatManagement.tsx
- src/Screen/SuperAdmin/SuperAdminEventsScreen.tsx
- src/Screen/SuperAdmin/SuperAdminPeopleScreen.tsx
- src/Screen/SuperAdmin/SuperAdminProfileEditScreen.tsx
