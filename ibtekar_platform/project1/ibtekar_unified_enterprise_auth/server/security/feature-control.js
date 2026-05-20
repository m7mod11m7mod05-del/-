import { createHash, randomUUID } from 'crypto';

const FEATURE_KEY_RE = /^[a-z][a-z0-9_:.\-]{1,95}$/;

export const FEATURE_CATALOG = [
  { key: 'projects', name: 'Projects', category: 'core', description: 'Core project publishing and project detail workflows.', default_enabled: true },
  { key: 'community', name: 'Community', category: 'core', description: 'Comments, votes, follows, live rooms, discussions, and leaderboards.', default_enabled: true },
  { key: 'reports', name: 'Reports and analytics', category: 'analytics', description: 'Dashboard analytics, export reports, sector reports, and advanced reporting screens.' },
  { key: 'exports', name: 'Data exports', category: 'analytics', description: 'CSV/PDF/Excel export surfaces and reporting download actions.' },
  { key: 'api', name: 'Public API', category: 'integration', description: 'External/public API endpoints for tenant data access.' },
  { key: 'realtime', name: 'Realtime updates', category: 'platform', description: 'Server-sent realtime updates for tenant-scoped records.', default_enabled: true },
  { key: 'startup_lab', name: 'Startup Lab', category: 'innovation', description: 'Ideas, idea comments, startup projects, tasks, milestones, and lab reputation.' },
  { key: 'mentorship', name: 'Mentorship', category: 'marketplace', description: 'Mentorship offers and mentorship requests.' },
  { key: 'marketplace', name: 'Marketplace', category: 'marketplace', description: 'Service marketplace and service request workflows.' },
  { key: 'crowdfunding', name: 'Crowdfunding', category: 'funding', description: 'Campaigns, pledges, and campaign amount mutations.' },
  { key: 'ai_assistant', name: 'AI Assistant', category: 'ai', description: 'AI assistant functions and model configuration.' },
  { key: 'ai_matching', name: 'AI Matchmaking', category: 'ai', description: 'Investor/project matching and AI-generated match records.' },
  { key: 'sector_reports', name: 'Sector reports', category: 'analytics', description: 'Sector reports and partnership intelligence workflows.' },
  { key: 'public_project_pages', name: 'Public project pages', category: 'growth', description: 'SEO share pages, public project analytics, and public project sitemaps.', default_enabled: true },
  { key: 'viral_sharing', name: 'Viral sharing', category: 'growth', description: 'Referral loops, share-card click tracking, and viral conversion events.' },
  { key: 'rewards', name: 'Rewards engine', category: 'growth', description: 'Points, badges, reward events, and reward leaderboards.' },
  { key: 'growth_crm', name: 'Growth CRM', category: 'growth', description: 'Unified growth console for referral campaigns, campaign attribution, partnerships, and ABM pipeline.' },
  { key: 'partner_integrations', name: 'Partner integrations', category: 'integration', description: 'Financial/data platform and incubator integration catalog, sync runs, and partner operations.' },
  { key: 'abm_pipeline', name: 'ABM pipeline', category: 'sales', description: 'Account-based marketing workflows for investors, corporates, contacts, touchpoints, and deals.' },
  { key: 'sso', name: 'Enterprise SSO', category: 'enterprise_auth', description: 'OIDC/OAuth2 and SAML single sign-on.' },
  { key: 'mfa', name: 'Multi-factor authentication', category: 'enterprise_auth', description: 'TOTP and email OTP challenge policies.' },
  { key: 'scim', name: 'SCIM provisioning', category: 'enterprise_auth', description: 'SCIM 2.0 user provisioning endpoints and tokens.' },
  { key: 'advanced_rbac', name: 'Advanced RBAC', category: 'enterprise_auth', description: 'IdP/SCIM group-to-role bindings and fine-grained enterprise permissions.' },
  { key: 'tenant_branding', name: 'Tenant branding', category: 'enterprise', description: 'Workspace branding and tenant-level presentation settings.' },
];

