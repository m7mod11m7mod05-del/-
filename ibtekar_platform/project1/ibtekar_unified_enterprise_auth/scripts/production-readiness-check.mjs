import fs from 'fs';
import path from 'path';

const root = process.cwd();
const failures = [];
const warnings = [];
function read(file) { return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''; }
function has(file, text) { return read(file).includes(text); }
function ok(condition, message) { if (!condition) failures.push(message); }
function warn(condition, message) { if (!condition) warnings.push(message); }

const compose = path.join(root, 'docker-compose.yml');
const envExample = path.join(root, '.env.example');
const migrateScript = path.join(root, 'scripts/migrate-mysql.mjs');
const composeText = read(compose);
const migrateScriptText = read(migrateScript);

const packageJson = JSON.parse(read(path.join(root, 'package.json')) || '{}');
const multerVersion = packageJson.dependencies?.multer || packageJson.devDependencies?.multer || '';
const ciWorkflow = path.join(root, '.github/workflows/ci.yml');
const ciText = read(ciWorkflow);

const migrations = [
  '001_schema.sql',
  '002_platform_policy_hardening.sql',
  '003_realtime_and_password_reset.sql',
  '004_saas_multi_tenant.sql',
  '005_rewards_viral_engine.sql',
  '006_security_and_test_hardening.sql',
  '007_public_project_growth_schema.sql',
  '008_enterprise_auth_sso_mfa_scim.sql',
  '009_advanced_feature_management.sql',
  '010_growth_referrals_partnerships_abm.sql',
  '011_growth_referral_trusted_conversions.sql',
  '012_consolidated_runtime_schemas.sql',
];

const migrationDir = path.join(root, 'migrations/mysql');
const migrationFiles = fs.existsSync(migrationDir)
  ? fs.readdirSync(migrationDir).filter((name) => name.endsWith('.sql')).sort()
  : [];


ok(/^\^?2\./.test(multerVersion), 'multer must be upgraded to v2.x or newer');
ok(fs.existsSync(path.join(root, 'scripts/production-env-check.mjs')), 'missing production environment validation script');
ok(fs.existsSync(path.join(root, 'scripts/generate-production-secrets.mjs')), 'missing production secret generation helper');
ok(has(path.join(root, 'package.json'), 'env:check'), 'package.json missing env:check script');
ok(has(path.join(root, 'package.json'), 'smtp:check'), 'package.json missing smtp:check script');
ok(fs.existsSync(path.join(root, 'scripts/smtp-check.mjs')), 'missing SMTP connectivity check script');
ok(has(path.join(root, 'package.json'), 'generate:secrets'), 'package.json missing generate:secrets script');
ok(fs.existsSync(ciWorkflow), 'missing GitHub Actions CI workflow at .github/workflows/ci.yml');
for (const requiredStep of ['npm ci', 'npm run lint', 'npm run typecheck', 'npm test', 'npm run build', 'npm run migrate:check', 'npm run deploy:check']) {
  ok(ciText.includes(requiredStep), `CI workflow missing step: ${requiredStep}`);
}

for (const name of migrations) {
  ok(fs.existsSync(path.join(migrationDir, name)), `missing migration ${name}`);
  ok(migrateScriptText.includes(`'${name}'`) || migrateScriptText.includes(`"${name}"`), `migrate script does not list ${name}`);
}
ok(migrationFiles.slice(0, migrations.length).join('|') === migrations.join('|'), 'migration files are not sorted in the expected order');
ok(has(compose, 'migrate:'), 'docker-compose.yml is missing the migrate service');
ok(has(compose, 'command: ["npm", "run", "migrate"]'), 'migrate service must run npm run migrate');
ok(has(compose, 'service_completed_successfully'), 'api service must wait for migrate to complete successfully');
ok(!composeText.includes('/docker-entrypoint-initdb.d'), 'docker-compose.yml must not mount migrations into /docker-entrypoint-initdb.d; the migrate service owns schema_migrations');
ok(!/\.\/migrations\/mysql\/.*:/m.test(composeText), 'docker-compose.yml must not mount migrations/mysql files directly into the MySQL container');
ok(has(compose, 'nginx:'), 'docker-compose.yml is missing reverse proxy service');
ok(has(compose, 'healthcheck:'), 'docker-compose.yml is missing healthchecks');
ok(has(envExample, 'APP_ORIGIN='), '.env.example missing APP_ORIGIN');
ok(has(envExample, 'VITE_API_BASE_URL='), '.env.example missing VITE_API_BASE_URL');
ok(has(envExample, 'JWT_SECRET='), '.env.example missing JWT_SECRET');
ok(has(envExample, 'REWARDS_SERVICE_API_KEY_CURRENT='), '.env.example missing rewards key rotation variable');
ok(has(envExample, 'SMTP_HOST='), '.env.example missing SMTP settings');
ok(has(envExample, 'MYSQL_CONNECTION_LIMIT='), '.env.example missing MySQL pool setting');
warn(has(compose, 'backup'), 'docker-compose.yml has no backup profile/service');
warn(has(compose, 'prometheus') || has(compose, 'grafana'), 'docker-compose.yml has no monitoring profile/service');

if (warnings.length) {
  console.warn('Warnings:');
  for (const item of warnings) console.warn(`- ${item}`);
}
if (failures.length) {
  console.error('Production readiness check failed:');
  for (const item of failures) console.error(`- ${item}`);
  process.exit(1);
}
console.log('[OK] production readiness static checks passed');
