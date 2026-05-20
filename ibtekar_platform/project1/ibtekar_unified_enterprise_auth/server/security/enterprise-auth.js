import { createCipheriv, createDecipheriv, createHash, createHmac, createPublicKey, createVerify, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'crypto';
import { deflateRawSync } from 'zlib';
import bcrypt from 'bcryptjs';

const APP_ROLE_VALUES = new Set(['researcher', 'investor', 'innovator', 'admin']);
const TENANT_ROLE_VALUES = new Set(['owner', 'admin', 'security_admin', 'manager', 'member', 'viewer', 'billing']);
const IDEMPOTENT_SQL_SUCCESS = [{ affectedRows: 0 }];

export const tenantRolePermissions = {
  owner: ['tenant:read', 'tenant:update', 'members:read', 'members:write', 'billing:read', 'billing:write', 'sso:read', 'sso:write', 'mfa:manage', 'scim:manage', 'rbac:manage', 'records:admin', 'audit:read'],
  admin: ['tenant:read', 'tenant:update', 'members:read', 'members:write', 'billing:read', 'sso:read', 'sso:write', 'mfa:manage', 'scim:manage', 'rbac:manage', 'records:admin', 'audit:read'],
  security_admin: ['tenant:read', 'members:read', 'sso:read', 'sso:write', 'mfa:manage', 'scim:manage', 'rbac:manage', 'audit:read'],
  manager: ['tenant:read', 'members:read', 'records:read', 'records:write', 'audit:read'],
  member: ['tenant:read', 'records:read', 'records:write'],
  viewer: ['tenant:read', 'records:read'],
  billing: ['tenant:read', 'billing:read', 'billing:write'],
};

export const appRolePermissions = {
  admin: ['app:admin', 'records:admin'],
  innovator: ['projects:create', 'projects:update:own', 'community:write'],
  researcher: ['projects:review', 'reports:read', 'community:write'],
  investor: ['investments:read', 'projects:contact', 'community:write'],
};

export function safeJson(value, fallback = {}) {
  if (value == null) return fallback;
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return fallback; }
}

function utcDateAfter(seconds) {
  return new Date(Date.now() + seconds * 1000).toISOString().slice(0, 19).replace('T', ' ');
}

function normalizeTenantRole(role, fallback = 'member') {
  const value = String(role || '').toLowerCase();
  return TENANT_ROLE_VALUES.has(value) ? value : fallback;
}

function normalizeAppRole(role, fallback = 'innovator') {
  const value = String(role || '').toLowerCase();
  return APP_ROLE_VALUES.has(value) ? value : fallback;
}

function normalizeProviderType(type) {
  const value = String(type || '').toLowerCase();
  return ['oidc', 'oauth2', 'saml'].includes(value) ? value : 'oidc';
}

function normalizeStatus(status) {
  const value = String(status || '').toLowerCase();
  return value === 'disabled' ? 'disabled' : 'active';
}

function encryptionKey() {
  const raw = process.env.ENTERPRISE_AUTH_ENCRYPTION_KEY || process.env.JWT_SECRET || 'development-enterprise-auth-key-change-me';
  return createHash('sha256').update(String(raw)).digest();
}

