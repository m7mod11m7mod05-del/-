# Production delta fix report

## Fixed in this package

- `deploy.sh` now runs the canonical migration workflow instead of importing only `migrations/mysql/001_schema.sql`.
  - `npm run migrate`
  - `npm run migrate:check`
  - `npm run deploy:check`
  - `npm run check`
- `docker-compose.yml` binds MySQL to localhost by default via `MYSQL_BIND_ADDRESS=127.0.0.1`, instead of exposing `3306` on all interfaces.
- `.env.example` documents `MYSQL_BIND_ADDRESS`.
- `server/index.js` enables Helmet CSP instead of `contentSecurityPolicy: false`.
- `netlify.toml` and `vercel.json` remove `unsafe-inline` and `unsafe-eval` from `script-src`.

## Already fixed in the uploaded base package

- `scripts/production-readiness-check.mjs` knows migrations `001` through `011`.
- `docs/PRODUCTION_DEPLOYMENT_CHECKLIST.md` lists migrations `001` through `011`.
- `docker-compose.yml` uses a one-shot `migrate` service and no longer mounts migration SQL into MySQL initdb.
- Growth route tests include a guard that rejects `deal_won` on the public referral tracking route.

## Verification performed

```bash
npm run deploy:check
npm run test
```

Result: static production readiness passed; 52 tests passed; 9 tests skipped because they require live MySQL/API integration flags.

## Remaining production blockers / follow-ups

- Run live MySQL/API tests before release:
  - `RUN_MYSQL_INTEGRATION=true npm run test:integration`
  - `RUN_HTTP_CONTRACT=true npm run test:http`
  - full Docker Compose fresh-volume smoke test
- SAML remains safe only behind a trusted SAML-verifying proxy/gateway unless native XML signature validation is added.
- Browser session storage still uses `localStorage`; moving to short-lived access tokens plus HttpOnly refresh cookies would reduce XSS blast radius.
- The CSP still allows `style-src 'unsafe-inline'` for frontend styling compatibility. Tighten with nonces/hashes if strict CSP is required.