export const DEFAULT_PLAN_FEATURES = {
  free: ['projects', 'community', 'realtime', 'public_project_pages'],
  team: ['projects', 'community', 'realtime', 'public_project_pages', 'viral_sharing', 'reports', 'exports', 'startup_lab', 'mentorship'],
  business: ['projects', 'community', 'realtime', 'public_project_pages', 'viral_sharing', 'reports', 'exports', 'startup_lab', 'mentorship', 'marketplace', 'crowdfunding', 'api', 'ai_assistant', 'ai_matching', 'sector_reports', 'rewards', 'growth_crm', 'partner_integrations', 'abm_pipeline'],
  enterprise: ['projects', 'community', 'realtime', 'public_project_pages', 'viral_sharing', 'reports', 'exports', 'startup_lab', 'mentorship', 'marketplace', 'crowdfunding', 'api', 'ai_assistant', 'ai_matching', 'sector_reports', 'rewards', 'growth_crm', 'partner_integrations', 'abm_pipeline', 'sso', 'mfa', 'scim', 'advanced_rbac', 'tenant_branding'],
};

export const TABLE_FEATURE_REQUIREMENTS = {
  projects: 'projects',
  votes: 'community',
  comments: 'community',
  follows: 'community',
  challenges: 'community',
  challenge_participants: 'community',
  discussion_rooms_live: 'community',
  room_participants: 'community',
  discussion_threads: 'community',
  discussion_replies: 'community',
  badges: 'community',
  user_badges: 'community',
  user_points: 'rewards',
  lab_badges: 'startup_lab',
  user_lab_badges: 'startup_lab',
  lab_point_events: 'startup_lab',
  ideas: 'startup_lab',
  idea_votes: 'startup_lab',
  idea_comments: 'startup_lab',
  idea_analysis: 'ai_assistant',
  startup_projects: 'startup_lab',
  startup_team_members: 'startup_lab',
  startup_tasks: 'startup_lab',
  startup_milestones: 'startup_lab',
  mentorship_offers: 'mentorship',
  mentorship_requests: 'mentorship',
  marketplace_services: 'marketplace',
  service_requests: 'marketplace',
  crowdfunding_campaigns: 'crowdfunding',
  crowdfunding_pledges: 'crowdfunding',
  ai_matches: 'ai_matching',
  ai_provider_settings: 'ai_assistant',
  sector_reports: 'sector_reports',
  partnerships: 'sector_reports',
  growth_referral_reward_policies: 'growth_crm',
  growth_referral_campaigns: 'growth_crm',
  growth_referral_links: 'viral_sharing',
  growth_referral_attribution_events: 'growth_crm',
  growth_partner_catalog: 'partner_integrations',
  growth_partner_integrations: 'partner_integrations',
  growth_partner_sync_runs: 'partner_integrations',
  growth_abm_accounts: 'abm_pipeline',
  growth_abm_contacts: 'abm_pipeline',
  growth_abm_plays: 'abm_pipeline',
  growth_abm_touchpoints: 'abm_pipeline',
  growth_abm_deals: 'abm_pipeline',
};

const ensuredPools = new WeakSet();

function safeJson(value, fallback) {
  if (value == null) return fallback;
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return fallback; }
}

function normalizeBoolean(value, fallback = false) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  return /^(true|1|yes|on|enabled)$/i.test(String(value).trim());
}

function normalizeOptionalBoolean(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'string' && ['inherit', 'default', 'null'].includes(value.trim().toLowerCase())) return null;
  return normalizeBoolean(value, false);
}

function csvEnv(name) {
  return new Set(String(process.env[name] || '')
    .split(',')
    .map((item) => normalizeFeatureKey(item, { allowEmpty: true }))
    .filter(Boolean));
}

function killSwitches() {
  const disabled = csvEnv('FEATURE_FORCE_DISABLED');
  const enabled = csvEnv('FEATURE_FORCE_ENABLED');
  if (String(process.env.ENABLE_PUBLIC_PROJECT_PAGES ?? 'true').toLowerCase() === 'false') disabled.add('public_project_pages');
  if (String(process.env.ENABLE_VIRAL_SHARING ?? 'true').toLowerCase() === 'false') disabled.add('viral_sharing');
  if (String(process.env.REWARDS_ENABLED ?? 'true').toLowerCase() === 'false') disabled.add('rewards');
  return { disabled, enabled };
}

function deepMerge(...parts) {
  const out = {};
  for (const part of parts) {
    if (!part || typeof part !== 'object' || Array.isArray(part)) continue;
    for (const [key, value] of Object.entries(part)) {
      if (value && typeof value === 'object' && !Array.isArray(value) && out[key] && typeof out[key] === 'object' && !Array.isArray(out[key])) {
        out[key] = deepMerge(out[key], value);
      } else if (value !== undefined) {
        out[key] = value;
      }
    }
  }
  return out;
}

