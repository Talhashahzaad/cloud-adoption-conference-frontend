# Internal TestFlight readiness · 15 December 2026

**Conditional go for a signed build after approval.** No local build-blocking defect found. No application, backend, dependency, signing or EAS settings changed. No cloud build, submission or push performed. Prior freeze evidence includes 99 unit tests, 28 integration checks plus a CSV observation, TypeScript, ESLint, Doctor 21/21 and an iOS export. Those results were reviewed, not rerun.

## Preflight

| Check | Finding |
| --- | --- |
| Expo | Local identity matches Git 4d33ac3 and live EAS project info. CloudAdoptionConferenceApp · @cloud-adoption-solutions/cloud-adoption-conference-app · d3c23a1c-1856-49cd-ba1d-560146fc6d4d |
| Apple | com.lifesciencesdreamin.conference matches the prior EAS store build, app config and Firebase iOS plist. Submit company remains Cloud Adoption Solutions, LLC. Successful submissions 2 and 4 both targeted [App Store Connect 6834143464](https://appstoreconnect.apple.com/apps/6834143464/testflight/ios). Neither ascAppId nor appleTeamId is pinned in eas.json. Confirm the existing team and app in the interactive prompts. Current signing credentials, Apple agreements and live build availability were not independently verified. |
| Version | Store profile production. Version 1.0.0, latest finished EAS store build 4 and current remote counter 4. Expect 5 if no intervening allocation. Leave the local build number unset. Development and preview use internal distribution and are unsuitable for TestFlight. |
| API | https://api.lifesciencesdreamin.com/api is the code fallback and appears in the frozen Hermes bundle. No local EXPO_PUBLIC_API_URL override. EAS production project and account listings showed no EXPO_PUBLIC_API_URL. The legacy EXPO_PUBLIC_LOGIN_URL is unused. Production deployment checks were supplied by the client. No live authenticated requests made. |
| Native | SDK 57, React Native 0.86.3. ImagePicker, ImageManipulator, SecureStore, document picker, file system, sharing, Firebase app/messaging, notifications and date picker included. Expo introspection showed camera and library prompts, production APS entitlement and remote notification background mode. No picker microphone permission. Confirm signing capabilities on device. Use Node 24.12+ in the supported 24.x line to avoid the prior Firebase engine warning. |
| Packaging | Local EAS archive inspection matched all current source and assets. No real .env, signing keys, credentials file, private-key markers, database or logs found. Firebase client metadata and .env.example are expected. Test sources are in the build-worker archive. The iOS source map excludes test modules and the Hermes scan found no fixture markers or local test API. React Native includes a localhost:8081 dev-server fallback string. No app source uses a development host. Recheck the signed IPA before distribution. |
| Git | talha at 4d33ac3, aligned with locally recorded origin/talha. Before this report, 48 modified, 37 deleted and 53 untracked files. No staged changes, conflicts or diff-check errors. The frozen work is local. Build here after review or capture it in a reviewed local commit. Building from the remote branch alone would omit it. |

## Commands for the release owner

Run each stage separately in PowerShell after the corresponding approval. Use the existing Expo project and Apple team. Stop if prompted to create a project, register another app or replace credentials unexpectedly.

~~~powershell
Set-Location 'C:\Talha\Native\CloudAdoptionConferenceApp'
git status --short --branch
git diff --check
npx --yes eas-cli@28.3.1 project:info
npx --yes eas-cli@28.3.1 build:version:get --platform ios --profile production --non-interactive

# Only after build approval
npx --yes eas-cli@28.3.1 build --platform ios --profile production --wait

# Only after submission approval. Use the UUID printed by that successful build.
$buildId = Read-Host 'Approved EAS iOS build UUID'
npx --yes eas-cli@28.3.1 build:view $buildId
# Verify the store profile, bundle identifier, version and build number before continuing.
npx --yes eas-cli@28.3.1 submit --platform ios --profile production --id $buildId --wait
~~~

After Apple processing, verify the build on TestFlight app 6834143464, resolve any compliance prompts and assign only the intended internal group if automatic distribution is disabled. Check group auto-distribution before submission. See [Expo version management](https://docs.expo.dev/build-reference/app-versions/) and [iOS submission](https://docs.expo.dev/submit/ios/).

## Physical iPhone acceptance sheet

All cases are pending. Record tester, iPhone model, iOS version, build, API environment, result and redacted evidence for each. Use a small and a current iPhone. The production profile targets live data. Use approved disposable identities, tickets, inboxes and a dedicated conference only with authorization. Otherwise mark write, mail, notification and destructive cases blocked and run them against an isolated build. Never use a real attendee account. Run TC31 last.

| Done | Case | Action and expected result |
| --- | --- | --- |
| [ ] | TC-01 | Install from TestFlight and launch cleanly to sign-in. Also upgrade a signed-in build 4 device and verify session migration. |
| [ ] | TC-02 | Sign in as Admin. Confirm Admin home and Events tab. |
| [ ] | TC-03 | Sign in as Super Admin. Confirm correct dashboard and Users menu. |
| [ ] | TC-04 | Existing attendee opens their assigned conference. |
| [ ] | TC-05 | Wrong password gives a clear error without creating a session. |
| [ ] | TC-06 | Blank and malformed login fields show inline errors and prevent submission. |
| [ ] | TC-07 | Request reset for eligible and unknown addresses. Confirm identical neutral text, malformed-address feedback and resend cooldown. Follow the eligible link and verify the new password. |
| [ ] | TC-08 | Force-quit and reopen each role, online and offline. Confirm correct home, no sign-in flash, and sign-out on confirmed token revocation. |
| [ ] | TC-09 | Sign out and use Back. Switch accounts and verify no previous private images or data. |
| [ ] | TC-10 | Open Admin Events → Conferences and confirm correct records. |
| [ ] | TC-11 | Create a uniquely named active test conference with an open registration window. Verify persisted dates and status. |
| [ ] | TC-12 | Edit details and reopen. Verify changes, including dates across time zones. |
| [ ] | TC-13 | Download the XLSX template to Files. Open in Excel and check holder name, ticket reference and email headings. |
| [ ] | TC-14 | Import a valid XLSX from Files and iCloud. Verify ticket rows in the correct conference, cancellation and no duplicate on rapid taps. Registration follows separately. |
| [ ] | TC-15 | Try missing email, duplicate ID, non-Excel and over-10-MiB files. Confirm useful errors and no partial import. Check 413 and row-level 422 on controlled fixtures. |
| [ ] | TC-16 | Register with matching unused ticket and email. Confirm one registration and verification prompt. |
| [ ] | TC-17 | Omit required fields and mismatch passwords. Confirm errors and retained input. |
| [ ] | TC-18 | Try unknown, mismatched and used tickets. On isolated data race two devices for one ticket. Expect one success, clear rejection and no duplicate. |
| [ ] | TC-19 | Open the full verification link in Safari. Confirm verification, unverified sign-in guidance, resend and expired-link handling. |
| [ ] | TC-20 | Sign in before approval. Confirm pending message and no attendee access. |
| [ ] | TC-21 | Check Watchlist name, email, ticket, conference and verification status. |
| [ ] | TC-22 | Approve once. Confirm departure from pending list. Use another fixture to verify rejection. |
| [ ] | TC-23 | Approved attendee signs in to the ticket’s conference. |
| [ ] | TC-24 | Verify Home title, dates, venue, content and map handoff. |
| [ ] | TC-25 | Check Agenda dates, times, rooms and speakers against the conference schedule. |
| [ ] | TC-26 | Open Infographics from Home and Saved. Confirm readable data and selected tab visually and with VoiceOver. |
| [ ] | TC-27 | Search attendees, open details and LinkedIn before bookmarking. Verify accessible photos and conference isolation. |
| [ ] | TC-28 | Save an attendee, verify thumbnail and LinkedIn in Saved, remove and verify both lists after reload. |
| [ ] | TC-29 | Edit profile, clear optional fields and check read-only conference. Sign out and back in. Complete the photo checks below. |
| [ ] | TC-30 | Test wrong current password and mismatched confirmation. Then change successfully and verify only the new password works. |
| [ ] | TC-31 | Disposable account only. Cancel, try incorrect password, then confirm deletion. Verify cleared session, revoked access, missing private photo, neutral reset and retained staff history. Soft deletion does not erase all data. |
| [ ] | TC-32 | Super Admin manages conferences and approved test Admins. Check create, duplicate email, edit, deactivate/reactivate, role and menu access. |
| [ ] | TC-33 | Attendee cannot reach staff screens by menus, deep links or Back. |
| [ ] | TC-34 | Admin cannot open Super Admin routes or create Admins. |
| [ ] | TC-35 | Exercise all role tabs, Back, modal dismissal and repeated taps. Verify selected state and no dead ends. |
| [ ] | TC-36 | Interrupt connectivity, background and resume. Verify helpful errors, retry and preserved valid session. |
| [ ] | TC-37 | Test system light/dark with intentional light branding, maximum Dynamic Type, VoiceOver, keyboard, long text and safe areas. Confirm controls remain reachable. |

### Additional acceptance checks

- [ ] **Photo lifecycle** — camera grant/denial, limited library, cancellation, HEIC conversion, valid upload and same-URL replacement. Check invalid, corrupt and oversized image rejection with the old photo preserved. Use controlled API fixtures for formats the picker re-encodes.
- [ ] **Remove Photo** — visible only with a photo. Test cancellation, explicit confirmation, busy state, rapid taps, failure and lost-response reconciliation. Confirm initials after reload, relaunch and login. Check directory, bookmarks and another authorized viewer after refresh. Confirm private 404s and successful re-upload.
- [ ] **Staff and privacy** — verify scoped report export via share sheet and logout cleanup. Confirm agenda edits, watchlist changes and restricted historical records.
- [ ] **Push** — use only an approved test audience. Check permission denial/grant, foreground and background delivery, opt-out where available and no cross-account delivery after switching users.
