# CAS client UAT delivery | 15 December 2026

**Ready for a controlled signed build. Native acceptance is open.** No cloud build, submission, push, production request or backend change was made. The local Laravel compatibility implementation and MissingFileinfo tests extend the written handoff. Confirm deployment before promising availability.

## Changes and release impact

- Admin and Super Admin share five create/edit controls. The iOS picker previously opened a second modal inside an existing sheet. It now expands within the form, dismisses the keyboard and uses a calendar at widths of 375 or more and native wheels on narrower phones. Done commits the bounded draft and Cancel discards it. Web uses browser date controls. The notification sheet now scrolls and its controls wrap.
- Conference Date and Active End cannot precede Active Start. Session Date enforces today or later on creation and retains historical edits. These four fields use local YYYY-MM-DD. Schedule preloads local time, supports clearing, rejects invalid or past times and submits an ISO instant. No other editable date fields were found. Duration is free text. Tests exercise the iOS React handlers with the native view mocked. The original iPhone symptom remains to be retested.
- A null photo can mean hidden. Failed removal previously accepted a null refresh as success. Only confirmed deletion now counts. Upload requires a confirmed private photo URL. A 503 releases the pending upload and leaves text available for an explicit second save. Login, initials, text edits and existing camera and library paths remain.
- Without Fileinfo the tested backend hides photos and returns 503 for photo operations, ticket imports and account deletion. The app explains temporary failures. Preload approved tickets for self-registration. Template and report downloads are separate. Retest blocked paths after restoration.

## Verification

TypeScript and ESLint clean. 104/104 unit tests in 13 suites with a 30-second timeout. 29/29 local Jest integration tests including one observational CSV import case. Laravel rejected that CSV fixture by MIME type. Valid XLSX and CSV report download passed with Fileinfo. Separate isolated PHP run without Fileinfo passed 9 tests and 161 assertions. Expo Doctor 21/21, SDK compatibility and iOS and web exports passed. Jest warned about an old duplicate package manifest under ignored .expo/freeze.

Offline Chrome exercised login validation, recovery, registration navigation, role tabs, Infographics reload and both staff creation forms. Reviewed sign-in at 320 pixels and conference and notification layouts at 320 and 390 pixels. No overlap seen in settled samples. No physical iPhone, native keyboard, native file transport, APNs delivery or production acceptance is implied.

## Original workbook and device checklist

All 37 device results remain open. Evidence covers only the portion stated. Use approved synthetic identities and an isolated conference. Record build, iOS version, device, outcome and redacted evidence. Do not mutate live data without approval. Run deletion last.

