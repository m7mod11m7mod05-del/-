import fs from 'fs';
import path from 'path';
const root = process.cwd();
const envFile = process.env.ENV_FILE || path.join(root, '.env');
const resolvedEnvFile = path.isAbsolute(envFile) ? envFile : path.join(root, envFile);

if (!fs.existsSync(resolvedEnvFile)) {
  console.error(`[FAIL] Missing production env file: ${resolvedEnvFile}`);
  console.error('Set ENV_FILE=/path/to/.env.production or create .env before running this check.');
  process.exit(1);
}


const envText = fs.readFileSync(resolvedEnvFile, 'utf8');
for (const line of envText.split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const eq = trimmed.indexOf('=');
  if (eq === -1) continue;
  const key = trimmed.slice(0, eq).trim();
  let value = trimmed.slice(eq + 1).trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1);
  }
  process.env[key] = value;
}


const placeholders = [
  'change-me',
  'root-change-me',
  'replace-with-at-least-32-random-characters',
  'smtp.example.com',
  'notifications@example.com',
  'localhost',
  'example.com',
  'GENERATE_WITH_',
  'GENERATE_OR_SET_',
];

const required = [
  'JWT_SECRET',
  'ENTERPRISE_AUTH_ENCRYPTION_KEY',
  'MYSQL_PASSWORD',
  'MYSQL_ROOT_PASSWORD',
  'REWARDS_SERVICE_API_KEY_CURRENT',
  'GROWTH_SERVICE_API_KEY_CURRENT',
  'GROWTH_INTERNAL_SERVICE_KEY',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASSWORD',
  'SMTP_FROM',
  'PASSWORD_RESET_URL',
  'APP_ORIGIN',
  'API_PUBLIC_URL',
];

const longSecretFields = [
  'JWT_SECRET',
  'ENTERPRISE_AUTH_ENCRYPTION_KEY',
  'REWARDS_SERVICE_API_KEY_CURRENT',
  'GROWTH_SERVICE_API_KEY_CURRENT',
  'GROWTH_INTERNAL_SERVICE_KEY',
];

const failures = [];

function valueOf(key) {
  return String(process.env[key] || '').trim();
}

for (const key of required) {
  const value = valueOf(key);
  if (!value) failures.push(`${key} is required`);
}

for (const key of longSecretFields) {
  const value = valueOf(key);
  if (value && value.length < 32) failures.push(`${key} must be at least 32 characters`);
}

for (const key of ['MYSQL_PASSWORD', 'MYSQL_ROOT_PASSWORD', 'SMTP_PASSWORD']) {
  const value = valueOf(key);
  if (value && value.length < 16) failures.push(`${key} must be at least 16 characters`);
}

for (const [key, rawValue] of Object.entries(process.env)) {
  if (!required.includes(key) && !longSecretFields.includes(key)) continue;
  const value = String(rawValue || '').toLowerCase();
  for (const placeholder of placeholders) {
    if (value.includes(placeholder.toLowerCase())) {
      failures.push(`${key} still contains placeholder value: ${placeholder}`);
      break;
    }
  }
}

for (const key of ['APP_ORIGIN', 'API_PUBLIC_URL', 'PASSWORD_RESET_URL']) {
  const value = valueOf(key);
  if (value && !/^https:\/\//i.test(value)) {
    failures.push(`${key} must use https:// in production`);
  }
}

const smtpPort = Number(valueOf('SMTP_PORT'));
if (!Number.isInteger(smtpPort) || smtpPort <= 0) failures.push('SMTP_PORT must be a valid positive integer');

if (valueOf('ENTERPRISE_AUTH_ENCRYPTION_KEY') === valueOf('JWT_SECRET')) {
  failures.push('ENTERPRISE_AUTH_ENCRYPTION_KEY must be different from JWT_SECRET in production');
}
if (valueOf('REWARDS_SERVICE_API_KEY_CURRENT') === valueOf('GROWTH_SERVICE_API_KEY_CURRENT')) {
  failures.push('REWARDS_SERVICE_API_KEY_CURRENT must be different from GROWTH_SERVICE_API_KEY_CURRENT');
}
if (valueOf('GROWTH_INTERNAL_SERVICE_KEY') === valueOf('GROWTH_SERVICE_API_KEY_CURRENT')) {
  failures.push('GROWTH_INTERNAL_SERVICE_KEY must be different from GROWTH_SERVICE_API_KEY_CURRENT');
}

if (failures.length) {
  console.error('Production environment check failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`[OK] production environment values passed validation: ${resolvedEnvFile}`);
