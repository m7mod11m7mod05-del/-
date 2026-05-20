# Ibtekar Platform — Static Preview

This folder serves the prebuilt React/Vite bundle of the Ibtekar Platform
(`منصة الابتكار`) using a tiny zero-dependency Node.js HTTP server with a
single-page-app fallback (so React Router works on every route).

## Run

```bash
node server.mjs
# or
npm start
```

Default URL: `http://localhost:3000`

## What it serves

Static files from `./dist`:

- `index.html` — main entry
- `assets/*.js`, `assets/*.css` — production bundles
- `manifest.webmanifest`, `sw.js`, `registerSW.js` — PWA assets
- `favicon.ico`, `pwa-*.png`, `placeholder.svg`

Any unknown path with no extension is rewritten to `index.html` so the
React Router can take over.

## Notes

- The original platform is a Vite + React + Tailwind + shadcn/ui SPA.
- The full source is in
  `ibtekar_platform/project1/ibtekar_unified_enterprise_auth/`.
- The Node API server (`server/index.js`) is **not** required for the UI
  to render — it only powers backend features (auth, MySQL, etc.). The
  frontend works in offline-preview mode without it.