| Case | Local evidence or limit | Physical check |
|---|---|---|
| TC-01 | Device only | [ ] Install from TestFlight and launch cleanly to sign-in. Also upgrade a signed-in build 4 device and verify session migration. |
| TC-02 | API login, web staff routing | [ ] Sign in as Admin. Confirm Admin home and Events tab. |
| TC-03 | API login, web staff routing | [ ] Sign in as Super Admin. Confirm correct dashboard and Users menu. |
| TC-04 | API approved login | [ ] Existing attendee opens their assigned conference. |
| TC-05 | API wrong password | [ ] Wrong password gives a clear error without creating a session. |
| TC-06 | Web validation | [ ] Blank and malformed login fields show inline errors and prevent submission. |
| TC-07 | API neutral response, web validation. Inbox pending | [ ] Request reset for eligible and unknown addresses. Confirm identical neutral text, malformed-address feedback and resend cooldown. Follow the eligible link and verify the new password. |
| TC-08 | API token, unit session, web reload | [ ] Force-quit and reopen each role, online and offline. Confirm correct home, no sign-in flash, and sign-out on confirmed token revocation. |
| TC-09 | API revocation, unit cleanup | [ ] Sign out and use Back. Switch accounts and verify no previous private images or data. |
| TC-10 | Web route. Live list pending | [ ] Open Admin Events → Conferences and confirm correct records. |
| TC-11 | API both roles, web create controls | [ ] Create a uniquely named active test conference with an open registration window. Verify persisted dates and status. |
| TC-12 | API both roles, picker unit. Edit UI pending | [ ] Edit details and reopen. Verify changes, including dates across time zones. |
| TC-13 | API XLSX. Files pending | [ ] Download the XLSX template to Files. Open in Excel and check holder name, ticket reference and email headings. |
| TC-14 | API XLSX with Fileinfo. Import blocked without it | [ ] Import a valid XLSX from Files and iCloud. Verify ticket rows in the correct conference, cancellation and no duplicate on rapid taps. Registration follows separately. |
| TC-15 | API validation with Fileinfo. Server validation blocked without it | [ ] Try missing email, duplicate ID, non-Excel and over-10-MiB files. Confirm useful errors and no partial import. Check 413 and row-level 422 on controlled fixtures. |
| TC-16 | API self-registration. Existing ticket needed | [ ] Register with matching unused ticket and email. Confirm one registration and verification prompt. |
| TC-17 | API and unit validation | [ ] Omit required fields and mismatch passwords. Confirm errors and retained input. |
| TC-18 | API invalid ticket. Two-device race pending | [ ] Try unknown, mismatched and used tickets. On isolated data race two devices for one ticket. Expect one success, clear rejection and no duplicate. |
| TC-19 | API link and resend. Mail and Safari pending | [ ] Open the full verification link in Safari. Confirm verification, unverified sign-in guidance, resend and expired-link handling. |
| TC-20 | API approval flow. Pending screen pending | [ ] Sign in before approval. Confirm pending message and no attendee access. |
| TC-21 | API list | [ ] Check Watchlist name, email, ticket, conference and verification status. |
| TC-22 | API approval. Rejection UI pending | [ ] Approve once. Confirm departure from pending list. Use another fixture to verify rejection. |
| TC-23 | API assigned conference | [ ] Approved attendee signs in to the ticket’s conference. |
| TC-24 | API data. Maps pending | [ ] Verify Home title, dates, venue, content and map handoff. |
| TC-25 | API session date. Device display pending | [ ] Check Agenda dates, times, rooms and speakers against the conference schedule. |
| TC-26 | API data, web selected tab after reload | [ ] Open Infographics from Home and Saved. Confirm readable data and selected tab visually and with VoiceOver. |
| TC-27 | API independent URL. External handoff pending | [ ] Search attendees, open details and LinkedIn before bookmarking. Verify accessible photos and conference isolation. |
| TC-28 | API bookmark toggle independent of LinkedIn | [ ] Save an attendee, verify thumbnail and LinkedIn in Saved, remove and verify both lists after reload. |
| TC-29 | API text and private photo lifecycle. Photos blocked without Fileinfo | [ ] Edit profile, clear optional fields and check read-only conference. Sign out and back in. Complete the photo checks below. |
| TC-30 | API password change | [ ] Test wrong current password and mismatched confirmation. Then change successfully and verify only the new password works. |
| TC-31 | API deletion with Fileinfo. Blocked without it | [ ] Disposable account only. Cancel, try incorrect password, then confirm deletion. Verify cleared session, revoked access, missing private photo, neutral reset and retained staff history. Soft deletion does not erase all data. |
| TC-32 | API Admin creation, duplicate denial and conferences. Management UI pending | [ ] Super Admin manages conferences and approved test Admins. Check create, duplicate email, edit, deactivate/reactivate, role and menu access. |
| TC-33 | API denial, web unauthenticated redirect, unit guards | [ ] Attendee cannot reach staff screens by menus, deep links or Back. |
| TC-34 | API denial and unit guards | [ ] Admin cannot open Super Admin routes or create Admins. |
| TC-35 | Web subset across roles | [ ] Exercise all role tabs, Back, modal dismissal and repeated taps. Verify selected state and no dead ends. |
| TC-36 | Unit session recovery, web offline message | [ ] Interrupt connectivity, background and resume. Verify helpful errors, retry and preserved valid session. |
| TC-37 | Web layout sample only | [ ] Test system light/dark with intentional light branding, maximum Dynamic Type, VoiceOver, keyboard, long text and safe areas. Confirm controls remain reachable. |

### Additional acceptance checks

- [ ] Both staff roles on small and regular iPhones. Open all five fields from a focused keyboard, cancel, confirm, save and reopen. Try reversed bounds, midnight, DST, manual send and a scheduled test. Confirm exact dates and local time.
- [ ] Simulate a 503, verify initials and text-only retry, then verify restored functionality.
- [ ] **Photo lifecycle** — camera grant/denial, limited library, cancellation, HEIC conversion, valid upload and same-URL replacement. Check invalid, corrupt and oversized image rejection with the old photo preserved. Use controlled API fixtures for formats the picker re-encodes.
- [ ] **Remove Photo** — visible only with a photo. Test cancellation, explicit confirmation, busy state, rapid taps, failure and lost-response reconciliation. Confirm initials after reload, relaunch and login. Check directory, bookmarks and another authorized viewer after refresh. Confirm private 404s and successful re-upload.
- [ ] **Staff and privacy** — verify scoped report export via share sheet and logout cleanup. Confirm agenda edits, watchlist changes and restricted historical records.
- [ ] **Push** — use only an approved test audience. Check permission denial/grant, foreground and background delivery, opt-out where available and no cross-account delivery after switching users.

- [ ] Confirm notification permissions and opt-out in iOS Settings. A dedicated in-app subscription switch was not verified. Verify report opening, sharing and cancellation. Confirm the branded light layout under both system appearances.

## Files changed in this pass

- src/components/ui/DateField.tsx
- src/utils/dates.ts
- src/Screen/Admin/AdminEventsScreen.tsx
- src/Screen/Admin/AdminNotificationsScreen.tsx
- src/Screen/User/UserProfileScreen.tsx
- src/Screen/User/UserProfileEditScreen.tsx
- src/Screen/User/DeleteAccountScreen.tsx
- src/context/AuthContext.tsx
- src/__tests__/auth.test.tsx
- src/__tests__/dateField.test.tsx
- docs/CLIENT_UAT_DELIVERY.md

## Signed build after approval

Existing cloud-adoption-solutions/cloud-adoption-conference-app, project d3c23a1c-1856-49cd-ba1d-560146fc6d4d, bundle com.lifesciencesdreamin.conference, version 1.0.0 with remote auto-increment, https://api.lifesciencesdreamin.com/api. Existing App Store Connect reference 6834143464 was not reverified online. Signing and APNs credentials remain to be confirmed. No configuration or dependency changes. Run from the reviewed working tree.

```powershell
npx --yes eas-cli@28.3.1 build --platform ios --profile production --wait
```
