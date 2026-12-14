# CAS frontend freeze · 14 December 2026

**Ready for an authorized internal iPhone build against an isolated test API.** Feature development is frozen. This update supersedes the removal and advisory sections of FINAL_VERIFICATION.md. The Laravel repository was used as a read-only reference.

## Attendee photo and API compatibility

- Profile shows an accessible Remove Photo button only with an existing photo and session. Explicit confirmation, loading and an immediate duplicate guard protect the action. The centralized client sends DELETE /api/profile/photo with the current Sanctum bearer and Accept application/json, without body, query, path or user ID parameters. The server requires a verified, approved attendee.
- HTTP 200 with {"success":true,"data":{"photo_url":null}} clears the photo, preserves other profile fields, updates the session snapshot and restores initials. Repeating the operation is safe. The app invalidates stale profile requests, advances avatar cache keys, clears memory images and refreshes directory and bookmark data. Existing private URL restrictions remain.
- 401 uses normal session expiry. For 403, 422, 500 or uncertain delivery, a current-session GET /api/me reconciles the result. Without confirmed absence the existing photo remains and retry is available. Camera, library and replacement workflows are unchanged.
- Initial reset and resend copy is neutral and eligibility-based. Invalid email returns a generic correction. Existing 422 handling already displays errors.photo and assigns ticket rejection text to Ticket Reference. The concurrent rejection mapping was reviewed in source. The prior backend verification covered the MySQL race. This frontend run did not repeat it. XLSX import and Super Admin creation of Admins passed unchanged.

## Verification

| Check | Evidence |
| --- | --- |
| npm run typecheck and npx eslint src integration metro.config.js | Passed after guarding an optional token |
| npm test -- --runInBand | 99 passed in 12 suites, including removal, stale refresh, failure and retry, cache, initials, request contract and reset copy |
| npm run test:integration | 29 completed on disposable SQLite Laravel with current local runtime files, synthetic accounts, local mail logs and real Expo encoding. 28 assertion-based cases and one CSV diagnostic. CSV remained rejected. Verified repeated removal, staff denial, private 404s, reset parity and the recreated truncated JPEG 422. Server stopped and test copy removed. |
| Offline headless Chrome | Intercepted all requests. Profile query decoding, cancellation, simulated 500, retry, removal and reload passed. |
| npx expo-doctor and npx expo install --check | 21/21 passed and dependencies up to date |
| npx expo export --platform ios --source-maps --max-workers 3 | Hermes export passed. Maps are local verification artifacts only. |

## Dependency review

npm audit --json fell from 42 findings including 3 critical to 36 including 0 critical, 10 high and 26 moderate. Counts include dependent packages. Targeted in-range updates covered cross-spawn, shell-quote, websocket-driver and its extension dependency, ws, xmldom, terser and one minimatch copy. No forced upgrades.

The initial iOS map included decode-uri-component 0.2.2 via Expo Router and query-string. The [URL decoding denial-of-service advisory](https://github.com/advisories/GHSA-qr28-fpjm-wq7f) is relevant to incoming links. A scoped Metro adapter supplies patched 0.5.1 to the CommonJS caller. The old nested decoder remains in the Node dependency graph. The final iOS map contains the patched decoder and adapter, with no source files from the vulnerable nested decoder, Firebase Firestore's Node gRPC package, Metro image-size, legacy glob or flagged minimatch installation. These five advisory sources still require upstream tooling updates or review before release. Restrict tooling to trusted inputs and keep development servers private. Source maps do not assess native binaries. Use a supported Node version meeting the Firebase engine requirement of 24.12.0 or newer. Local checks ran on 24.11.0 with engine warnings.

## Freeze file list

- src/Screen/User/ — UserProfileScreen.tsx, UserPeopleScreen.tsx, UserSavedScreen.tsx, UserForgetPasswordScreen.tsx, VerifyEmailScreen.tsx
- src/context/AuthContext.tsx, src/components/ui/Avatar.tsx, src/services/api.ts
- src/__tests__/ — auth.test.tsx, http.test.ts, resetConfirmation.test.tsx (new)
- integration/local-api.itest.ts, package.json, package-lock.json, metro.config.js (new), src/utils/queryDecoder.cjs (new), docs/FRONTEND_FREEZE.md (new)

## Release gates

Use a fresh internal client including the previously added native modules. This change adds no native dependency. Existing Expo identity, iOS identifier, EAS profiles, branding and permissions are unchanged. Verify the authorized HTTPS test URL explicitly because the default is production. On iPhone exercise camera and limited library access, replacement, cancel and retry, removal during connectivity loss, restart, another authorized viewer, VoiceOver, reset mail and deep links. Confirm production deployment of the updated Laravel endpoints, authenticated smoke-test authorization, dependency risk acceptance, retention sign-off and credential incident follow-up before release. No cloud build, TestFlight submission, push or deployment was performed.
