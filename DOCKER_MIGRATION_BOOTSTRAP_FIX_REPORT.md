# Docker Compose MySQL migration ownership fix

## Production blocker

`docker-compose.yml` mounted SQL migrations directly into the MySQL container initdb directory while the separate `migrate` service also ran `npm run migrate`.

On a fresh MySQL volume this allowed the MySQL image to apply migrations before the application migrator created and populated `schema_migrations`. The migrator then attempted to replay the same files and could fail on non-idempotent changes such as `ALTER TABLE ... ADD COLUMN tenant_id` in `004_saas_multi_tenant.sql`.

## Fix applied

- Removed all direct `migrations/mysql/*.sql` mounts from the MySQL service.
- Kept only the durable MySQL data volume on the MySQL service.
- Preserved the one-shot `migrate` service as the only schema owner.
- Preserved `api.depends_on.migrate.condition: service_completed_successfully` so the API starts only after migrations finish.
- Updated the production readiness check to fail if future changes reintroduce:
  - mounts into `/docker-entrypoint-initdb.d`
  - direct `./migrations/mysql/...` mounts in `docker-compose.yml`
- Updated deployment documentation to instruct operators to run the `migrate` service instead of relying on MySQL initdb scripts.
- Added a Vitest guard that asserts Compose migration ownership remains centralized.

## Files changed

- `docker-compose.yml`
- `scripts/production-readiness-check.mjs`
- `server/test/docker-compose-migration.test.ts`
- `docs/PRODUCTION_DEPLOYMENT_CHECKLIST.md`
- `DEPLOY_GUIDE.md`
- `README.md`

## Verification

Commands run successfully:

```bash
node scripts/migrate-mysql.mjs --check
node scripts/production-readiness-check.mjs
python3 - <<'PY'
from pathlib import Path
import yaml
with Path('docker-compose.yml').open() as fh:
    data = yaml.safe_load(fh)
services = data.get('services', {})
assert 'mysql' in services and 'migrate' in services and 'api' in services
assert services['mysql'].get('volumes', []) == ['mysql-data:/var/lib/mysql']
PY
npm run typecheck
npm run lint
npm run test
npm run test:smoke
```

`npm run test` result: 52 passing tests and 9 skipped integration/HTTP tests.

The Vite production build was also validated through the Vite build API and returned successfully. The Docker CLI is not installed in the execution container, so `docker compose config` could not be run here.
