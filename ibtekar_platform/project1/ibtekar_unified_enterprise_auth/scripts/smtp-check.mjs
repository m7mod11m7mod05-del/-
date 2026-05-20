import fs from 'fs';
import path from 'path';
import nodemailer from 'nodemailer';

const root = process.cwd();
const envFile = process.env.ENV_FILE || path.join(root, '.env');
const resolvedEnvFile = path.isAbsolute(envFile) ? envFile : path.join(root, envFile);

if (fs.existsSync(resolvedEnvFile)) {
  const envText = fs.readFileSync(resolvedEnvFile, 'utf8');
  for (const line of envText.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    process.env[key] = value;
  }
}

const required = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_FROM'];
const missing = required.filter((key) => !String(process.env[key] || '').trim());
if (missing.length) {
  console.error(`[FAIL] Missing SMTP values: ${missing.join(', ')}`);
  process.exit(1);
}

const port = Number(process.env.SMTP_PORT);
if (!Number.isInteger(port) || port <= 0) {
  console.error('[FAIL] SMTP_PORT must be a valid positive integer');
  process.exit(1);
}

const secure = String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || port === 465;
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port,
  secure,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
});

try {
  await transporter.verify();
  console.log('[OK] SMTP server accepted the configured credentials');
} catch (error) {
  console.error('[FAIL] SMTP verification failed');
  console.error(error?.message || error);
  process.exit(1);
}
