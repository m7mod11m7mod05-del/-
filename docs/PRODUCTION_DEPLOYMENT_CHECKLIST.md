# Production deployment readiness checklist

This checklist maps to the 15 required production-readiness checks.

## 1. Fresh MySQL and migrations

Start from an empty volume and verify all migrations are applied in order. Docker Compose must not mount SQL files into the MySQL initdb directory; the one-shot `migrate` service is the only component allowed to apply schema changes and write `schema_migrations`.

```bash
docker compose down -v
cp .env.example .env
# edit .env secrets first
docker compose up -d mysql
docker compose run --rm migrate
npm run migrate:check
npm run deploy:check
```

Required order:

1. `001_schema.sql`
2. `002_platform_policy_hardening.sql`
3. `003_realtime_and_password_reset.sql`
4. `004_saas_multi_tenant.sql`
5. `005_rewards_viral_engine.sql`
6. `006_security_and_test_hardening.sql`
7. `007_public_project_growth_schema.sql`
8. `008_enterprise_auth_sso_mfa_scim.sql`
9. `009_advanced_feature_management.sql`
10. `010_growth_referrals_partnerships_abm.sql`
11. `011_growth_referral_trusted_conversions.sql`

## 2. Two tenants and users

Use `/auth/signup` twice with distinct `tenant_slug` values, or seed through an admin test fixture. Keep both JWTs and tenant ids for isolation tests.

## 3. Tenant isolation

Verify tenant A cannot read tenant B records through:

- `/db/:table/query`
- `/functions/public-api/projects`
- `/rewards/me`
- `/rewards/leaderboard`
- `/realtime`
- `/storage`

## 4. Project/comment/vote rewards

Create a project, comment, and vote through HTTP. Confirm reward accounts receive points only in the active tenant.

## 5. Idempotency

Replay the same reward event with the same idempotency key. The second request must not add points.

## 6. Daily caps and cooldown

Emit repeated eligible events faster than cooldown and above daily cap. Confirm accepted=false or capped points once limits are reached.

## 7. Referral activation

Use a referral code from tenant A in tenant A and then from tenant B. Cross-tenant referral must be rejected.

## 8. Leaderboard tenant scope

Populate points in tenants A and B. Tenant A leaderboard must not expose tenant B users, `user_id`, `tenant_id`, or `referral_code`.

## 9. Reset password through SMTP

Configure SMTP in `.env`, call `/auth/reset-password`, and confirm email delivery. Confirm token reuse fails and expired tokens fail.

## 10. Realtime

Open two SSE connections for tenants A and B. Mutate tenant A data. Tenant B must not receive tenant A update or delete events.

## 11. Upload/storage

Upload allowed MIME types to allowed buckets, then reject disallowed buckets, disallowed MIME types, path traversal, and another user's avatar path.

## 12. Admin roles

Tenant admin may manage only their tenant. Non-admin users must be blocked from admin endpoints and manual reward events.

## 13. Production build behind reverse proxy

```bash
npm ci
npm run build
docker compose up -d --build nginx
curl -fsS http://localhost:8088/health
```

SSE `/realtime` must keep the connection open behind the proxy.

## 14. CORS and API base URL

Set:

```env
APP_ORIGIN=https://your-frontend.example
VITE_API_BASE_URL=https://your-api.example/api
```

Verify the browser sends API calls to the production API and rejects untrusted origins.

## 15. Monitoring and backups

Run backup once and test restore:

```bash
docker compose --profile backup run --rm mysql-backup
```

Enable monitoring profile or your external observability stack:

```bash
docker compose --profile monitoring up -d prometheus
```

Monitor health, 5xx rate, DB latency, reward spikes, referral abuse, storage errors, backup failures, and disk usage.

## CI gate

Recommended pre-deploy gate:

```bash
npm ci
npm run lint
npm run typecheck
npm run test:smoke
npm test
npm run build
npm run migrate:check
npm run deploy:check
```

Recommended staging gate:

```bash
docker compose down -v
docker compose up -d --build mysql migrate api nginx
npm run test:production-smoke
RUN_HTTP_CONTRACT=true TEST_HTTP_BASE_URL=http://localhost:8088/api npm run test:http
RUN_MYSQL_INTEGRATION=true TEST_MYSQL_DATABASE_URL=mysql://ibtekar:change-me@127.0.0.1:3306/ibtekar npm run test:integration
```
