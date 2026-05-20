import { randomUUID } from 'crypto';

const DEFAULT_PLAN = process.env.SAAS_DEFAULT_PLAN || 'free';
const DEFAULT_TENANT_SLUG = process.env.SAAS_DEFAULT_TENANT_SLUG || 'main';
const DEFAULT_TENANT_NAME = process.env.SAAS_DEFAULT_TENANT_NAME || 'Ibtekar Workspace';

export function slugifyTenant(value) {
  const base = String(value || DEFAULT_TENANT_SLUG)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || DEFAULT_TENANT_SLUG;
}


async function columnExists(pool, tableName, columnName) {
  const [rows] = await pool.execute(
    `SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :tableName AND COLUMN_NAME = :columnName LIMIT 1`,
    { tableName, columnName }
  );
  return Boolean(rows[0]);
}

async function indexExists(pool, tableName, indexName) {
  const [rows] = await pool.execute(
    `SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :tableName AND INDEX_NAME = :indexName LIMIT 1`,
    { tableName, indexName }
  );
  return Boolean(rows[0]);
}

async function ensureTenantColumns(pool) {
  if (!(await columnExists(pool, 'app_records', 'tenant_id'))) {
    await pool.execute('ALTER TABLE app_records ADD COLUMN tenant_id CHAR(36) NULL AFTER table_name');
  }
  if (!(await indexExists(pool, 'app_records', 'idx_app_records_tenant_table'))) {
    await pool.execute('ALTER TABLE app_records ADD INDEX idx_app_records_tenant_table (tenant_id, table_name, created_at)');
  }
  if (!(await columnExists(pool, 'audit_log', 'tenant_id'))) {
    await pool.execute('ALTER TABLE audit_log ADD COLUMN tenant_id CHAR(36) NULL AFTER id');
  }
  if (!(await indexExists(pool, 'audit_log', 'idx_audit_tenant_created'))) {
    await pool.execute('ALTER TABLE audit_log ADD INDEX idx_audit_tenant_created (tenant_id, created_at)');
  }
}

