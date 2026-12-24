# Runbook — Hijabi Gift Expo app

Local app: `pnpm dev:mobile`. The default API is `http://localhost:4000/api/v1`.

## What the app does

- Register, verify email, sign in, MFA, password reset, refresh, and sign out
- Bag and checkout tagged `MOBILE`. Stock stays on the warehouse, same as web
- Card pay opens Stripe. Success lands on `/app/order/:id`, which opens `hijabigift://order/:id`
- After sign-in, the app stores an Expo push token. Paid, shipped, and ready-to-collect orders send to that token

Verification and reset emails still use the website links. The app can also take the token from those links.

## Store build

`apps/mobile/eas.json` has development, preview, and production profiles. Preview and production set:

- `EXPO_PUBLIC_API_URL=https://hijabigift.com/api/v1`
- `EXPO_PUBLIC_SITE_URL=https://hijabigift.com`

Bundle id and package: `com.hijabigift.app`. Scheme: `hijabigift`.

Still needed before a public listing:

1. Apple Developer and Google Play accounts
2. An Expo/EAS project linked to this app
3. Store screenshots, privacy answers, and the listing itself

Do not invent those accounts or an EAS project id in the repo.

## Push

Tokens are stored on `POST /account/push-tokens`. `EXPO_ACCESS_TOKEN` is optional. Guest checkout has no account, so it does not send push.