export function encryptSecret(value) {
  if (!value) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(value), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

export function decryptSecret(value) {
  if (!value) return '';
  const [version, iv64, tag64, payload64] = String(value).split(':');
  if (version !== 'v1' || !iv64 || !tag64 || !payload64) return '';
  try {
    const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(iv64, 'base64url'));
    decipher.setAuthTag(Buffer.from(tag64, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(payload64, 'base64url')), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

export function hashSecret(value) {
  return createHash('sha256').update(String(value || '')).digest('hex');
}

export function safeTokenEqual(input, expectedHash) {
  if (!input || !expectedHash) return false;
  const left = Buffer.from(hashSecret(input), 'hex');
  const right = Buffer.from(String(expectedHash), 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
}

export function base64UrlJson(value) {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
}

export function parseBase64UrlJson(value, fallback = null) {
  try { return JSON.parse(Buffer.from(String(value || ''), 'base64url').toString('utf8')); } catch { return fallback; }
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buffer) {
  let bits = '';
  for (const byte of buffer) bits += byte.toString(2).padStart(8, '0');
  let output = '';
  for (let i = 0; i < bits.length; i += 5) {
    const chunk = bits.slice(i, i + 5).padEnd(5, '0');
    output += BASE32_ALPHABET[parseInt(chunk, 2)];
  }
  return output;
}

export function base32Decode(value) {
  const clean = String(value || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = '';
  for (const char of clean) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index >= 0) bits += index.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

export function generateTotpSecret() {
  return base32Encode(randomBytes(20));
}

export function totpCode(secret, timestamp = Date.now(), stepSeconds = 30) {
  const key = base32Decode(secret);
  const counter = Math.floor(timestamp / 1000 / stepSeconds);
  const buffer = Buffer.alloc(8);
  buffer.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buffer.writeUInt32BE(counter >>> 0, 4);
  const hmac = createHmac('sha1', key).update(buffer).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary = ((hmac[offset] & 0x7f) << 24) | ((hmac[offset + 1] & 0xff) << 16) | ((hmac[offset + 2] & 0xff) << 8) | (hmac[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

export function verifyTotp(secret, code, options = {}) {
  const clean = String(code || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean)) return false;
  const window = Number(options.window ?? 1);
  const now = Number(options.timestamp || Date.now());
  const stepMs = Number(options.stepSeconds || 30) * 1000;
  for (let skew = -window; skew <= window; skew += 1) {
    if (totpCode(secret, now + skew * stepMs, Number(options.stepSeconds || 30)) === clean) return true;
  }
  return false;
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

async function ensureMembershipRoleSupportsEnterprise(pool) {
  try {
    const [membershipRows] = await pool.execute(
      `SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'saas_tenant_memberships' AND COLUMN_NAME = 'role' LIMIT 1`
    );
    const membershipType = String(membershipRows[0]?.COLUMN_TYPE || membershipRows[0]?.column_type || '');
    if (membershipType && !membershipType.includes("'security_admin'")) {
      await pool.execute(`ALTER TABLE saas_tenant_memberships MODIFY role ENUM('owner','admin','security_admin','manager','member','viewer','billing') NOT NULL DEFAULT 'member'`);
    }

    const [inviteRows] = await pool.execute(
      `SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'saas_invitations' AND COLUMN_NAME = 'role' LIMIT 1`
    );
    const inviteType = String(inviteRows[0]?.COLUMN_TYPE || inviteRows[0]?.column_type || '');
    if (inviteType && !inviteType.includes("'security_admin'")) {
      await pool.execute(`ALTER TABLE saas_invitations MODIFY role ENUM('admin','security_admin','manager','member','viewer','billing') NOT NULL DEFAULT 'member'`);
    }
  } catch {
    return IDEMPOTENT_SQL_SUCCESS;
  }
}

export async function ensureEnterpriseAuthSchema(pool) {
  await ensureMembershipRoleSupportsEnterprise(pool);
  await pool.execute(`CREATE TABLE IF NOT EXISTS enterprise_identity_providers (
    id CHAR(36) PRIMARY KEY,
    tenant_id CHAR(36) NOT NULL,
    type ENUM('oidc','oauth2','saml') NOT NULL DEFAULT 'oidc',
    name VARCHAR(160) NOT NULL,
    status ENUM('active','disabled') NOT NULL DEFAULT 'active',
    issuer VARCHAR(500) NULL,
    authorization_url VARCHAR(1000) NULL,
    token_url VARCHAR(1000) NULL,
    userinfo_url VARCHAR(1000) NULL,
    jwks_url VARCHAR(1000) NULL,
    client_id VARCHAR(500) NULL,
    client_secret_ciphertext TEXT NULL,
    scopes VARCHAR(500) NULL,
    metadata JSON NULL,
    attribute_map JSON NULL,
    created_by CHAR(36) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_enterprise_idp_tenant_status (tenant_id, status),
    CONSTRAINT fk_enterprise_idp_tenant FOREIGN KEY (tenant_id) REFERENCES saas_tenants(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS enterprise_sso_states (
    state_hash CHAR(64) PRIMARY KEY,
    tenant_id CHAR(36) NOT NULL,
    provider_id CHAR(36) NOT NULL,
    redirect_to TEXT NULL,
    code_verifier VARCHAR(160) NULL,
    nonce VARCHAR(160) NULL,
    expires_at TIMESTAMP NOT NULL,
    consumed_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_enterprise_sso_state_provider (provider_id, expires_at),
    CONSTRAINT fk_enterprise_sso_state_provider FOREIGN KEY (provider_id) REFERENCES enterprise_identity_providers(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS enterprise_sso_identities (
    id CHAR(36) PRIMARY KEY,
    tenant_id CHAR(36) NOT NULL,
    provider_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    external_subject VARCHAR(500) NOT NULL,
    email VARCHAR(255) NULL,
    profile JSON NULL,
    last_login_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_enterprise_identity_subject (tenant_id, provider_id, external_subject),
    INDEX idx_enterprise_identity_email (tenant_id, email),
    INDEX idx_enterprise_identity_user (user_id),
    CONSTRAINT fk_enterprise_identity_tenant FOREIGN KEY (tenant_id) REFERENCES saas_tenants(id) ON DELETE CASCADE,
    CONSTRAINT fk_enterprise_identity_provider FOREIGN KEY (provider_id) REFERENCES enterprise_identity_providers(id) ON DELETE CASCADE,
    CONSTRAINT fk_enterprise_identity_user FOREIGN KEY (user_id) REFERENCES auth_users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS enterprise_mfa_factors (
    id CHAR(36) PRIMARY KEY,
    tenant_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    factor_type ENUM('totp','email_otp') NOT NULL DEFAULT 'totp',
    label VARCHAR(160) NULL,
    secret_ciphertext TEXT NULL,
    status ENUM('pending','active','disabled') NOT NULL DEFAULT 'pending',
    confirmed_at TIMESTAMP NULL,
    last_used_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_enterprise_mfa_user (tenant_id, user_id, status),
    CONSTRAINT fk_enterprise_mfa_tenant FOREIGN KEY (tenant_id) REFERENCES saas_tenants(id) ON DELETE CASCADE,
    CONSTRAINT fk_enterprise_mfa_user FOREIGN KEY (user_id) REFERENCES auth_users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS enterprise_mfa_challenges (
    id CHAR(36) PRIMARY KEY,
    tenant_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    purpose ENUM('login','step_up','setup') NOT NULL DEFAULT 'login',
    factor_type ENUM('totp','email_otp') NOT NULL DEFAULT 'totp',
    challenge_hash CHAR(64) NULL,
    expires_at TIMESTAMP NOT NULL,
    consumed_at TIMESTAMP NULL,
    metadata JSON NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_enterprise_mfa_challenge_user (tenant_id, user_id, expires_at),
    CONSTRAINT fk_enterprise_mfa_challenge_tenant FOREIGN KEY (tenant_id) REFERENCES saas_tenants(id) ON DELETE CASCADE,
    CONSTRAINT fk_enterprise_mfa_challenge_user FOREIGN KEY (user_id) REFERENCES auth_users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS enterprise_scim_tokens (
    id CHAR(36) PRIMARY KEY,
    tenant_id CHAR(36) NOT NULL,
    name VARCHAR(160) NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    scopes JSON NULL,
    expires_at TIMESTAMP NULL,
    revoked_at TIMESTAMP NULL,
    last_used_at TIMESTAMP NULL,
    created_by CHAR(36) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_enterprise_scim_tokens_tenant (tenant_id, revoked_at),
    CONSTRAINT fk_enterprise_scim_tenant FOREIGN KEY (tenant_id) REFERENCES saas_tenants(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS enterprise_role_bindings (
    id CHAR(36) PRIMARY KEY,
    tenant_id CHAR(36) NOT NULL,
    external_group VARCHAR(255) NOT NULL,
    tenant_role ENUM('owner','admin','security_admin','manager','member','viewer','billing') NULL,
    app_role ENUM('researcher','investor','innovator','admin') NULL,
    permissions JSON NULL,
    priority INT NOT NULL DEFAULT 100,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_enterprise_role_binding (tenant_id, external_group),
    INDEX idx_enterprise_role_binding_tenant_priority (tenant_id, priority),
    CONSTRAINT fk_enterprise_role_binding_tenant FOREIGN KEY (tenant_id) REFERENCES saas_tenants(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS enterprise_role_assignments (
    id CHAR(36) PRIMARY KEY,
    tenant_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    source ENUM('manual','sso','scim') NOT NULL DEFAULT 'manual',
    tenant_role ENUM('owner','admin','security_admin','manager','member','viewer','billing') NULL,
    app_role ENUM('researcher','investor','innovator','admin') NULL,
    permissions JSON NULL,
    expires_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_enterprise_role_assignment (tenant_id, user_id, source),
    INDEX idx_enterprise_role_assignment_user (tenant_id, user_id),
    CONSTRAINT fk_enterprise_role_assignment_tenant FOREIGN KEY (tenant_id) REFERENCES saas_tenants(id) ON DELETE CASCADE,
    CONSTRAINT fk_enterprise_role_assignment_user FOREIGN KEY (user_id) REFERENCES auth_users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS enterprise_auth_audit (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    tenant_id CHAR(36) NULL,
    actor_user_id CHAR(36) NULL,
    event_type VARCHAR(96) NOT NULL,
    target_type VARCHAR(96) NULL,
    target_id VARCHAR(160) NULL,
    ip_address VARCHAR(64) NULL,
    metadata JSON NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_enterprise_auth_audit_tenant_created (tenant_id, created_at),
    INDEX idx_enterprise_auth_audit_actor_created (actor_user_id, created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  if (!(await columnExists(pool, 'auth_users', 'external_provisioned_at'))) {
    await pool.execute('ALTER TABLE auth_users ADD COLUMN external_provisioned_at TIMESTAMP NULL AFTER last_login_at').catch(() => undefined);
  }
  if (!(await indexExists(pool, 'auth_users', 'idx_auth_users_external'))) {
    await pool.execute('ALTER TABLE auth_users ADD INDEX idx_auth_users_external (external_provisioned_at)').catch(() => undefined);
  }
}

export function publicIdentityProvider(row) {
  if (!row) return null;
  const metadata = safeJson(row.metadata, {});
  const attributeMap = safeJson(row.attribute_map, {});
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    type: row.type,
    name: row.name,
    status: row.status,
    issuer: row.issuer,
    authorization_url: row.authorization_url,
    token_url_configured: Boolean(row.token_url),
    userinfo_url_configured: Boolean(row.userinfo_url),
    jwks_url_configured: Boolean(row.jwks_url),
    client_id: row.client_id,
    scopes: row.scopes,
    metadata,
    attribute_map: attributeMap,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function publicMfaFactor(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    user_id: row.user_id,
    factor_type: row.factor_type,
    label: row.label,
    status: row.status,
    confirmed_at: row.confirmed_at,
    last_used_at: row.last_used_at,
    created_at: row.created_at,
  };
}

export function publicScimToken(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    name: row.name,
    scopes: safeJson(row.scopes, []),
    expires_at: row.expires_at,
    revoked_at: row.revoked_at,
    last_used_at: row.last_used_at,
    created_by: row.created_by,
    created_at: row.created_at,
  };
}

export function publicRoleBinding(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    external_group: row.external_group,
    tenant_role: row.tenant_role,
    app_role: row.app_role,
    permissions: safeJson(row.permissions, []),
    priority: Number(row.priority || 100),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function auditEnterpriseAuth(pool, event = {}) {
  await pool.execute(
    'INSERT INTO enterprise_auth_audit (tenant_id, actor_user_id, event_type, target_type, target_id, ip_address, metadata) VALUES (:tenant_id, :actor_user_id, :event_type, :target_type, :target_id, :ip_address, CAST(:metadata AS JSON))',
    {
      tenant_id: event.tenant_id || null,
      actor_user_id: event.actor_user_id || null,
      event_type: String(event.event_type || 'enterprise_auth.event').slice(0, 96),
      target_type: event.target_type || null,
      target_id: event.target_id || null,
      ip_address: event.ip_address || null,
      metadata: JSON.stringify(event.metadata || {}),
    }
  ).catch(() => undefined);
}

export async function getTenantEnterpriseSettings(pool, tenantId) {
  const [rows] = await pool.execute('SELECT settings FROM saas_tenants WHERE id = :tenantId LIMIT 1', { tenantId });
  const root = safeJson(rows[0]?.settings, {});
  const enterprise = safeJson(root.enterprise_auth, {});
  return {
    mfa_required: Boolean(enterprise.mfa_required),
    sso_required: Boolean(enterprise.sso_required),
    sso_required_domains: Array.isArray(enterprise.sso_required_domains) ? enterprise.sso_required_domains.map(String) : [],
    allowed_email_domains: Array.isArray(enterprise.allowed_email_domains) ? enterprise.allowed_email_domains.map(String) : [],
    jit_provisioning: enterprise.jit_provisioning !== false,
    default_tenant_role: normalizeTenantRole(enterprise.default_tenant_role, 'member'),
    default_app_role: normalizeAppRole(enterprise.default_app_role, 'innovator'),
    session_ttl_seconds: Number(enterprise.session_ttl_seconds || 0) || null,
    require_email_verified: enterprise.require_email_verified !== false,
    scim_enabled: enterprise.scim_enabled !== false,
    saml_requires_verified_proxy: enterprise.saml_requires_verified_proxy !== false,
  };
}

export async function updateTenantEnterpriseSettings(pool, tenantId, patch = {}) {
  const [rows] = await pool.execute('SELECT settings FROM saas_tenants WHERE id = :tenantId LIMIT 1', { tenantId });
  const root = safeJson(rows[0]?.settings, {});
  const current = safeJson(root.enterprise_auth, {});
  const next = {
    ...current,
    ...patch,
    default_tenant_role: patch.default_tenant_role ? normalizeTenantRole(patch.default_tenant_role, current.default_tenant_role || 'member') : current.default_tenant_role,
    default_app_role: patch.default_app_role ? normalizeAppRole(patch.default_app_role, current.default_app_role || 'innovator') : current.default_app_role,
  };
  const settings = { ...root, enterprise_auth: next };
  await pool.execute('UPDATE saas_tenants SET settings = CAST(:settings AS JSON) WHERE id = :tenantId', { tenantId, settings: JSON.stringify(settings) });
  return getTenantEnterpriseSettings(pool, tenantId);
}

export async function listIdentityProviders(pool, tenantId, includeDisabled = true) {
  const statusSql = includeDisabled ? '' : " AND status = 'active'";
  const [rows] = await pool.execute(`SELECT * FROM enterprise_identity_providers WHERE tenant_id = :tenantId${statusSql} ORDER BY created_at DESC`, { tenantId });
  return rows.map(publicIdentityProvider);
}

export async function getIdentityProvider(pool, providerId, tenantId = null) {
  const tenantSql = tenantId ? ' AND tenant_id = :tenantId' : '';
  const [rows] = await pool.execute(`SELECT * FROM enterprise_identity_providers WHERE id = :providerId${tenantSql} LIMIT 1`, { providerId, tenantId });
  const row = rows[0];
  if (!row) return null;
  return { ...row, metadata: safeJson(row.metadata, {}), attribute_map: safeJson(row.attribute_map, {}), client_secret: decryptSecret(row.client_secret_ciphertext) };
}

export async function createIdentityProvider(pool, tenantId, payload = {}, actorUserId = null) {
  const id = randomUUID();
  const provider = {
    id,
    tenant_id: tenantId,
    type: normalizeProviderType(payload.type),
    name: String(payload.name || payload.type || 'Enterprise SSO').slice(0, 160),
    status: normalizeStatus(payload.status),
    issuer: payload.issuer ? String(payload.issuer).slice(0, 500) : null,
    authorization_url: payload.authorization_url ? String(payload.authorization_url).slice(0, 1000) : null,
    token_url: payload.token_url ? String(payload.token_url).slice(0, 1000) : null,
    userinfo_url: payload.userinfo_url ? String(payload.userinfo_url).slice(0, 1000) : null,
    jwks_url: payload.jwks_url ? String(payload.jwks_url).slice(0, 1000) : null,
    client_id: payload.client_id ? String(payload.client_id).slice(0, 500) : null,
    client_secret_ciphertext: payload.client_secret ? encryptSecret(payload.client_secret) : null,
    scopes: String(payload.scopes || (payload.type === 'oauth2' ? 'openid email profile' : 'openid email profile')).slice(0, 500),
    metadata: JSON.stringify(payload.metadata || {}),
    attribute_map: JSON.stringify(payload.attribute_map || {}),
    created_by: actorUserId,
  };
  await pool.execute(
    `INSERT INTO enterprise_identity_providers (id, tenant_id, type, name, status, issuer, authorization_url, token_url, userinfo_url, jwks_url, client_id, client_secret_ciphertext, scopes, metadata, attribute_map, created_by)
     VALUES (:id, :tenant_id, :type, :name, :status, :issuer, :authorization_url, :token_url, :userinfo_url, :jwks_url, :client_id, :client_secret_ciphertext, :scopes, CAST(:metadata AS JSON), CAST(:attribute_map AS JSON), :created_by)`,
    provider
  );
  return publicIdentityProvider({ ...provider, metadata: payload.metadata || {}, attribute_map: payload.attribute_map || {} });
}

export async function updateIdentityProvider(pool, tenantId, providerId, payload = {}) {
  const current = await getIdentityProvider(pool, providerId, tenantId);
  if (!current) return null;
  const next = {
    id: providerId,
    tenant_id: tenantId,
    type: payload.type ? normalizeProviderType(payload.type) : current.type,
    name: payload.name !== undefined ? String(payload.name || current.name).slice(0, 160) : current.name,
    status: payload.status ? normalizeStatus(payload.status) : current.status,
    issuer: payload.issuer !== undefined ? String(payload.issuer || '').slice(0, 500) || null : current.issuer,
    authorization_url: payload.authorization_url !== undefined ? String(payload.authorization_url || '').slice(0, 1000) || null : current.authorization_url,
    token_url: payload.token_url !== undefined ? String(payload.token_url || '').slice(0, 1000) || null : current.token_url,
    userinfo_url: payload.userinfo_url !== undefined ? String(payload.userinfo_url || '').slice(0, 1000) || null : current.userinfo_url,
    jwks_url: payload.jwks_url !== undefined ? String(payload.jwks_url || '').slice(0, 1000) || null : current.jwks_url,
    client_id: payload.client_id !== undefined ? String(payload.client_id || '').slice(0, 500) || null : current.client_id,
    client_secret_ciphertext: payload.client_secret !== undefined ? (payload.client_secret ? encryptSecret(payload.client_secret) : null) : current.client_secret_ciphertext,
    scopes: payload.scopes !== undefined ? String(payload.scopes || '').slice(0, 500) : current.scopes,
    metadata: JSON.stringify(payload.metadata !== undefined ? payload.metadata : current.metadata || {}),
    attribute_map: JSON.stringify(payload.attribute_map !== undefined ? payload.attribute_map : current.attribute_map || {}),
  };
  await pool.execute(
    `UPDATE enterprise_identity_providers SET type = :type, name = :name, status = :status, issuer = :issuer, authorization_url = :authorization_url, token_url = :token_url, userinfo_url = :userinfo_url, jwks_url = :jwks_url, client_id = :client_id, client_secret_ciphertext = :client_secret_ciphertext, scopes = :scopes, metadata = CAST(:metadata AS JSON), attribute_map = CAST(:attribute_map AS JSON) WHERE id = :id AND tenant_id = :tenant_id`,
    next
  );
  return publicIdentityProvider({ ...next, metadata: JSON.parse(next.metadata), attribute_map: JSON.parse(next.attribute_map) });
}

export async function deleteIdentityProvider(pool, tenantId, providerId) {
  await pool.execute("UPDATE enterprise_identity_providers SET status = 'disabled' WHERE id = :providerId AND tenant_id = :tenantId", { providerId, tenantId });
}

export async function listPublicSsoProviders(pool, filters = {}) {
  const params = {};
  let sql = `SELECT p.* FROM enterprise_identity_providers p JOIN saas_tenants t ON t.id = p.tenant_id WHERE p.status = 'active' AND t.status IN ('active','trialing')`;
  if (filters.tenant_id) {
    sql += ' AND p.tenant_id = :tenant_id';
    params.tenant_id = filters.tenant_id;
  }
  if (filters.tenant_slug) {
    sql += ' AND t.slug = :tenant_slug';
    params.tenant_slug = String(filters.tenant_slug).toLowerCase();
  }
  if (filters.email && !filters.tenant_id && !filters.tenant_slug) {
    const domain = String(filters.email).split('@').pop()?.toLowerCase() || '';
    sql += ` AND (JSON_CONTAINS(JSON_EXTRACT(t.settings, '$.enterprise_auth.allowed_email_domains'), JSON_QUOTE(:domain)) OR JSON_CONTAINS(JSON_EXTRACT(p.metadata, '$.domains'), JSON_QUOTE(:domain)))`;
    params.domain = domain;
  }
  sql += ' ORDER BY p.created_at DESC LIMIT 20';
  const [rows] = await pool.execute(sql, params);
  return rows.map(publicIdentityProvider).map((provider) => ({ id: provider.id, tenant_id: provider.tenant_id, type: provider.type, name: provider.name, issuer: provider.issuer }));
}

function isAllowedRedirect(redirectTo) {
  const value = String(redirectTo || '/').trim() || '/';
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  const origins = String(process.env.APP_ORIGIN || '').split(',').map((origin) => origin.trim().replace(/\/$/, '')).filter(Boolean);
  return origins.some((origin) => value.startsWith(`${origin}/`) || value === origin);
}

export function normalizeRedirect(redirectTo) {
  const value = String(redirectTo || '/').trim() || '/';
  return isAllowedRedirect(value) ? value : '/';
}

export function apiOriginFromRequest(req) {
  const configured = process.env.API_PUBLIC_URL || process.env.VITE_API_BASE_URL;
  if (configured && /^https?:\/\//i.test(configured)) return configured.replace(/\/$/, '');
  const protocol = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0];
  return `${protocol}://${req.get('host')}`.replace(/\/$/, '');
}

export async function createSsoStart(pool, provider, req, redirectTo = '/') {
  const state = randomBytes(32).toString('base64url');
  const nonce = randomBytes(24).toString('base64url');
  const codeVerifier = randomBytes(48).toString('base64url');
  const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
  await pool.execute(
    `INSERT INTO enterprise_sso_states (state_hash, tenant_id, provider_id, redirect_to, code_verifier, nonce, expires_at)
     VALUES (:state_hash, :tenant_id, :provider_id, :redirect_to, :code_verifier, :nonce, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 10 MINUTE))`,
    { state_hash: hashSecret(state), tenant_id: provider.tenant_id, provider_id: provider.id, redirect_to: normalizeRedirect(redirectTo), code_verifier: codeVerifier, nonce }
  );

  if (provider.type === 'saml') {
    const acsUrl = `${apiOriginFromRequest(req)}/auth/sso/saml/acs?provider_id=${encodeURIComponent(provider.id)}`;
    const entityId = String(provider.metadata?.sp_entity_id || `${apiOriginFromRequest(req)}/saml/${provider.id}`);
    const issueInstant = new Date().toISOString();
    const id = `_${randomUUID()}`;
    const requestXml = `<samlp:AuthnRequest xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" ID="${id}" Version="2.0" IssueInstant="${issueInstant}" ProtocolBinding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" AssertionConsumerServiceURL="${acsUrl}"><saml:Issuer xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion">${entityId}</saml:Issuer><samlp:NameIDPolicy Format="urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress" AllowCreate="true"/></samlp:AuthnRequest>`;
    const samlRequest = deflateRawSync(Buffer.from(requestXml, 'utf8')).toString('base64');
    const url = new URL(provider.metadata?.sso_url || provider.authorization_url || '');
    url.searchParams.set('SAMLRequest', samlRequest);
    url.searchParams.set('RelayState', state);
    return { redirect_url: url.toString(), state };
  }

  const authorizationUrl = provider.authorization_url || `${String(provider.issuer || '').replace(/\/$/, '')}/authorize`;
  const url = new URL(authorizationUrl);
  const redirectUri = `${apiOriginFromRequest(req)}/auth/sso/callback`;
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', provider.client_id || '');
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('scope', provider.scopes || 'openid email profile');
  url.searchParams.set('state', state);
  url.searchParams.set('nonce', nonce);
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set('code_challenge', codeChallenge);
  return { redirect_url: url.toString(), state, redirect_uri: redirectUri };
}

export async function consumeSsoState(pool, state) {
  const stateHash = hashSecret(state);
  const [rows] = await pool.execute(
    `SELECT * FROM enterprise_sso_states WHERE state_hash = :stateHash AND consumed_at IS NULL AND expires_at > CURRENT_TIMESTAMP LIMIT 1`,
    { stateHash }
  );
  const row = rows[0];
  if (!row) return null;
  await pool.execute('UPDATE enterprise_sso_states SET consumed_at = CURRENT_TIMESTAMP WHERE state_hash = :stateHash', { stateHash });
  return row;
}

const JWT_VERIFY_ALGORITHMS = {
  RS256: 'RSA-SHA256',
  RS384: 'RSA-SHA384',
  RS512: 'RSA-SHA512',
};

function decodeJwtPart(jwtValue, index, fallback = {}) {
  const parts = String(jwtValue || '').split('.');
  if (parts.length < 2) return fallback;
  return parseBase64UrlJson(parts[index], fallback) || fallback;
}

async function decodeAndVerifyIdToken(provider, idToken) {
  if (!idToken) return {};
  const parts = String(idToken).split('.');
  if (parts.length !== 3) throw Object.assign(new Error('Malformed OIDC id_token'), { status: 401 });
  const header = decodeJwtPart(idToken, 0, {});
  const payload = decodeJwtPart(idToken, 1, {});
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (payload.exp && Number(payload.exp) < nowSeconds - 60) throw Object.assign(new Error('Expired OIDC id_token'), { status: 401 });
  if (payload.nbf && Number(payload.nbf) > nowSeconds + 60) throw Object.assign(new Error('OIDC id_token is not yet valid'), { status: 401 });

  const issuer = String(provider.issuer || '').replace(/\/$/, '');
  if (issuer && payload.iss && String(payload.iss).replace(/\/$/, '') !== issuer) throw Object.assign(new Error('Invalid OIDC issuer'), { status: 401 });
  const audience = Array.isArray(payload.aud) ? payload.aud.map(String) : (payload.aud ? [String(payload.aud)] : []);
  if (provider.client_id && audience.length && !audience.includes(String(provider.client_id))) throw Object.assign(new Error('Invalid OIDC audience'), { status: 401 });

  const jwksUrl = provider.jwks_url || provider.metadata?.jwks_url || '';
  if (!jwksUrl) {
    if (provider.metadata?.require_id_token_signature === true) throw Object.assign(new Error('OIDC JWKS URL is required to verify id_token signatures'), { status: 401 });
    return payload;
  }

  const cryptoAlgorithm = JWT_VERIFY_ALGORITHMS[header.alg];
  if (!cryptoAlgorithm || !header.kid) throw Object.assign(new Error('Unsupported or missing OIDC id_token signature metadata'), { status: 401 });
  const jwksResponse = await fetch(jwksUrl, { headers: { Accept: 'application/json' } });
  const jwks = await jwksResponse.json().catch(() => ({}));
  if (!jwksResponse.ok || !Array.isArray(jwks.keys)) throw Object.assign(new Error('Unable to load OIDC JWKS'), { status: 401 });
  const jwk = jwks.keys.find((key) => String(key.kid || '') === String(header.kid));
  if (!jwk) throw Object.assign(new Error('OIDC signing key not found'), { status: 401 });
  const verifier = createVerify(cryptoAlgorithm);
  verifier.update(`${parts[0]}.${parts[1]}`);
  verifier.end();
  const publicKey = createPublicKey({ key: jwk, format: 'jwk' });
  const valid = verifier.verify(publicKey, Buffer.from(parts[2], 'base64url'));
  if (!valid) throw Object.assign(new Error('Invalid OIDC id_token signature'), { status: 401 });
  return payload;
}

export async function exchangeOAuthCode(provider, stateRow, code, req) {
  const tokenUrl = provider.token_url || `${String(provider.issuer || '').replace(/\/$/, '')}/token`;
  const redirectUri = `${apiOriginFromRequest(req)}/auth/sso/callback`;
  const body = new URLSearchParams();
  body.set('grant_type', 'authorization_code');
  body.set('code', String(code || ''));
  body.set('client_id', provider.client_id || '');
  body.set('redirect_uri', redirectUri);
  if (stateRow.code_verifier) body.set('code_verifier', stateRow.code_verifier);
  if (provider.client_secret) body.set('client_secret', provider.client_secret);
  const tokenResponse = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body,
  });
  const tokenPayload = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok) throw Object.assign(new Error(tokenPayload.error_description || tokenPayload.error || 'SSO token exchange failed'), { status: 401 });
  const idTokenProfile = await decodeAndVerifyIdToken(provider, tokenPayload.id_token);
  if (idTokenProfile.nonce && stateRow.nonce && idTokenProfile.nonce !== stateRow.nonce) throw Object.assign(new Error('Invalid SSO nonce'), { status: 401 });

  let userInfo = {};
  const userinfoUrl = provider.userinfo_url || (provider.type === 'oidc' ? `${String(provider.issuer || '').replace(/\/$/, '')}/userinfo` : '');
  if (userinfoUrl && tokenPayload.access_token) {
    const infoResponse = await fetch(userinfoUrl, { headers: { Authorization: `Bearer ${tokenPayload.access_token}`, Accept: 'application/json' } });
    if (infoResponse.ok) userInfo = await infoResponse.json().catch(() => ({}));
  }
  return { ...idTokenProfile, ...userInfo, raw_token_claims: idTokenProfile };
}

function arrayFromClaim(value) {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (!value) return [];
  if (typeof value === 'string') return value.split(/[;,]/).map((item) => item.trim()).filter(Boolean);
  return [];
}

export function normalizeSsoProfile(provider, profile = {}) {
  const map = provider.attribute_map || {};
  const email = String(profile[map.email || 'email'] || profile.email || profile.upn || profile.preferred_username || '').trim().toLowerCase();
  const subject = String(profile[map.subject || 'sub'] || profile.sub || profile.id || profile.oid || email || '').trim();
  const name = String(profile[map.name || 'name'] || profile.name || profile.displayName || email.split('@')[0] || '').slice(0, 160);
  const groups = arrayFromClaim(profile[map.groups || 'groups'] || profile.groups || profile.roles || profile.memberOf);
  return { email, subject, name, groups, email_verified: profile.email_verified !== false, raw: profile };
}

export async function mapExternalRoles(pool, tenantId, groups = []) {
  const settings = await getTenantEnterpriseSettings(pool, tenantId);
  let mapped = {
    tenant_role: settings.default_tenant_role,
    app_role: settings.default_app_role,
    permissions: [],
    matched_groups: [],
  };
  if (groups.length) {
    const normalizedGroups = new Set(groups.map((group) => String(group).toLowerCase()));
    const [bindingRows] = await pool.execute(
      `SELECT * FROM enterprise_role_bindings WHERE tenant_id = :tenantId ORDER BY priority ASC, created_at ASC`,
      { tenantId }
    );
    const rows = bindingRows.filter((row) => normalizedGroups.has(String(row.external_group || '').toLowerCase()));
    for (const row of rows) {
      if (row.tenant_role) mapped.tenant_role = normalizeTenantRole(row.tenant_role, mapped.tenant_role);
      if (row.app_role) mapped.app_role = normalizeAppRole(row.app_role, mapped.app_role);
      mapped.permissions.push(...safeJson(row.permissions, []));
      mapped.matched_groups.push(row.external_group);
    }
  }
  mapped.permissions = Array.from(new Set(mapped.permissions.map(String).filter(Boolean)));
  return mapped;
}

async function ensureAppProfile(pool, tenantId, userId, displayName) {
  const [existing] = await pool.execute(
    "SELECT id FROM app_records WHERE table_name = 'profiles' AND tenant_id = :tenantId AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.user_id')) = :userId LIMIT 1",
    { tenantId, userId }
  );
  if (existing[0]) return;
  const row = { id: randomUUID(), tenant_id: tenantId, user_id: userId, display_name: displayName || 'Enterprise User', avatar_url: null, specialty: null, bio: null, points: 0, created_at: new Date().toISOString() };
  await pool.execute(
    'INSERT INTO app_records (id, table_name, tenant_id, user_id, data) VALUES (:id, \'profiles\', :tenantId, :userId, CAST(:data AS JSON))',
    { id: row.id, tenantId, userId, data: JSON.stringify(row) }
  );
}

async function ensureAppRole(pool, tenantId, userId, appRole) {
  const role = normalizeAppRole(appRole);
  const [existing] = await pool.execute(
    "SELECT id FROM app_records WHERE table_name = 'user_roles' AND tenant_id = :tenantId AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.user_id')) = :userId AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.role')) = :role LIMIT 1",
    { tenantId, userId, role }
  );
  if (existing[0]) return;
  const row = { id: randomUUID(), tenant_id: tenantId, user_id: userId, role, created_at: new Date().toISOString() };
  await pool.execute(
    'INSERT INTO app_records (id, table_name, tenant_id, user_id, data) VALUES (:id, \'user_roles\', :tenantId, :userId, CAST(:data AS JSON))',
    { id: row.id, tenantId, userId, data: JSON.stringify(row) }
  );
}

export async function applyEnterpriseRole(pool, { tenantId, userId, tenantRole = 'member', appRole = 'innovator', permissions = [], source = 'manual' }) {
  const normalizedTenantRole = normalizeTenantRole(tenantRole);
  const normalizedAppRole = normalizeAppRole(appRole);
  await pool.execute(
    `INSERT INTO saas_tenant_memberships (id, tenant_id, user_id, role, status)
     VALUES (:id, :tenantId, :userId, :role, 'active')
     ON DUPLICATE KEY UPDATE role = VALUES(role), status = 'active'`,
    { id: randomUUID(), tenantId, userId, role: normalizedTenantRole }
  );
  await ensureAppRole(pool, tenantId, userId, normalizedAppRole);
  await pool.execute(
    `INSERT INTO enterprise_role_assignments (id, tenant_id, user_id, source, tenant_role, app_role, permissions)
     VALUES (:id, :tenantId, :userId, :source, :tenantRole, :appRole, CAST(:permissions AS JSON))
     ON DUPLICATE KEY UPDATE tenant_role = VALUES(tenant_role), app_role = VALUES(app_role), permissions = VALUES(permissions), updated_at = CURRENT_TIMESTAMP`,
    { id: randomUUID(), tenantId, userId, source, tenantRole: normalizedTenantRole, appRole: normalizedAppRole, permissions: JSON.stringify(permissions || []) }
  );
  return { tenant_role: normalizedTenantRole, app_role: normalizedAppRole, permissions };
}

export async function upsertEnterpriseUser(pool, { tenantId, provider, normalizedProfile, source = 'sso' }) {
  const settings = await getTenantEnterpriseSettings(pool, tenantId);
  if (!normalizedProfile.email || !normalizedProfile.subject) throw Object.assign(new Error('SSO profile must include email and subject'), { status: 400 });
  if (settings.require_email_verified && normalizedProfile.raw?.email_verified === false) throw Object.assign(new Error('SSO email is not verified'), { status: 403 });

  const [identityRows] = await pool.execute(
    'SELECT * FROM enterprise_sso_identities WHERE tenant_id = :tenantId AND provider_id = :providerId AND external_subject = :subject LIMIT 1',
    { tenantId, providerId: provider.id, subject: normalizedProfile.subject }
  );
  let userId = identityRows[0]?.user_id || null;
  if (!userId) {
    const [userRows] = await pool.execute('SELECT id FROM auth_users WHERE email = :email AND disabled_at IS NULL LIMIT 1', { email: normalizedProfile.email });
    userId = userRows[0]?.id || null;
  }
  if (!userId) {
    if (!settings.jit_provisioning) throw Object.assign(new Error('JIT provisioning is disabled for this tenant'), { status: 403 });
    userId = randomUUID();
    const passwordHash = await bcrypt.hash(randomUUID() + randomUUID(), 12);
    const metadata = { display_name: normalizedProfile.name || normalizedProfile.email, enterprise_sso: true, provider_id: provider.id };
    await pool.execute(
      `INSERT INTO auth_users (id, email, password_hash, user_metadata, external_provisioned_at)
       VALUES (:id, :email, :password_hash, CAST(:metadata AS JSON), CURRENT_TIMESTAMP)`,
      { id: userId, email: normalizedProfile.email, password_hash: passwordHash, metadata: JSON.stringify(metadata) }
    );
  }

  const mapped = await mapExternalRoles(pool, tenantId, normalizedProfile.groups);
  await applyEnterpriseRole(pool, { tenantId, userId, tenantRole: mapped.tenant_role, appRole: mapped.app_role, permissions: mapped.permissions, source });
  await ensureAppProfile(pool, tenantId, userId, normalizedProfile.name || normalizedProfile.email);
  await pool.execute(
    `INSERT INTO enterprise_sso_identities (id, tenant_id, provider_id, user_id, external_subject, email, profile, last_login_at)
     VALUES (:id, :tenantId, :providerId, :userId, :subject, :email, CAST(:profile AS JSON), CURRENT_TIMESTAMP)
     ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), email = VALUES(email), profile = VALUES(profile), last_login_at = CURRENT_TIMESTAMP`,
    { id: randomUUID(), tenantId, providerId: provider.id, userId, subject: normalizedProfile.subject, email: normalizedProfile.email, profile: JSON.stringify({ name: normalizedProfile.name, groups: normalizedProfile.groups, matched_groups: mapped.matched_groups }) }
  );
  await pool.execute('UPDATE auth_users SET last_login_at = CURRENT_TIMESTAMP WHERE id = :userId', { userId });
  return { user_id: userId, mapped_roles: mapped };
}

export async function getEffectivePermissions(pool, tenantId, userId) {
  const permissions = new Set();
  const roles = { tenant_role: null, app_roles: [] };
  const [memberships] = await pool.execute('SELECT role FROM saas_tenant_memberships WHERE tenant_id = :tenantId AND user_id = :userId AND status = \'active\' LIMIT 1', { tenantId, userId });
  const tenantRole = normalizeTenantRole(memberships[0]?.role, 'member');
  roles.tenant_role = tenantRole;
  for (const permission of tenantRolePermissions[tenantRole] || []) permissions.add(permission);

  const [appRows] = await pool.execute(
    "SELECT JSON_UNQUOTE(JSON_EXTRACT(data, '$.role')) AS role FROM app_records WHERE table_name = 'user_roles' AND tenant_id = :tenantId AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.user_id')) = :userId",
    { tenantId, userId }
  );
  for (const row of appRows) {
    const appRole = normalizeAppRole(row.role, 'innovator');
    roles.app_roles.push(appRole);
    for (const permission of appRolePermissions[appRole] || []) permissions.add(permission);
  }

  const [assignmentRows] = await pool.execute(
    `SELECT tenant_role, app_role, permissions FROM enterprise_role_assignments
     WHERE tenant_id = :tenantId AND user_id = :userId AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)`,
    { tenantId, userId }
  );
  for (const row of assignmentRows) {
    if (row.tenant_role) for (const permission of tenantRolePermissions[normalizeTenantRole(row.tenant_role)] || []) permissions.add(permission);
    if (row.app_role) {
      const appRole = normalizeAppRole(row.app_role);
      if (!roles.app_roles.includes(appRole)) roles.app_roles.push(appRole);
      for (const permission of appRolePermissions[appRole] || []) permissions.add(permission);
    }
    for (const permission of safeJson(row.permissions, [])) permissions.add(String(permission));
  }

  return { roles, permissions: Array.from(permissions).sort() };
}

export async function listMfaFactors(pool, tenantId, userId) {
  const [rows] = await pool.execute('SELECT * FROM enterprise_mfa_factors WHERE tenant_id = :tenantId AND user_id = :userId AND status <> \'disabled\' ORDER BY created_at ASC', { tenantId, userId });
  return rows.map(publicMfaFactor);
}

export async function getActiveMfaMethods(pool, tenantId, userId) {
  const [rows] = await pool.execute('SELECT factor_type FROM enterprise_mfa_factors WHERE tenant_id = :tenantId AND user_id = :userId AND status = \'active\'', { tenantId, userId });
  const methods = Array.from(new Set(rows.map((row) => row.factor_type)));
  return methods.length ? methods : [];
}

export async function shouldRequireMfa(pool, tenantId, userId) {
  const settings = await getTenantEnterpriseSettings(pool, tenantId);
  const methods = await getActiveMfaMethods(pool, tenantId, userId);
  const required = Boolean(settings.mfa_required || methods.length > 0);
  return { required, methods: methods.length ? methods : ['email_otp'], policy_required: settings.mfa_required };
}

export async function createMfaChallenge(pool, { tenantId, userId, purpose = 'login', factorType = 'totp', metadata = {} }) {
  const id = randomUUID();
  const normalizedFactorType = factorType === 'email_otp' ? 'email_otp' : 'totp';
  const otp = normalizedFactorType === 'email_otp' ? String(randomInt(100000, 1000000)) : '';
  await pool.execute(
    `INSERT INTO enterprise_mfa_challenges (id, tenant_id, user_id, purpose, factor_type, challenge_hash, expires_at, metadata)
     VALUES (:id, :tenantId, :userId, :purpose, :factorType, :challengeHash, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL :ttl MINUTE), CAST(:metadata AS JSON))`,
    { id, tenantId, userId, purpose, factorType: normalizedFactorType, challengeHash: otp ? hashSecret(otp) : hashSecret(id + randomUUID()), ttl: Number(process.env.MFA_CHALLENGE_TTL_MINUTES || 10), metadata: JSON.stringify(metadata) }
  );
  return { id, factor_type: normalizedFactorType, expires_in: Number(process.env.MFA_CHALLENGE_TTL_MINUTES || 10) * 60, otp };
}

export async function verifyMfaChallenge(pool, challengeId, code) {
  const [rows] = await pool.execute(
    `SELECT * FROM enterprise_mfa_challenges WHERE id = :challengeId AND consumed_at IS NULL AND expires_at > CURRENT_TIMESTAMP LIMIT 1`,
    { challengeId }
  );
  const challenge = rows[0];
  if (!challenge) throw Object.assign(new Error('Invalid or expired MFA challenge'), { status: 401 });
  let verified = false;
  let factorId = null;
  if (challenge.factor_type === 'email_otp') {
    verified = safeTokenEqual(String(code || '').replace(/\s+/g, ''), challenge.challenge_hash);
  } else {
    const [factors] = await pool.execute('SELECT * FROM enterprise_mfa_factors WHERE tenant_id = :tenantId AND user_id = :userId AND factor_type = \'totp\' AND status = \'active\'', { tenantId: challenge.tenant_id, userId: challenge.user_id });
    for (const factor of factors) {
      if (verifyTotp(decryptSecret(factor.secret_ciphertext), code)) {
        verified = true;
        factorId = factor.id;
        break;
      }
    }
  }
  if (!verified) throw Object.assign(new Error('Invalid MFA code'), { status: 401 });
  await pool.execute('UPDATE enterprise_mfa_challenges SET consumed_at = CURRENT_TIMESTAMP WHERE id = :challengeId', { challengeId });
  if (factorId) await pool.execute('UPDATE enterprise_mfa_factors SET last_used_at = CURRENT_TIMESTAMP WHERE id = :factorId', { factorId });
  return { tenant_id: challenge.tenant_id, user_id: challenge.user_id, purpose: challenge.purpose, factor_type: challenge.factor_type };
}

export async function createTotpSetup(pool, { tenantId, userId, label = 'Authenticator app', issuer = 'Ibtekar', accountName = '' }) {
  const secret = generateTotpSecret();
  const id = randomUUID();
  await pool.execute(
    `INSERT INTO enterprise_mfa_factors (id, tenant_id, user_id, factor_type, label, secret_ciphertext, status)
     VALUES (:id, :tenantId, :userId, 'totp', :label, :secret, 'pending')`,
    { id, tenantId, userId, label: String(label || 'Authenticator app').slice(0, 160), secret: encryptSecret(secret) }
  );
  const otpLabel = encodeURIComponent(`${issuer}:${accountName || userId}`);
  const otpauth_url = `otpauth://totp/${otpLabel}?secret=${encodeURIComponent(secret)}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
  return { id, secret, otpauth_url, factor_type: 'totp', status: 'pending' };
}

export async function confirmTotpSetup(pool, { tenantId, userId, factorId, code }) {
  const [rows] = await pool.execute('SELECT * FROM enterprise_mfa_factors WHERE id = :factorId AND tenant_id = :tenantId AND user_id = :userId AND factor_type = \'totp\' AND status IN (\'pending\',\'active\') LIMIT 1', { factorId, tenantId, userId });
  const factor = rows[0];
  if (!factor) throw Object.assign(new Error('TOTP factor not found'), { status: 404 });
  if (!verifyTotp(decryptSecret(factor.secret_ciphertext), code)) throw Object.assign(new Error('Invalid TOTP code'), { status: 401 });
  await pool.execute('UPDATE enterprise_mfa_factors SET status = \'active\', confirmed_at = COALESCE(confirmed_at, CURRENT_TIMESTAMP), last_used_at = CURRENT_TIMESTAMP WHERE id = :factorId', { factorId });
  return publicMfaFactor({ ...factor, status: 'active', confirmed_at: factor.confirmed_at || new Date().toISOString() });
}

export async function disableMfaFactor(pool, { tenantId, userId, factorId }) {
  await pool.execute('UPDATE enterprise_mfa_factors SET status = \'disabled\' WHERE id = :factorId AND tenant_id = :tenantId AND user_id = :userId', { factorId, tenantId, userId });
}

export async function createScimToken(pool, { tenantId, name = 'SCIM token', scopes = ['scim:users:read', 'scim:users:write'], expiresInDays = 365, createdBy = null }) {
  const raw = `scim_${tenantId.slice(0, 8)}_${randomBytes(32).toString('base64url')}`;
  const row = {
    id: randomUUID(),
    tenantId,
    name: String(name || 'SCIM token').slice(0, 160),
    tokenHash: hashSecret(raw),
    scopes: JSON.stringify(scopes),
    expiresAt: expiresInDays ? utcDateAfter(Number(expiresInDays) * 24 * 3600) : null,
    createdBy,
  };
  await pool.execute(
    `INSERT INTO enterprise_scim_tokens (id, tenant_id, name, token_hash, scopes, expires_at, created_by)
     VALUES (:id, :tenantId, :name, :tokenHash, CAST(:scopes AS JSON), :expiresAt, :createdBy)`,
    row
  );
  return { token: raw, data: publicScimToken({ id: row.id, tenant_id: tenantId, name: row.name, scopes, expires_at: row.expiresAt, created_by: createdBy }) };
}

export async function authenticateScimToken(pool, token) {
  const tokenHash = hashSecret(String(token || '').replace(/^Bearer\s+/i, '').trim());
  const [rows] = await pool.execute(
    `SELECT s.*, t.slug, t.name AS tenant_name, t.status AS tenant_status FROM enterprise_scim_tokens s JOIN saas_tenants t ON t.id = s.tenant_id
     WHERE s.token_hash = :tokenHash AND s.revoked_at IS NULL AND (s.expires_at IS NULL OR s.expires_at > CURRENT_TIMESTAMP) AND t.status IN ('active','trialing') LIMIT 1`,
    { tokenHash }
  );
  const row = rows[0];
  if (!row) return null;
  await pool.execute('UPDATE enterprise_scim_tokens SET last_used_at = CURRENT_TIMESTAMP WHERE id = :id', { id: row.id }).catch(() => undefined);
  return { tenant_id: row.tenant_id, token_id: row.id, scopes: safeJson(row.scopes, []), tenant: { id: row.tenant_id, slug: row.slug, name: row.tenant_name } };
}

function scimName(user, metadata = {}) {
  const display = String(metadata.display_name || metadata.name || user.email || '').trim();
  const parts = display.split(/\s+/).filter(Boolean);
  return { formatted: display, givenName: parts.slice(0, -1).join(' ') || parts[0] || '', familyName: parts.length > 1 ? parts[parts.length - 1] : '' };
}

export function scimUserResource(user, membership = {}, baseUrl = '') {
  const metadata = safeJson(user.user_metadata, {});
  return {
    schemas: ['urn:ietf:params:scim:schemas:core:2.0:User'],
    id: user.id,
    userName: user.email,
    name: scimName(user, metadata),
    displayName: metadata.display_name || metadata.name || user.email,
    active: !user.disabled_at && membership.status !== 'disabled',
    emails: [{ value: user.email, primary: true, type: 'work' }],
    roles: membership.role ? [{ value: membership.role, display: membership.role, primary: true }] : [],
    meta: { resourceType: 'User', created: user.created_at, lastModified: user.updated_at, location: baseUrl ? `${baseUrl}/scim/v2/Users/${user.id}` : undefined },
  };
}

export async function listScimUsers(pool, tenantId, { filter = '', startIndex = 1, count = 100, baseUrl = '' } = {}) {
  let sql = `SELECT u.id, u.email, u.user_metadata, u.disabled_at, u.created_at, u.updated_at, m.role, m.status
    FROM saas_tenant_memberships m JOIN auth_users u ON u.id = m.user_id
    WHERE m.tenant_id = :tenantId`;
  const params = { tenantId };
  const eqMatch = String(filter || '').match(/^userName\s+eq\s+"([^"]+)"$/i);
  if (eqMatch) {
    sql += ' AND u.email = :email';
    params.email = eqMatch[1].toLowerCase();
  }
  sql += ' ORDER BY u.email ASC';
  const [rows] = await pool.execute(sql, params);
  const resources = rows.map((row) => scimUserResource(row, { role: row.role, status: row.status }, baseUrl));
  const from = Math.max(0, Number(startIndex || 1) - 1);
  const limited = resources.slice(from, from + Math.min(Number(count || 100), 200));
  return { schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'], totalResults: resources.length, startIndex: from + 1, itemsPerPage: limited.length, Resources: limited };
}

export async function getScimUser(pool, tenantId, userId, baseUrl = '') {
  const [rows] = await pool.execute(`SELECT u.id, u.email, u.user_metadata, u.disabled_at, u.created_at, u.updated_at, m.role, m.status
    FROM saas_tenant_memberships m JOIN auth_users u ON u.id = m.user_id
    WHERE m.tenant_id = :tenantId AND u.id = :userId LIMIT 1`, { tenantId, userId });
  if (!rows[0]) return null;
  return scimUserResource(rows[0], { role: rows[0].role, status: rows[0].status }, baseUrl);
}

function emailFromScimPayload(payload = {}) {
  const emails = Array.isArray(payload.emails) ? payload.emails : [];
  return String(payload.userName || emails.find((email) => email.primary)?.value || emails[0]?.value || '').trim().toLowerCase();
}

function displayNameFromScimPayload(payload = {}) {
  return String(payload.displayName || payload.name?.formatted || [payload.name?.givenName, payload.name?.familyName].filter(Boolean).join(' ') || payload.userName || '').slice(0, 160);
}

function roleFromScimPayload(payload = {}) {
  const roleValue = Array.isArray(payload.roles) ? payload.roles[0]?.value : payload.role;
  return normalizeTenantRole(roleValue, 'member');
}

export async function upsertScimUser(pool, tenantId, payload = {}, actor = {}) {
  const email = emailFromScimPayload(payload);
  if (!email) throw Object.assign(new Error('SCIM userName or email is required'), { status: 400, scimType: 'invalidValue' });
  const displayName = displayNameFromScimPayload(payload) || email;
  let userId = payload.id || null;
  if (userId) {
    const [byId] = await pool.execute('SELECT id FROM auth_users WHERE id = :userId LIMIT 1', { userId });
    if (!byId[0]) userId = null;
  }
  if (!userId) {
    const [existing] = await pool.execute('SELECT id FROM auth_users WHERE email = :email LIMIT 1', { email });
    userId = existing[0]?.id || null;
  }
  if (!userId) {
    userId = randomUUID();
    const passwordHash = await bcrypt.hash(randomUUID() + randomUUID(), 12);
    await pool.execute(
      `INSERT INTO auth_users (id, email, password_hash, user_metadata, external_provisioned_at)
       VALUES (:id, :email, :passwordHash, CAST(:metadata AS JSON), CURRENT_TIMESTAMP)`,
      { id: userId, email, passwordHash, metadata: JSON.stringify({ display_name: displayName, scim: true }) }
    );
  } else {
    await pool.execute('UPDATE auth_users SET email = :email, user_metadata = JSON_SET(COALESCE(user_metadata, JSON_OBJECT()), \'$.display_name\', :displayName), disabled_at = :disabledAt WHERE id = :userId', {
      userId,
      email,
      displayName,
      disabledAt: payload.active === false ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null,
    });
  }
  await applyEnterpriseRole(pool, { tenantId, userId, tenantRole: roleFromScimPayload(payload), appRole: normalizeAppRole(payload.app_role || 'innovator'), source: 'scim' });
  await ensureAppProfile(pool, tenantId, userId, displayName);
  await auditEnterpriseAuth(pool, { tenant_id: tenantId, actor_user_id: actor.user_id || null, event_type: 'scim.user.upsert', target_type: 'auth_user', target_id: userId, metadata: { email } });
  return userId;
}

export async function deactivateScimUser(pool, tenantId, userId, actor = {}) {
  await pool.execute('UPDATE saas_tenant_memberships SET status = \'disabled\' WHERE tenant_id = :tenantId AND user_id = :userId', { tenantId, userId });
  await auditEnterpriseAuth(pool, { tenant_id: tenantId, actor_user_id: actor.user_id || null, event_type: 'scim.user.deactivate', target_type: 'auth_user', target_id: userId });
}

export async function listRoleBindings(pool, tenantId) {
  const [rows] = await pool.execute('SELECT * FROM enterprise_role_bindings WHERE tenant_id = :tenantId ORDER BY priority ASC, external_group ASC', { tenantId });
  return rows.map(publicRoleBinding);
}

export async function upsertRoleBinding(pool, tenantId, payload = {}) {
  const externalGroup = String(payload.external_group || payload.group || '').trim().slice(0, 255);
  if (!externalGroup) throw Object.assign(new Error('external_group is required'), { status: 400 });
  const row = {
    id: payload.id || randomUUID(),
    tenantId,
    externalGroup,
    tenantRole: payload.tenant_role ? normalizeTenantRole(payload.tenant_role) : null,
    appRole: payload.app_role ? normalizeAppRole(payload.app_role) : null,
    permissions: JSON.stringify(Array.isArray(payload.permissions) ? payload.permissions.map(String) : []),
    priority: Number(payload.priority || 100),
  };
  await pool.execute(
    `INSERT INTO enterprise_role_bindings (id, tenant_id, external_group, tenant_role, app_role, permissions, priority)
     VALUES (:id, :tenantId, :externalGroup, :tenantRole, :appRole, CAST(:permissions AS JSON), :priority)
     ON DUPLICATE KEY UPDATE tenant_role = VALUES(tenant_role), app_role = VALUES(app_role), permissions = VALUES(permissions), priority = VALUES(priority)`,
    row
  );
  return publicRoleBinding({ id: row.id, tenant_id: tenantId, external_group: externalGroup, tenant_role: row.tenantRole, app_role: row.appRole, permissions: JSON.parse(row.permissions), priority: row.priority });
}

export function parseSamlAttributes(xml) {
  const text = String(xml || '');
  const nameId = (text.match(/<[^>]*NameID[^>]*>([^<]+)<\/[^>]*NameID>/i) || [])[1] || '';
  const attributes = {};
  const attrRegex = /<[^>]*Attribute\s+[^>]*(?:Name|FriendlyName)=["']([^"']+)["'][^>]*>([\s\S]*?)<\/[^>]*Attribute>/gi;
  let match;
  while ((match = attrRegex.exec(text))) {
    const values = [];
    const valueRegex = /<[^>]*AttributeValue[^>]*>([\s\S]*?)<\/[^>]*AttributeValue>/gi;
    let valueMatch;
    while ((valueMatch = valueRegex.exec(match[2]))) values.push(valueMatch[1].replace(/<[^>]+>/g, '').trim());
    attributes[match[1]] = values.length > 1 ? values : values[0];
  }
  const email = attributes.email || attributes.mail || attributes['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'] || nameId;
  const name = attributes.name || attributes.displayName || attributes['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'] || email;
  const groups = attributes.groups || attributes.memberOf || attributes['http://schemas.xmlsoap.org/claims/Group'] || [];
  return { sub: nameId || email, email, name, groups };
}
