import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const migrationsDir = path.join(root, 'migrations', 'mysql');
const checkOnly = process.argv.includes('--check');

const requiredOrder = [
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

function connectionOptions() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  return {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'ibtekar',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'ibtekar',
    multipleStatements: true,
    namedPlaceholders: true,
  };
}

function assertMigrationFiles() {
  const files = fs.readdirSync(migrationsDir).filter((file) => file.endsWith('.sql')).sort();
  for (const name of requiredOrder) {
    if (!files.includes(name)) throw new Error(`Missing required migration: ${name}`);
  }
  const expectedPrefix = requiredOrder.join('|');
  const actualPrefix = files.slice(0, requiredOrder.length).join('|');
  if (expectedPrefix !== actualPrefix) {
    throw new Error(`Migration order mismatch. Expected ${expectedPrefix}; got ${actualPrefix}`);
  }
  return files;
}

async function main() {
  const files = assertMigrationFiles();
  if (checkOnly) {
    console.log(`[OK] ${files.length} migration files present and sorted`);
    return;
  }
  const mysql = await import('mysql2/promise');
  const connection = await mysql.default.createConnection(connectionOptions());
  try {
    await connection.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      filename VARCHAR(255) NOT NULL PRIMARY KEY,
      checksum CHAR(64) NOT NULL,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    for (const file of files) {
      const fullPath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(fullPath, 'utf8');
      const checksum = (await import('crypto')).createHash('sha256').update(sql).digest('hex');
      const [rows] = await connection.execute('SELECT checksum FROM schema_migrations WHERE filename = ?', [file]);
      if (rows.length) {
        if (rows[0].checksum !== checksum) throw new Error(`Applied migration changed: ${file}`);
        console.log(`[SKIP] ${file}`);
        continue;
      }
      console.log(`[APPLY] ${file}`);
      await connection.query(sql);
      await connection.execute('INSERT INTO schema_migrations (filename, checksum) VALUES (?, ?)', [file, checksum]);
    }
    console.log('[OK] all MySQL migrations are applied');
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error(`[FAIL] ${error.message}`);
  process.exit(1);
});
