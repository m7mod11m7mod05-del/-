const DEFAULT_CACHE_TTL_MS = 30_000;

export const REQUIRED_RUNTIME_TABLES = [
  'auth_users',
  'app_records',
  'audit_log',
  'password_reset_tokens',
  'saas_plans',
  'saas_tenants',
  'saas_tenant_memberships',
  'saas_subscriptions',
  'saas_invitations',
  'enterprise_identity_providers',
  'enterprise_sso_states',
  'enterprise_sso_identities',
  'enterprise_mfa_factors',
  'enterprise_mfa_challenges',
  'enterprise_scim_tokens',
  'enterprise_role_bindings',
  'enterprise_role_assignments',
  'enterprise_auth_audit',
  'feature_catalog',
  'saas_plan_feature_entitlements',
  'tenant_feature_overrides',
  'user_feature_overrides',
  'feature_evaluation_audit',
  'reward_rules',
  'reward_badges',
  'reward_accounts',
  'reward_events',
  'reward_account_badges',
  'reward_referrals',
  'reward_share_cards',
  'reward_click_fingerprints',
  'reward_streaks',
  'growth_referral_reward_policies',
  'growth_referral_campaigns',
  'growth_referral_links',
  'growth_referral_attribution_events',
  'growth_referral_conversion_reviews',
  'growth_partner_catalog',
  'growth_partner_integrations',
  'growth_partner_sync_runs',
  'growth_abm_accounts',
  'growth_abm_contacts',
  'growth_abm_plays',
  'growth_abm_touchpoints',
  'growth_abm_deals',
  'projects',
  'project_shares',
  'project_public_views',
  'project_leads',
  'runtime_schema_checks',
];

export const REQUIRED_RUNTIME_COLUMNS = {
  auth_users: ['id', 'email', 'password_hash', 'user_metadata', 'disabled_at', 'last_login_at', 'external_provisioned_at', 'created_at', 'updated_at'],
  app_records: ['id', 'table_name', 'tenant_id', 'user_id', 'owner_id', 'data', 'created_at', 'updated_at'],
  audit_log: ['id', 'tenant_id', 'actor_user_id', 'action', 'target_table', 'target_id', 'ip_address', 'metadata', 'created_at'],
  saas_tenants: ['id', 'slug', 'name', 'owner_user_id', 'status', 'plan_code', 'settings', 'created_at', 'updated_at'],
  saas_tenant_memberships: ['id', 'tenant_id', 'user_id', 'role', 'status', 'created_at', 'updated_at'],
  feature_catalog: ['feature_key', 'category', 'default_enabled', 'requires_plan', 'metadata', 'created_at', 'updated_at'],
  reward_accounts: ['tenant_id', 'user_id', 'total_points', 'lifetime_points', 'level_code', 'referral_code', 'updated_at'],
  growth_referral_links: ['id', 'tenant_id', 'campaign_id', 'advocate_user_id', 'referral_code', 'share_url', 'share_text', 'created_at'],
  runtime_schema_checks: ['id', 'check_name', 'status', 'missing_items', 'checked_at'],
};

function normalizeTableName(name) {
  const table = String(name || '').trim();
  if (!/^[A-Za-z0-9_]+$/.test(table)) throw new Error(`Invalid table name in schema check: ${table}`);
  return table;
}

async function listExistingTables(pool) {
  const [rows] = await pool.execute(
    `SELECT TABLE_NAME AS table_name
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE()`
  );
  return new Set(rows.map((row) => row.table_name));
}

async function listExistingColumns(pool, table) {
  const [rows] = await pool.execute(
    `SELECT COLUMN_NAME AS column_name
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table`,
    { table }
  );
  return new Set(rows.map((row) => row.column_name));
}

async function recordSchemaCheck(pool, status, missingItems) {
  try {
    await pool.execute(
      `INSERT INTO runtime_schema_checks (check_name, status, missing_items)
       VALUES ('runtime_startup_schema_check', :status, CAST(:missing_items AS JSON))`,
      { status, missing_items: JSON.stringify(missingItems) }
    );
  } catch (_error) {
    // Do not hide the original schema status if the telemetry table itself is unavailable.
  }
}

export async function assertRuntimeSchema(pool, options = {}) {
  if (!pool) throw new Error('assertRuntimeSchema requires a MySQL pool');
  const requiredTables = options.requiredTables || REQUIRED_RUNTIME_TABLES;
  const requiredColumns = options.requiredColumns || REQUIRED_RUNTIME_COLUMNS;
  const tables = await listExistingTables(pool);
  const missing = [];

  for (const rawTable of requiredTables) {
    const table = normalizeTableName(rawTable);
    if (!tables.has(table)) missing.push({ type: 'table', table });
  }

  for (const [rawTable, columns] of Object.entries(requiredColumns)) {
    const table = normalizeTableName(rawTable);
    if (!tables.has(table)) continue;
    const existingColumns = await listExistingColumns(pool, table);
    for (const column of columns) {
      if (!existingColumns.has(column)) missing.push({ type: 'column', table, column });
    }
  }

  const status = missing.length ? 'failed' : 'passed';
  if (options.record !== false) await recordSchemaCheck(pool, status, missing);
  if (missing.length) {
    const error = new Error('Runtime schema is not ready. Run npm run migrate before starting the server.');
    error.status = 503;
    error.missing = missing;
    throw error;
  }
  return { ok: true, checked_at: new Date().toISOString() };
}

export function createSchemaCheckMiddleware(options = {}) {
  const pool = options.pool;
  const cacheTtlMs = Number(options.cacheTtlMs ?? process.env.SCHEMA_CHECK_CACHE_TTL_MS ?? DEFAULT_CACHE_TTL_MS);
  const enabled = options.enabled ?? process.env.SCHEMA_CHECK_ENABLED !== 'false';
  const skipPaths = new Set(options.skipPaths || ['/health']);
  let cache = { expiresAt: 0, result: null, error: null };

  async function runCheck() {
    const now = Date.now();
    if (cache.expiresAt > now) {
      if (cache.error) throw cache.error;
      return cache.result;
    }
    try {
      const result = await assertRuntimeSchema(pool, options);
      cache = { expiresAt: now + cacheTtlMs, result, error: null };
      return result;
    } catch (error) {
      cache = { expiresAt: now + cacheTtlMs, result: null, error };
      throw error;
    }
  }

  return async function schemaCheck(req, res, next) {
    if (!enabled || skipPaths.has(req.path)) return next();
    try {
      req.schemaCheck = await runCheck();
      return next();
    } catch (error) {
      return res.status(error.status || 503).json({
        error: 'schema_not_ready',
        message: error.message,
        missing: error.missing || [],
      });
    }
  };
}
