# Local API integration run

`local-api.itest.ts` drives the app's real service layer (`src/services/*`) against a Laravel
backend running **on your own machine**, with multipart bodies produced by the same encoder
Expo's `fetch` uses on a device.

It creates and deletes accounts, imports tickets and uploads photos, so it **refuses to run
against anything other than `localhost` / `127.0.0.1`**. Never point it at production.

```sh
# 1. In a throwaway copy of the backend (SQLite, log mailer):
php artisan migrate:fresh --seed
php artisan serve --host 127.0.0.1 --port 8765

# 2. In this project:
EXPO_PUBLIC_API_URL=http://127.0.0.1:8765/api \
ITEST_SUPER_ADMIN_EMAIL=... ITEST_SUPER_ADMIN_PASSWORD=... \
ITEST_FIXTURES=/path/to/fixtures ITEST_LARAVEL_LOG=/path/to/storage/logs/laravel.log \
npm run test:integration
```

What it does not prove: native file access, the camera and photo picker, HEIC decoding, the
keystore, push notifications, real email delivery, or anything about the production host.
