# CAS runtime reliability and release checks

## Reported incident

On December 15, 2026 the public production GET /api/conferences returned 200. GPT has status active, event date October 6 and an inclusive September 5 to December 6, 2026 access window. The Laravel agenda controller uses today's UTC date and the attendee's approved registration. It returns 403 with “Conference is not currently active.” outside the window or when disabled. Missing approved registration produces a different 404. The report matches expiry. No private production account or token was used, so the exact attendee association was not independently observed.

The previous browser export reproduced both the generic Agenda error and Home's partial-load warning with “0 sessions across 0 days”. Home converted rejected agenda requests into an empty array. It used the app icon on a white tile without a loading or failure fallback. Chrome displayed a tiny icon. An iPhone-specific blank image was not reproduced. The replacement uses the existing CAS login asset with initials underneath until loaded. Profile photos retain URL validation, authenticated headers and viewer-scoped memory caching. Failed remote and local previews fall back to initials.

## Isolated Laravel response matrix

Synthetic approved attendee, fixed UTC clock, SQLite in memory. Each row shows HTTP status. The active case includes both date boundaries on the test date.

| Window | Details | Agenda | Infographics | People | Saved |
|---|---:|---:|---:|---:|---:|
| Active, empty agenda | 200 | 200 | 200 | 200 | 200 |
| Future | 200 | 403 | 200 | 200 | 200 |
| Expired | 200 | 403 | 200 | 200 | 200 |
| Disabled | 404 | 403 | 404 | 404 | 200 |

The frontend applies the agenda window consistently across the five attendee tabs, using the response Date header when available and UTC device time otherwise. This adds a metadata check to the tabs. The API still uses status-only filtering on several endpoints. The UI is not an authorization boundary. Any change to server-wide access policy needs a separate business decision. Conference status, dates, backend code, ZIP and manifest are unchanged.

## Corrections

- Keep the branded header and an explicit unavailable message for future, expired, disabled and unlinked conferences. Retry is reserved for recoverable failures. Partial results name the affected section and unavailable metrics remain blank. Successful empty results get distinct copy.
- Loading skeletons, preserved safe refresh data, duplicate request guards, stale ticket and agenda response suppression, disabled bookmark editing when saved status is unknown, and explicit errors for failed notification choices and dashboard metrics.
- Shared accessible toasts, persistent notices, branded confirmation and destructive prompts, native-sheet overlays, field validation and route-level recovery. Native permissions, iOS action sheets and sharing remain system interfaces.
- Common API handling covers authentication, permission, resource, conflict, file size, validation, rate limits, server failures, service outages, cancellation, offline and timeout conditions. Body reads stay within the abort deadline. Malformed JSON and technical messages are filtered. No automatic mutation replay was added.
- Template downloads check the XLSX signature. Imports require an explicit success response. Laravel returns no new-row count, so the refreshed ticket list reports the conference total only. The native fetch contract exposes no transfer-completion event. A combined upload and validation message remains indeterminate until the response. CSV export remains separate. Opening a share sheet does not prove a file was saved.

## Verification

- TypeScript, ESLint, git whitespace checks, Expo Doctor 21/21, iOS JavaScript export and web export passed. Frontend Jest passed 126 tests in 16 suites including 13 added here. Coverage includes UTC boundaries, access failure, empty and malformed data, duplicate confirmation, body timeout and cancellation. Jest warned about the prior ignored .expo/freeze/preflight-archive/package.json sharing the project name.
- Laravel isolated HTTP feature tests passed 74 tests and 570 assertions, including a local-only window regression, template and XLSX validation, registration decisions and mocked push. An initial push fake failed because its synthetic credential was under the disposable API directory. Moving test storage outside that directory respected the server guard and the rerun passed. Separate no-Fileinfo run passed 9 tests and 181 assertions. No backend runtime edits. These checks did not rerun the historical 60-check harness or a full backend regression suite.
- Offline Chrome at 320×640, 320×568 and 390×844 used intercepted fixtures. Login and registration navigation, role guards, Home and Agenda across all window states, empty/partial failure, Infographics reload, People, Saved, failed private image, preference update and sign-out cancellation were exercised. Admin and Super Admin dashboards, Tools, conference list, Watchlist and notifications opened, as did Super Admin's Admin Users route. The staff list tests used empty fixtures. Two missing Super Admin dashboard glyphs were traced to SF Symbol names used as Material names and corrected.
- Chrome reported expected fixture 404s for disabled conference or failed photos and 503s for simulated outages. No uncaught page exceptions or unhandled rejections were observed in the completed role run. The browser tests did not use real production bearer tokens. Device-specific behavior remains open.

