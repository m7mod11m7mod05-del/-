# Production readiness patch report

This package adds deployment hardening and executable readiness tooling for a clean production/staging rollout.

## Added

- `Dockerfile` for reproducible API builds.
- `docker-compose.yml` with MySQL, migration runner, API, Nginx reverse proxy, backup profile, and monitoring profile.
- `nginx/default.conf` with API and SSE reverse proxy settings.
- `scripts/migrate-mysql.mjs` to apply migrations in deterministic order and track checksums.
- `scripts/production-readiness-check.mjs` to verify deployment wiring before release.
- `scripts/production-e2e-smoke.mjs` for basic production/staging HTTP checks.
- `scripts/mysql-backup.sh` for compressed MySQL backups.
- `docs/PRODUCTION_DEPLOYMENT_CHECKLIST.md` mapping the required 15 readiness checks.
- Expanded `.env.example` with production, SMTP, API, pool, rewards, backup, and monitoring settings.

## Migration order now enforced

1. `001_schema.sql`
2. `002_platform_policy_hardening.sql`
3. `003_realtime_and_password_reset.sql`
4. `004_saas_multi_tenant.sql`
5. `005_rewards_viral_engine.sql`
6. `006_security_and_test_hardening.sql`

## Important note

The package is ready for staging verification. Real production readiness still requires running the checklist against a real MySQL instance, real SMTP credentials, the real reverse proxy/domain, and a tested backup restore.
