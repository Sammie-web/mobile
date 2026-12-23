# Neybor web app

Build from the mobile repository with Node.js and npm.

```sh
npm ci
EXPO_PUBLIC_API_BASE_URL=https://neybor-api.onrender.com/api/v1 npm run build:web
```

On PowerShell, set `$env:EXPO_PUBLIC_API_BASE_URL` before running the build.
The output is `dist/`. Preview it with `node scripts/serve-web.mjs`.

For Cloudflare Pages, use the mobile repository, build command
`npm ci && npm run build:web`, and output directory `dist`. Set
`EXPO_PUBLIC_API_BASE_URL` to the HTTPS Laravel API URL ending in `/api/v1`
in the Pages build environment. The URL is embedded at build time.
Add the exact Pages origin to the Laravel `CORS_ALLOWED_ORIGINS` environment
variable alongside the existing admin and prelaunch origins, then redeploy the API.

On iPhone, open the HTTPS site in Safari, tap Share, and choose Add to Home Screen.
The app can open its cached shell offline. Sign-in, bookings, maps and payments
require a network connection. Browser sessions are tab-scoped and may require
signing in again after closing the app. Native Expo push alerts are unavailable
on the web; account activity remains available in the app.