## Original client regression coverage

The 37 cases in [the original checklist](CLIENT_UAT_DELIVERY.md) were reviewed for impact. These are evidence groups, not 37 physical-device passes.

| Cases | Coverage and remaining checks |
|---|---|
| 01–09 | Login validation, recovery and role navigation in Chrome. Session and logout unit tests. Test signed installation, keychain migration and offline relaunch. |
| 10–15 | Both staff conference routes, Laravel conference editing, real XLSX template, imports, invalid rows, duplicates, retry and missing Fileinfo. Test Files, iCloud, native multipart and share cancellation. |
| 16–23 | Synthetic registration and approval workflows, Watchlist routes and login handling. Verify real inbox, links and two-device ticket race separately. |
| 24–28 | Availability matrix, Home, Agenda, Infographics, People, Saved, private image fallback and bookmark handling. Test Maps, LinkedIn and refreshed cross-device data. |
| 29–31 | Profile and preference UI, confirmation cancellation, photo and authentication regressions. Test camera, permission changes and disposable-account deletion only with approval. |
| 32–34 | Super Admin controls, both staff tool menus, protected route tests and Laravel role checks. Confirm deep links on device. |
| 35–37 | Browser tab selection, status feedback, timeout and cancellation tests. Verify iPhone safe areas, keyboard, date controls, VoiceOver, largest text, reduced motion, both system appearances and interruptions. |

## Release decision

Use a controlled internal iPhone build with an authorized open conference for acceptance. Do not rely on GPT for active-session testing. Confirm hosted Fileinfo support for photos, imports and account deletion, real file transfer and sharing, signing and APNs/FCM on consented test devices. No live notification, production write, deployment, cloud build, submission or Git push was performed. No dependency or identity changes. No new backend checksum applies.

## Files changed in this pass

Excludes prior uncommitted UAT and Firebase work and ignored local verification artifacts.

- `src/Screen/Admin/AdminDashboardScreen.tsx`
- `src/Screen/Admin/AdminEventsScreen.tsx`
- `src/Screen/Admin/AdminNotificationsScreen.tsx`
- `src/Screen/Admin/AdminPeopleScreen.tsx`
- `src/Screen/Admin/AdminToolsScreen.tsx`
- `src/Screen/Common/PeopleDirectory.tsx`
- `src/Screen/SuperAdmin/AdminEditScreen.tsx`
- `src/Screen/SuperAdmin/AdminUsers.tsx`
- `src/Screen/SuperAdmin/SuperAdminDashboardScreen.tsx`
- `src/Screen/SuperAdmin/SuperAdminToolsScreen.tsx`
- `src/Screen/SuperAdmin/UserManagementList.tsx`
- `src/Screen/User/UserAgendaScreen.tsx`
- `src/Screen/User/UserChartsScreen.tsx`
- `src/Screen/User/UserDashboardScreen.tsx`
- `src/Screen/User/UserPeopleScreen.tsx`
- `src/Screen/User/UserProfileEditScreen.tsx`
- `src/Screen/User/UserSavedScreen.tsx`
- `src/__tests__/runtime.test.ts`
- `src/app/_layout.tsx`
- `src/components/AttendeeDetailSheet.tsx`
- `src/components/ui/Avatar.tsx`
- `src/components/ui/FeedbackHost.tsx`
- `src/components/ui/LinkedInButton.tsx`
- `src/components/ui/StateView.tsx`
- `src/hooks/useApiData.ts`
- `src/services/api.ts`
- `src/services/conferenceAccess.ts`
- `src/services/http.ts`
- `src/utils/dates.ts`
- `src/utils/dialogs.ts`
- `docs/RUNTIME_RELIABILITY.md`