function publicTenant(row) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    status: row.status,
    plan_code: row.plan_code,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function ensureSaasSchema(pool) {
  await ensureTenantColumns(pool);
  await pool.execute(`CREATE TABLE IF NOT EXISTS saas_plans (
    code VARCHAR(64) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    monthly_price_cents INT NOT NULL DEFAULT 0,
    max_members INT NOT NULL DEFAULT 5,
    max_records INT NOT NULL DEFAULT 10000,
    features JSON NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS saas_tenants (
    id CHAR(36) PRIMARY KEY,
    slug VARCHAR(96) NOT NULL UNIQUE,
    name VARCHAR(160) NOT NULL,
    owner_user_id CHAR(36) NULL,
    status ENUM('active','trialing','past_due','suspended','cancelled') NOT NULL DEFAULT 'active',
    plan_code VARCHAR(64) NOT NULL DEFAULT 'free',
    trial_ends_at TIMESTAMP NULL,
    settings JSON NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_saas_tenants_owner (owner_user_id),
    INDEX idx_saas_tenants_status_plan (status, plan_code)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS saas_tenant_memberships (
    id CHAR(36) PRIMARY KEY,
    tenant_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    role ENUM('owner','admin','security_admin','manager','member','viewer','billing') NOT NULL DEFAULT 'member',
    status ENUM('active','invited','disabled') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_saas_membership (tenant_id, user_id),
    INDEX idx_saas_members_user (user_id),
    CONSTRAINT fk_saas_members_tenant FOREIGN KEY (tenant_id) REFERENCES saas_tenants(id) ON DELETE CASCADE,
    CONSTRAINT fk_saas_members_user FOREIGN KEY (user_id) REFERENCES auth_users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS saas_subscriptions (
    id CHAR(36) PRIMARY KEY,
    tenant_id CHAR(36) NOT NULL,
    plan_code VARCHAR(64) NOT NULL,
    status ENUM('trialing','active','past_due','cancelled','incomplete') NOT NULL DEFAULT 'active',
    provider VARCHAR(64) NULL,
    provider_customer_id VARCHAR(160) NULL,
    provider_subscription_id VARCHAR(160) NULL,
    current_period_start TIMESTAMP NULL,
    current_period_end TIMESTAMP NULL,
    cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSON NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_saas_subscription_tenant (tenant_id),
    INDEX idx_saas_subscriptions_status (status),
    CONSTRAINT fk_saas_subscriptions_tenant FOREIGN KEY (tenant_id) REFERENCES saas_tenants(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS saas_invitations (
    id CHAR(36) PRIMARY KEY,
    tenant_id CHAR(36) NOT NULL,
    email VARCHAR(255) NOT NULL,
    role ENUM('admin','security_admin','manager','member','viewer','billing') NOT NULL DEFAULT 'member',
    token_hash CHAR(64) NOT NULL UNIQUE,
    invited_by CHAR(36) NULL,
    accepted_by CHAR(36) NULL,
    accepted_at TIMESTAMP NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_saas_invites_tenant_email (tenant_id, email),
    CONSTRAINT fk_saas_invites_tenant FOREIGN KEY (tenant_id) REFERENCES saas_tenants(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute("INSERT IGNORE INTO saas_plans (code, name, monthly_price_cents, max_members, max_records, features) VALUES ('free','Free',0,5,10000, CAST('{\"projects\":true,\"community\":true}' AS JSON)), ('team','Team',2900,25,100000, CAST('{\"projects\":true,\"community\":true,\"reports\":true}' AS JSON)), ('business','Business',9900,100,1000000, CAST('{\"projects\":true,\"community\":true,\"reports\":true,\"api\":true}' AS JSON)), ('enterprise','Enterprise',0,1000,10000000, CAST('{\"projects\":true,\"community\":true,\"reports\":true,\"api\":true,\"sso\":true}' AS JSON))");

  await pool.execute(`INSERT IGNORE INTO saas_tenants (id, slug, name, plan_code, settings) VALUES (:id, :slug, :name, :plan, CAST(:settings AS JSON))`, {
    id: process.env.SAAS_DEFAULT_TENANT_ID || '00000000-0000-4000-8000-000000000001',
    slug: DEFAULT_TENANT_SLUG,
    name: DEFAULT_TENANT_NAME,
    plan: DEFAULT_PLAN,
    settings: JSON.stringify({ system_default: true })
  });
}

export async function getDefaultTenant(pool) {
  await ensureSaasSchema(pool);
  const [rows] = await pool.execute('SELECT * FROM saas_tenants WHERE slug = :slug AND status IN (\'active\',\'trialing\') LIMIT 1', { slug: DEFAULT_TENANT_SLUG });
  return publicTenant(rows[0]);
}

export async function getTenantBySlug(pool, slug) {
  const [rows] = await pool.execute('SELECT * FROM saas_tenants WHERE slug = :slug AND status IN (\'active\',\'trialing\') LIMIT 1', { slug: slugifyTenant(slug) });
  return publicTenant(rows[0]);
}

export async function getTenantById(pool, tenantId) {
  if (!tenantId) return null;
  const [rows] = await pool.execute('SELECT * FROM saas_tenants WHERE id = :tenantId AND status IN (\'active\',\'trialing\') LIMIT 1', { tenantId });
  return publicTenant(rows[0]);
}

export async function getUserMembership(pool, tenantId, userId) {
  if (!tenantId || !userId) return null;
  const [rows] = await pool.execute('SELECT * FROM saas_tenant_memberships WHERE tenant_id = :tenantId AND user_id = :userId AND status = \'active\' LIMIT 1', { tenantId, userId });
  return rows[0] || null;
}

export async function listUserTenants(pool, userId) {
  if (!userId) return [];
  const [rows] = await pool.execute(`SELECT t.id, t.slug, t.name, t.status, t.plan_code, m.role, m.status AS membership_status
    FROM saas_tenant_memberships m
    JOIN saas_tenants t ON t.id = m.tenant_id
    WHERE m.user_id = :userId AND m.status = 'active' AND t.status IN ('active','trialing')
    ORDER BY m.created_at ASC`, { userId });
  return rows.map((row) => ({ id: row.id, slug: row.slug, name: row.name, status: row.status, plan_code: row.plan_code, role: row.role }));
}

export async function getPreferredTenant(pool, userId, requestedTenantId = null, requestedSlug = null) {
  if (requestedTenantId) {
    const membership = await getUserMembership(pool, requestedTenantId, userId);
    if (membership) return getTenantById(pool, requestedTenantId);
  }
  if (requestedSlug) {
    const tenant = await getTenantBySlug(pool, requestedSlug);
    if (tenant && await getUserMembership(pool, tenant.id, userId)) return tenant;
  }
  const tenants = await listUserTenants(pool, userId);
  if (tenants[0]) return tenants[0];
  return getDefaultTenant(pool);
}

export async function createTenantForUser(pool, user, options = {}) {
  await ensureSaasSchema(pool);
  const baseName = String(options.name || options.displayName || user.email?.split('@')[0] || 'Workspace').slice(0, 120);
  const baseSlug = slugifyTenant(options.slug || baseName);
  let slug = baseSlug;
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const id = randomUUID();
    try {
      await pool.execute('INSERT INTO saas_tenants (id, slug, name, owner_user_id, plan_code, settings) VALUES (:id, :slug, :name, :owner, :plan, CAST(:settings AS JSON))', {
        id,
        slug,
        name: baseName,
        owner: user.id,
        plan: options.plan || DEFAULT_PLAN,
        settings: JSON.stringify({ personal_workspace: true })
      });
      await pool.execute('INSERT INTO saas_tenant_memberships (id, tenant_id, user_id, role, status) VALUES (:id, :tenantId, :userId, \'owner\', \'active\')', {
        id: randomUUID(), tenantId: id, userId: user.id
      });
      await pool.execute('INSERT INTO saas_subscriptions (id, tenant_id, plan_code, status) VALUES (:id, :tenantId, :plan, \'active\')', {
        id: randomUUID(), tenantId: id, plan: options.plan || DEFAULT_PLAN
      });
      return getTenantById(pool, id);
    } catch (error) {
      if (error.code !== 'ER_DUP_ENTRY') throw error;
      slug = `${baseSlug}-${attempt + 2}`.slice(0, 96);
    }
  }
  throw new Error('Could not create tenant');
}

export async function ensureUserTenant(pool, user) {
  const tenants = await listUserTenants(pool, user.id);
  if (tenants[0]) return tenants[0];
  return createTenantForUser(pool, user, { displayName: user.user_metadata?.display_name || user.email });
}

export function tenantFromRequest(req) {
  const headerTenantId = req.headers['x-tenant-id'];
  const headerTenantSlug = req.headers['x-tenant-slug'];
  const queryTenantId = req.query?.tenant_id;
  const queryTenantSlug = req.query?.tenant_slug;
  const jwtTenantId = req.jwtTenantId || req.authTenantId || '';
  const host = String(req.headers.host || '').split(':')[0];
  const rootDomain = String(process.env.SAAS_ROOT_DOMAIN || '').toLowerCase();
  let subdomainSlug = '';
  if (rootDomain && host.endsWith(rootDomain)) {
    const prefix = host.slice(0, -rootDomain.length).replace(/\.$/, '');
    if (prefix && !['www', 'api'].includes(prefix)) subdomainSlug = prefix;
  }
  return {
    tenantId: headerTenantId || queryTenantId || jwtTenantId || '',
    tenantSlug: headerTenantSlug || queryTenantSlug || subdomainSlug || '',
  };
}

export async function resolveTenant(pool, req, user = null) {
  await ensureSaasSchema(pool);
  const requested = tenantFromRequest(req);
  let tenant = null;
  if (user?.id) tenant = await getPreferredTenant(pool, user.id, requested.tenantId, requested.tenantSlug);
  if (!tenant && requested.tenantId) tenant = await getTenantById(pool, requested.tenantId);
  if (!tenant && requested.tenantSlug) tenant = await getTenantBySlug(pool, requested.tenantSlug);
  if (!tenant) tenant = await getDefaultTenant(pool);
  return tenant;
}

export async function canManageTenant(pool, user, tenantId) {
  if (!user?.id || !tenantId) return false;
  const membership = await getUserMembership(pool, tenantId, user.id);
  return ['owner', 'admin', 'billing'].includes(String(membership?.role || ''));
}

export async function requireTenantManager(pool, req, res, next) {
  if (!(await canManageTenant(pool, req.user, req.tenant?.id))) return res.status(403).json({ error: 'Tenant admin role required' });
  return next();
}

export { publicTenant };