function active(row) {
  if (!row) return false;
  if (!row.expires_at) return true;
  return new Date(row.expires_at).getTime() > Date.now();
}

function bucketValue(input) {
  const digest = createHash('sha256').update(String(input)).digest('hex').slice(0, 8);
  return parseInt(digest, 16) % 10000;
}

function rolloutDecision(featureKey, rollout, tenantId, userId) {
  const data = safeJson(rollout, rollout || {});
  if (!data || typeof data !== 'object') return { allowed: true, reason: null };
  const pct = Number(data.percentage ?? data.percent ?? 100);
  if (!Number.isFinite(pct) || pct >= 100) return { allowed: true, reason: null };
  if (pct <= 0) return { allowed: false, reason: 'rollout_percentage_0' };
  const stickiness = String(data.stickiness || 'tenant');
  const identity = stickiness === 'user' && userId ? userId : tenantId || userId || 'anonymous';
  const bucket = bucketValue(`${featureKey}:${identity}`) / 100;
  return { allowed: bucket < pct, reason: `rollout_${pct}_percent`, bucket };
}

export function normalizeFeatureKey(value, options = {}) {
  const key = String(value || '').trim().toLowerCase().replace(/[^a-z0-9_:.\-]+/g, '_').replace(/^_+|_+$/g, '');
  if (!key && options.allowEmpty) return '';
  if (!FEATURE_KEY_RE.test(key)) throw Object.assign(new Error('Invalid feature key'), { status: 400 });
  return key;
}

export function featureForTable(table) {
  return TABLE_FEATURE_REQUIREMENTS[table] || null;
}

export function publicFeatureDecision(decision) {
  return {
    feature_key: decision.feature_key,
    enabled: Boolean(decision.enabled),
    source: decision.source,
    reason: decision.reason || null,
    plan_code: decision.plan_code || null,
    config: decision.config || {},
    limits: decision.limits || {},
  };
}

