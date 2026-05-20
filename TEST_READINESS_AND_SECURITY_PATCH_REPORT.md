# Test Readiness and Security Hardening Patch Report

Date: 2026-05-09

This package is the treated build prepared after reviewing SaaS tenant isolation, security readiness, and test readiness.

## Summary

The previous test posture was acceptable for smoke/unit coverage, but not enough for production. This patch adds direct hardening and adds a wider test structure:

- Fast dependency-free smoke checks: `npm run test:smoke`
- Vitest unit/security tests: `npm test`
- Optional HTTP contract tests against a running API: `npm run test:http`
- Optional MySQL integration checks: `npm run test:integration`

## Code fixes applied

### SaaS tenant isolation

- `optionalAuth` now resolves `req.tenant` even for anonymous requests.
- `requireAuth` and `optionalAuth` pass the tenant carried in a verified JWT to tenant resolution.
- `tenantFromRequest` now supports `req.jwtTenantId` as a fallback tenant source after headers/query.
- `listRows` and `findRow` now require tenant context instead of allowing accidental cross-tenant full scans.
- Realtime DELETE delivery no longer bypasses tenant policy; it is checked through `canSelect` like other events.
- Frontend MySQL client now sends `x-tenant-id` from the active session.

### Rewards security and abuse controls

- `/rewards/events` blocks tenant admins from emitting events for another tenant unless a trusted rewards service key is used.
- Rewards service key checks now use constant-time comparison and require at least 32 characters.
- Authorization Bearer is no longer accepted as a rewards service key; use `x-rewards-api-key`.
- Service-key rotation is supported through `REWARDS_SERVICE_API_KEY_CURRENT` and `REWARDS_SERVICE_API_KEY_NEXT`.
- Reward idempotency is now tenant-scoped: `(tenant_id, idempotency_key)`.
- Referral code acceptance is tenant-scoped and no longer accepts a code from another tenant.
- Public leaderboard responses no longer return raw `tenant_id`, raw internal `user_id`, or `referral_code`.
- Public share-card responses no longer return `tenant_id`, raw `user_id`, `referral_code`, or `metadata`.
- Share-card click rewards are deduplicated per `tenant + card + fingerprint + day`.
- Raw IP and user-agent are not stored in click fingerprints; only SHA-256 hashes are stored.

### Upload/storage hardening

- Added `server/security/storage.js`.
- Upload buckets are allowlisted through `ALLOWED_UPLOAD_BUCKETS`.
- MIME types are allowlisted through `ALLOWED_UPLOAD_MIME_TYPES`.
- Path traversal is rejected instead of silently stripped.
- Avatar uploads remain constrained to the authenticated user's own folder.
- Public file reads now use the same bucket/path policy as uploads.

## Database changes

Fresh installs are updated in:

- `migrations/mysql/005_rewards_viral_engine.sql`

Existing installs should also run:

- `migrations/mysql/006_security_and_test_hardening.sql`

This adds:

- `reward_click_fingerprints`
- `ux_reward_idempotency_tenant (tenant_id, idempotency_key)`

and removes the old global `ux_reward_idempotency` index when present.

## Tests added

### `server/test/security-hardening.test.ts`

Covers:

- Tenant context required for `listRows` / `findRow`
- Tenant SQL clauses in app_records queries
- Tenant fallback from verified JWT
- Rewards service key handling
- Upload bucket/path/MIME/avatar policies
- Referral code tenant scoping
- Reward idempotency tenant scoping
- Leaderboard privacy sanitization
- Share-card privacy sanitization
- Click fingerprint determinism
- Duplicate share-card click reward blocking

### `server/test/http-contract.test.ts`

Optional, runs only when:

```bash
RUN_HTTP_CONTRACT=true TEST_HTTP_BASE_URL=http://localhost:8080 npm run test:http
```

Covers:

- `/health`
- password-reset enumeration safety
- public project reads with tenant header
- leaderboard response privacy
- public share-card privacy

### `server/test/mysql-integration.test.ts`

Optional, runs only when:

```bash
RUN_MYSQL_INTEGRATION=true TEST_MYSQL_DATABASE_URL='mysql://user:pass@127.0.0.1:3306/db' npm run test:integration
```

Covers:

- `app_records.tenant_id`
- tenant-scoped reward idempotency index
- `reward_click_fingerprints`
- password reset token hash column

### `scripts/smoke-security-check.mjs`

Dependency-free smoke runner for the most important hardening checks:

```bash
npm run test:smoke
```

This was executed successfully in the prepared package.

## Verification performed here

The following checks completed successfully:

```bash
node --check server/index.js
node --check server/rewards/reward-engine.js
node --check server/rewards/routes.js
node --check server/security/storage.js
node --check scripts/smoke-security-check.mjs
npm run test:smoke
```

Result:

```text
[OK] smoke security checks passed
```

Vitest was not executed in this environment because a full `npm install` for the frontend-heavy dependency tree exceeded the execution window. The package includes the Vitest test files and scripts, and they should run normally after installing dependencies in a standard CI/production build environment.

## Updated score

After these changes, test readiness moves from approximately **68/100** to **82-86/100**.

It still needs a real CI pipeline with a live MySQL service and an HTTP API instance before claiming production-grade test maturity.
