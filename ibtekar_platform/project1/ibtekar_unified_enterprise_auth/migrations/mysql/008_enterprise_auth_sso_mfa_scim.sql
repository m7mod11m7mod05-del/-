-- Enterprise authentication hardening: SSO/OIDC-OAuth2/SAML configuration, MFA, SCIM provisioning, and advanced RBAC.
-- Run after 007_public_project_growth_schema.sql.

SET @has_external_provisioned_at := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'auth_users' AND COLUMN_NAME = 'external_provisioned_at'
);
SET @sql := IF(@has_external_provisioned_at = 0,
  'ALTER TABLE auth_users ADD COLUMN external_provisioned_at TIMESTAMP NULL AFTER last_login_at',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_external_index := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'auth_users' AND INDEX_NAME = 'idx_auth_users_external'
);
SET @sql := IF(@has_external_index = 0,
  'ALTER TABLE auth_users ADD INDEX idx_auth_users_external (external_provisioned_at)',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @membership_role_type := (
  SELECT COLUMN_TYPE FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'saas_tenant_memberships' AND COLUMN_NAME = 'role' LIMIT 1
);
SET @sql := IF(@membership_role_type LIKE '%security_admin%',
  'SELECT 1',
  'ALTER TABLE saas_tenant_memberships MODIFY role ENUM(''owner'',''admin'',''security_admin'',''manager'',''member'',''viewer'',''billing'') NOT NULL DEFAULT ''member'''
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @invite_role_type := (
  SELECT COLUMN_TYPE FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'saas_invitations' AND COLUMN_NAME = 'role' LIMIT 1
);
SET @sql := IF(@invite_role_type LIKE '%security_admin%',
  'SELECT 1',
  'ALTER TABLE saas_invitations MODIFY role ENUM(''admin'',''security_admin'',''manager'',''member'',''viewer'',''billing'') NOT NULL DEFAULT ''member'''
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS enterprise_identity_providers (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enterprise_sso_states (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enterprise_sso_identities (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enterprise_mfa_factors (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enterprise_mfa_challenges (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enterprise_scim_tokens (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enterprise_role_bindings (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enterprise_role_assignments (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enterprise_auth_audit (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

UPDATE saas_tenants
SET settings = JSON_SET(
  COALESCE(settings, JSON_OBJECT()),
  '$.enterprise_auth',
  COALESCE(JSON_EXTRACT(settings, '$.enterprise_auth'), JSON_OBJECT(
    'mfa_required', false,
    'sso_required', false,
    'jit_provisioning', true,
    'default_tenant_role', 'member',
    'default_app_role', 'innovator',
    'scim_enabled', true
  ))
)
WHERE settings IS NULL OR JSON_EXTRACT(settings, '$.enterprise_auth') IS NULL;

INSERT IGNORE INTO platform_policy_catalog (id, table_name, action, policy_name, rule_summary) VALUES
(UUID(), 'enterprise_identity_providers', 'manage', 'Tenant admins manage SSO providers', 'Only tenant owners/admins can create or update OIDC/OAuth2/SAML identity provider configuration.'),
(UUID(), 'enterprise_mfa_factors', 'manage', 'Users manage their own MFA factors', 'Users can enroll or disable their own MFA factors; tenant policy can require MFA at login.'),
(UUID(), 'enterprise_scim_tokens', 'manage', 'Tenant admins manage SCIM tokens', 'SCIM bearer tokens are hashed at rest and scoped to one tenant.'),
(UUID(), 'enterprise_role_bindings', 'manage', 'Tenant admins map IdP groups to roles', 'External SSO or SCIM groups can map to tenant roles, app roles, and explicit permissions.'),
(UUID(), 'scim/v2', 'provision', 'SCIM provisioning is tenant-scoped', 'SCIM User operations require a valid tenant-scoped bearer token and can create, update, or deactivate users.');