export async function ensureFeatureControlSchema(pool) {
  if (ensuredPools.has(pool)) return;

  await pool.execute(`CREATE TABLE IF NOT EXISTS feature_catalog (
    feature_key VARCHAR(96) PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    description TEXT NULL,
    category VARCHAR(80) NOT NULL DEFAULT 'platform',
    value_type ENUM('boolean','limit','json') NOT NULL DEFAULT 'boolean',
    default_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    default_config JSON NULL,
    status ENUM('active','preview','deprecated') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_feature_catalog_category (category, status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS saas_plan_feature_entitlements (
    id CHAR(36) PRIMARY KEY,
    plan_code VARCHAR(64) NOT NULL,
    feature_key VARCHAR(96) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    config JSON NULL,
    limits JSON NULL,
    source VARCHAR(64) NOT NULL DEFAULT 'seed',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_plan_feature (plan_code, feature_key),
    INDEX idx_plan_feature_key (feature_key),
    CONSTRAINT fk_plan_feature_plan FOREIGN KEY (plan_code) REFERENCES saas_plans(code) ON DELETE CASCADE,
    CONSTRAINT fk_plan_feature_catalog FOREIGN KEY (feature_key) REFERENCES feature_catalog(feature_key) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS tenant_feature_overrides (
    id CHAR(36) PRIMARY KEY,
    tenant_id CHAR(36) NOT NULL,
    feature_key VARCHAR(96) NOT NULL,
    enabled BOOLEAN NULL,
    config JSON NULL,
    limits JSON NULL,
    rollout JSON NULL,
    reason VARCHAR(255) NULL,
    expires_at TIMESTAMP NULL,
    created_by CHAR(36) NULL,
    updated_by CHAR(36) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_tenant_feature_override (tenant_id, feature_key),
    INDEX idx_tenant_feature_expiry (tenant_id, expires_at),
    CONSTRAINT fk_tenant_feature_tenant FOREIGN KEY (tenant_id) REFERENCES saas_tenants(id) ON DELETE CASCADE,
    CONSTRAINT fk_tenant_feature_catalog FOREIGN KEY (feature_key) REFERENCES feature_catalog(feature_key) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS user_feature_overrides (
    id CHAR(36) PRIMARY KEY,
    tenant_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    feature_key VARCHAR(96) NOT NULL,
    enabled BOOLEAN NULL,
    config JSON NULL,
    limits JSON NULL,
    rollout JSON NULL,
    reason VARCHAR(255) NULL,
    expires_at TIMESTAMP NULL,
    created_by CHAR(36) NULL,
    updated_by CHAR(36) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_feature_override (tenant_id, user_id, feature_key),
    INDEX idx_user_feature_lookup (tenant_id, user_id, expires_at),
    CONSTRAINT fk_user_feature_tenant FOREIGN KEY (tenant_id) REFERENCES saas_tenants(id) ON DELETE CASCADE,
    CONSTRAINT fk_user_feature_catalog FOREIGN KEY (feature_key) REFERENCES feature_catalog(feature_key) ON DELETE CASCADE,
    CONSTRAINT fk_user_feature_user FOREIGN KEY (user_id) REFERENCES auth_users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS feature_evaluation_audit (
    id CHAR(36) PRIMARY KEY,
    tenant_id CHAR(36) NULL,
    user_id CHAR(36) NULL,
    feature_key VARCHAR(96) NOT NULL,
    enabled BOOLEAN NOT NULL,
    source VARCHAR(96) NOT NULL,
    reason VARCHAR(255) NULL,
    metadata JSON NULL,
    evaluated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_feature_audit_tenant_time (tenant_id, evaluated_at),
    INDEX idx_feature_audit_key_time (feature_key, evaluated_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  for (const feature of FEATURE_CATALOG) {
    await pool.execute(`INSERT INTO feature_catalog (feature_key, name, description, category, value_type, default_enabled, default_config, status)
      VALUES (:featureKey, :name, :description, :category, :valueType, :defaultEnabled, CAST(:defaultConfig AS JSON), :status)
      ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description), category = VALUES(category), value_type = VALUES(value_type), default_enabled = VALUES(default_enabled), default_config = VALUES(default_config), status = VALUES(status)`, {
      featureKey: feature.key,
      name: feature.name,
      description: feature.description || '',
      category: feature.category || 'platform',
      valueType: feature.value_type || 'boolean',
      defaultEnabled: Boolean(feature.default_enabled),
      defaultConfig: JSON.stringify(feature.default_config || {}),
      status: feature.status || 'active',
    });
  }

  for (const [planCode, enabledKeys] of Object.entries(DEFAULT_PLAN_FEATURES)) {
    const enabled = new Set(enabledKeys);
    for (const feature of FEATURE_CATALOG) {
      await pool.execute(`INSERT IGNORE INTO saas_plan_feature_entitlements (id, plan_code, feature_key, enabled, config, limits, source)
        VALUES (:id, :planCode, :featureKey, :enabled, CAST(:config AS JSON), CAST(:limits AS JSON), 'seed')`, {
        id: randomUUID(),
        planCode,
        featureKey: feature.key,
        enabled: enabled.has(feature.key),
        config: JSON.stringify({}),
        limits: JSON.stringify({}),
      });
    }
  }

  ensuredPools.add(pool);
}

export async function getFeatureCatalogItem(pool, featureKey) {
  const key = normalizeFeatureKey(featureKey);
  const [rows] = await pool.execute('SELECT * FROM feature_catalog WHERE feature_key = :featureKey AND status <> \'deprecated\' LIMIT 1', { featureKey: key });
  const row = rows[0];
  if (!row) return null;
  return { ...row, default_enabled: Boolean(row.default_enabled), default_config: safeJson(row.default_config, {}) };
}

export async function listFeatureCatalog(pool) {
  await ensureFeatureControlSchema(pool);
  const [rows] = await pool.execute('SELECT * FROM feature_catalog WHERE status <> \'deprecated\' ORDER BY category ASC, feature_key ASC');
  return rows.map((row) => ({ ...row, default_enabled: Boolean(row.default_enabled), default_config: safeJson(row.default_config, {}) }));
}

export async function listPlanFeatureEntitlements(pool, planCode = null) {
  await ensureFeatureControlSchema(pool);
  const params = {};
  const where = planCode ? 'WHERE p.plan_code = :planCode' : '';
  if (planCode) params.planCode = String(planCode);
  const [rows] = await pool.execute(`SELECT p.*, c.name, c.category, c.description
    FROM saas_plan_feature_entitlements p
    JOIN feature_catalog c ON c.feature_key = p.feature_key
    ${where}
    ORDER BY p.plan_code ASC, c.category ASC, p.feature_key ASC`, params);
  return rows.map((row) => ({ ...row, enabled: Boolean(row.enabled), config: safeJson(row.config, {}), limits: safeJson(row.limits, {}) }));
}

export async function listTenantFeatureOverrides(pool, tenantId) {
  await ensureFeatureControlSchema(pool);
  if (!tenantId) return [];
  const [rows] = await pool.execute(`SELECT o.*, c.name, c.category, c.description
    FROM tenant_feature_overrides o
    JOIN feature_catalog c ON c.feature_key = o.feature_key
    WHERE o.tenant_id = :tenantId
    ORDER BY c.category ASC, o.feature_key ASC`, { tenantId });
  return rows.map((row) => ({ ...row, enabled: row.enabled === null || row.enabled === undefined ? null : Boolean(row.enabled), config: safeJson(row.config, {}), limits: safeJson(row.limits, {}), rollout: safeJson(row.rollout, {}) }));
}

export async function listUserFeatureOverrides(pool, tenantId, userId) {
  await ensureFeatureControlSchema(pool);
  if (!tenantId || !userId) return [];
  const [rows] = await pool.execute(`SELECT * FROM user_feature_overrides WHERE tenant_id = :tenantId AND user_id = :userId ORDER BY feature_key ASC`, { tenantId, userId });
  return rows.map((row) => ({ ...row, enabled: row.enabled === null || row.enabled === undefined ? null : Boolean(row.enabled), config: safeJson(row.config, {}), limits: safeJson(row.limits, {}), rollout: safeJson(row.rollout, {}) }));
}

async function getTenantPlan(pool, tenant, tenantId) {
  if (tenant?.plan_code) return tenant.plan_code;
  if (!tenantId) return 'free';
  const [rows] = await pool.execute('SELECT plan_code FROM saas_tenants WHERE id = :tenantId LIMIT 1', { tenantId });
  return rows[0]?.plan_code || 'free';
}

async function getPlanEntitlement(pool, planCode, featureKey) {
  const [rows] = await pool.execute('SELECT * FROM saas_plan_feature_entitlements WHERE plan_code = :planCode AND feature_key = :featureKey LIMIT 1', { planCode, featureKey });
  const row = rows[0];
  if (!row) return null;
  return { ...row, enabled: Boolean(row.enabled), config: safeJson(row.config, {}), limits: safeJson(row.limits, {}) };
}

async function getTenantOverride(pool, tenantId, featureKey) {
  if (!tenantId) return null;
  const [rows] = await pool.execute(`SELECT * FROM tenant_feature_overrides
    WHERE tenant_id = :tenantId AND feature_key = :featureKey AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP) LIMIT 1`, { tenantId, featureKey });
  const row = rows[0];
  if (!active(row)) return null;
  return { ...row, enabled: row.enabled === null || row.enabled === undefined ? null : Boolean(row.enabled), config: safeJson(row.config, {}), limits: safeJson(row.limits, {}), rollout: safeJson(row.rollout, {}) };
}

async function getUserOverride(pool, tenantId, userId, featureKey) {
  if (!tenantId || !userId) return null;
  const [rows] = await pool.execute(`SELECT * FROM user_feature_overrides
    WHERE tenant_id = :tenantId AND user_id = :userId AND feature_key = :featureKey AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP) LIMIT 1`, { tenantId, userId, featureKey });
  const row = rows[0];
  if (!active(row)) return null;
  return { ...row, enabled: row.enabled === null || row.enabled === undefined ? null : Boolean(row.enabled), config: safeJson(row.config, {}), limits: safeJson(row.limits, {}), rollout: safeJson(row.rollout, {}) };
}

export async function evaluateFeature(pool, options = {}) {
  await ensureFeatureControlSchema(pool);
  const featureKey = normalizeFeatureKey(options.featureKey || options.key);
  const tenantId = options.tenantId || options.tenant?.id || null;
  const userId = options.userId || options.user?.id || null;
  const { disabled, enabled } = killSwitches();
  const trace = [];

  if (disabled.has('*') || disabled.has(featureKey)) {
    return { feature_key: featureKey, enabled: false, source: 'environment_disabled', reason: 'FEATURE_FORCE_DISABLED', plan_code: null, config: {}, limits: {}, trace };
  }

  const catalog = await getFeatureCatalogItem(pool, featureKey);
  if (!catalog) {
    return { feature_key: featureKey, enabled: false, source: 'unknown_feature', reason: 'Feature is not present in feature_catalog', plan_code: null, config: {}, limits: {}, trace };
  }

  if (enabled.has('*') || enabled.has(featureKey)) {
    return { feature_key: featureKey, enabled: true, source: 'environment_enabled', reason: 'FEATURE_FORCE_ENABLED', plan_code: null, config: catalog.default_config || {}, limits: {}, trace };
  }

  const planCode = await getTenantPlan(pool, options.tenant, tenantId);
  const plan = await getPlanEntitlement(pool, planCode, featureKey);
  let decision = {
    feature_key: featureKey,
    enabled: plan ? Boolean(plan.enabled) : Boolean(catalog.default_enabled),
    source: plan ? 'plan_entitlement' : 'catalog_default',
    reason: plan ? `plan:${planCode}` : 'catalog_default',
    plan_code: planCode,
    config: deepMerge(catalog.default_config, plan?.config),
    limits: deepMerge(plan?.limits),
    trace,
  };
  trace.push({ source: decision.source, enabled: decision.enabled, reason: decision.reason });

  const tenantOverride = await getTenantOverride(pool, tenantId, featureKey);
  if (tenantOverride) {
    decision.config = deepMerge(decision.config, tenantOverride.config);
    decision.limits = deepMerge(decision.limits, tenantOverride.limits);
    if (tenantOverride.enabled !== null) {
      const rollout = tenantOverride.enabled ? rolloutDecision(featureKey, tenantOverride.rollout, tenantId, userId) : { allowed: false, reason: 'tenant_override_disabled' };
      decision.enabled = Boolean(tenantOverride.enabled) && rollout.allowed;
      decision.source = 'tenant_override';
      decision.reason = tenantOverride.reason || rollout.reason || 'tenant_override';
      trace.push({ source: 'tenant_override', enabled: decision.enabled, reason: decision.reason, rollout: rollout.reason, bucket: rollout.bucket });
    } else {
      trace.push({ source: 'tenant_override_config', enabled: decision.enabled, reason: tenantOverride.reason || 'config_override' });
    }
  }

  const userOverride = await getUserOverride(pool, tenantId, userId, featureKey);
  if (userOverride) {
    decision.config = deepMerge(decision.config, userOverride.config);
    decision.limits = deepMerge(decision.limits, userOverride.limits);
    if (userOverride.enabled !== null) {
      const rollout = userOverride.enabled ? rolloutDecision(featureKey, userOverride.rollout, tenantId, userId) : { allowed: false, reason: 'user_override_disabled' };
      decision.enabled = Boolean(userOverride.enabled) && rollout.allowed;
      decision.source = 'user_override';
      decision.reason = userOverride.reason || rollout.reason || 'user_override';
      trace.push({ source: 'user_override', enabled: decision.enabled, reason: decision.reason, rollout: rollout.reason, bucket: rollout.bucket });
    } else {
      trace.push({ source: 'user_override_config', enabled: decision.enabled, reason: userOverride.reason || 'config_override' });
    }
  }

  return decision;
}

export async function evaluateFeatureSet(pool, options = {}) {
  await ensureFeatureControlSchema(pool);
  const catalog = options.keys?.length ? options.keys.map((key) => ({ feature_key: normalizeFeatureKey(key) })) : await listFeatureCatalog(pool);
  const features = {};
  for (const item of catalog) {
    const decision = await evaluateFeature(pool, { ...options, featureKey: item.feature_key });
    features[item.feature_key] = options.includeTrace ? decision : publicFeatureDecision(decision);
  }
  return features;
}

export async function assertFeatureEnabled(pool, options = {}) {
  const decision = await evaluateFeature(pool, options);
  if (!decision.enabled) {
    const error = Object.assign(new Error(`Feature disabled: ${decision.feature_key}`), {
      status: decision.source === 'plan_entitlement' || decision.source === 'catalog_default' ? 402 : 403,
      feature: publicFeatureDecision(decision),
    });
    throw error;
  }
  return decision;
}

export async function upsertTenantFeatureOverride(pool, payload = {}) {
  await ensureFeatureControlSchema(pool);
  const tenantId = payload.tenantId || payload.tenant_id;
  const featureKey = normalizeFeatureKey(payload.featureKey || payload.feature_key);
  if (!tenantId) throw Object.assign(new Error('tenant_id is required'), { status: 400 });
  await getFeatureCatalogItem(pool, featureKey).then((feature) => {
    if (!feature) throw Object.assign(new Error('Unknown feature'), { status: 404 });
  });
  const id = payload.id || randomUUID();
  const enabled = normalizeOptionalBoolean(payload.enabled);
  const config = JSON.stringify(payload.config && typeof payload.config === 'object' ? payload.config : {});
  const limits = JSON.stringify(payload.limits && typeof payload.limits === 'object' ? payload.limits : {});
  const rollout = JSON.stringify(payload.rollout && typeof payload.rollout === 'object' ? payload.rollout : {});
  const reason = String(payload.reason || '').slice(0, 255) || null;
  const expiresAt = payload.expiresAt || payload.expires_at || null;
  const actor = payload.actorUserId || payload.updated_by || payload.created_by || null;
  await pool.execute(`INSERT INTO tenant_feature_overrides (id, tenant_id, feature_key, enabled, config, limits, rollout, reason, expires_at, created_by, updated_by)
    VALUES (:id, :tenantId, :featureKey, :enabled, CAST(:config AS JSON), CAST(:limits AS JSON), CAST(:rollout AS JSON), :reason, :expiresAt, :actor, :actor)
    ON DUPLICATE KEY UPDATE enabled = VALUES(enabled), config = VALUES(config), limits = VALUES(limits), rollout = VALUES(rollout), reason = VALUES(reason), expires_at = VALUES(expires_at), updated_by = VALUES(updated_by)`, {
    id, tenantId, featureKey, enabled, config, limits, rollout, reason, expiresAt, actor,
  });
  const [rows] = await pool.execute('SELECT * FROM tenant_feature_overrides WHERE tenant_id = :tenantId AND feature_key = :featureKey LIMIT 1', { tenantId, featureKey });
  const row = rows[0];
  return { ...row, enabled: row.enabled === null || row.enabled === undefined ? null : Boolean(row.enabled), config: safeJson(row.config, {}), limits: safeJson(row.limits, {}), rollout: safeJson(row.rollout, {}) };
}

export async function deleteTenantFeatureOverride(pool, tenantId, featureKey) {
  await ensureFeatureControlSchema(pool);
  const key = normalizeFeatureKey(featureKey);
  await pool.execute('DELETE FROM tenant_feature_overrides WHERE tenant_id = :tenantId AND feature_key = :featureKey', { tenantId, featureKey: key });
  return { ok: true, feature_key: key };
}

export async function upsertPlanFeatureEntitlement(pool, payload = {}) {
  await ensureFeatureControlSchema(pool);
  const planCode = String(payload.planCode || payload.plan_code || '').trim().toLowerCase();
  const featureKey = normalizeFeatureKey(payload.featureKey || payload.feature_key);
  if (!planCode) throw Object.assign(new Error('plan_code is required'), { status: 400 });
  await getFeatureCatalogItem(pool, featureKey).then((feature) => {
    if (!feature) throw Object.assign(new Error('Unknown feature'), { status: 404 });
  });
  const enabled = normalizeBoolean(payload.enabled, false);
  const config = JSON.stringify(payload.config && typeof payload.config === 'object' ? payload.config : {});
  const limits = JSON.stringify(payload.limits && typeof payload.limits === 'object' ? payload.limits : {});
  await pool.execute(`INSERT INTO saas_plan_feature_entitlements (id, plan_code, feature_key, enabled, config, limits, source)
    VALUES (:id, :planCode, :featureKey, :enabled, CAST(:config AS JSON), CAST(:limits AS JSON), 'admin')
    ON DUPLICATE KEY UPDATE enabled = VALUES(enabled), config = VALUES(config), limits = VALUES(limits), source = 'admin'`, {
    id: payload.id || randomUUID(), planCode, featureKey, enabled, config, limits,
  });
  const [rows] = await pool.execute('SELECT * FROM saas_plan_feature_entitlements WHERE plan_code = :planCode AND feature_key = :featureKey LIMIT 1', { planCode, featureKey });
  const row = rows[0];
  return { ...row, enabled: Boolean(row.enabled), config: safeJson(row.config, {}), limits: safeJson(row.limits, {}) };
}

export async function planFeaturesAsMap(pool) {
  const rows = await listPlanFeatureEntitlements(pool);
  return rows.reduce((acc, row) => {
    acc[row.plan_code] ||= {};
    acc[row.plan_code][row.feature_key] = Boolean(row.enabled);
    return acc;
  }, {});
}
