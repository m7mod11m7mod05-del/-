import crypto from 'crypto';

const secrets = [
  'JWT_SECRET',
  'ENTERPRISE_AUTH_ENCRYPTION_KEY',
  'REWARDS_SERVICE_API_KEY_CURRENT',
  'GROWTH_SERVICE_API_KEY_CURRENT',
  'GROWTH_INTERNAL_SERVICE_KEY',
  'MYSQL_PASSWORD',
  'MYSQL_ROOT_PASSWORD',
  'SMTP_PASSWORD',
];

for (const name of secrets) {
  const bytes = name.includes('MYSQL') || name === 'SMTP_PASSWORD' ? 32 : 48;
  console.log(`${name}=${crypto.randomBytes(bytes).toString('base64url')}`);
}
