-- SaaS conversion: tenants, memberships, plans, subscriptions, invitations, and tenant-scoped records.

CREATE TABLE IF NOT EXISTS saas_plans (
  code VARCHAR(64) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  monthly_price_cents INT NOT NULL DEFAULT 0,
  max_members INT NOT NULL DEFAULT 5,
  max_records INT NOT NULL DEFAULT 10000,
  features JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS saas_tenants (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS saas_tenant_memberships (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  role ENUM('owner','admin','manager','member','viewer','billing') NOT NULL DEFAULT 'member',
  status ENUM('active','invited','disabled') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_saas_membership (tenant_id, user_id),
  INDEX idx_saas_members_user (user_id),
  CONSTRAINT fk_saas_members_tenant FOREIGN KEY (tenant_id) REFERENCES saas_tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_saas_members_user FOREIGN KEY (user_id) REFERENCES auth_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS saas_subscriptions (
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
  INDEX idx_saas_subscriptions_tenant (tenant_id),
  INDEX idx_saas_subscriptions_status (status),
  CONSTRAINT fk_saas_subscriptions_tenant FOREIGN KEY (tenant_id) REFERENCES saas_tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS saas_invitations (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  email VARCHAR(255) NOT NULL,
  role ENUM('admin','manager','member','viewer','billing') NOT NULL DEFAULT 'member',
  token_hash CHAR(64) NOT NULL UNIQUE,
  invited_by CHAR(36) NULL,
  accepted_by CHAR(36) NULL,
  accepted_at TIMESTAMP NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_saas_invites_tenant_email (tenant_id, email),
  CONSTRAINT fk_saas_invites_tenant FOREIGN KEY (tenant_id) REFERENCES saas_tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE app_records ADD COLUMN tenant_id CHAR(36) NULL AFTER table_name;
ALTER TABLE app_records ADD INDEX idx_app_records_tenant_table (tenant_id, table_name, created_at);
ALTER TABLE audit_log ADD COLUMN tenant_id CHAR(36) NULL AFTER id;
ALTER TABLE audit_log ADD INDEX idx_audit_tenant_created (tenant_id, created_at);

INSERT IGNORE INTO saas_plans (code, name, monthly_price_cents, max_members, max_records, features) VALUES
('free','Free',0,5,10000, CAST('{"projects":true,"community":true}' AS JSON)),
('team','Team',2900,25,100000, CAST('{"projects":true,"community":true,"reports":true}' AS JSON)),
('business','Business',9900,100,1000000, CAST('{"projects":true,"community":true,"reports":true,"api":true}' AS JSON)),
('enterprise','Enterprise',0,1000,10000000, CAST('{"projects":true,"community":true,"reports":true,"api":true,"sso":true}' AS JSON));

INSERT IGNORE INTO saas_tenants (id, slug, name, plan_code, settings) VALUES
('00000000-0000-4000-8000-000000000001', 'main', 'Ibtekar Workspace', 'free', CAST('{"system_default":true}' AS JSON));

UPDATE app_records SET tenant_id = '00000000-0000-4000-8000-000000000001' WHERE tenant_id IS NULL;
UPDATE audit_log SET tenant_id = '00000000-0000-4000-8000-000000000001' WHERE tenant_id IS NULL;

INSERT IGNORE INTO platform_policy_catalog (id, table_name, action, policy_name, rule_summary) VALUES
(UUID(), 'saas_tenants', 'select', 'Members can view tenant metadata', 'Users can see tenants where they have active membership; anonymous traffic sees the default public tenant.'),
(UUID(), 'saas_tenant_memberships', 'select', 'Tenant members are scoped to tenant', 'Active members can view members in the same tenant.'),
(UUID(), 'saas_tenant_memberships', 'write', 'Tenant owners and admins manage members', 'Tenant owner/admin/billing roles can add, disable, or change tenant members.'),
(UUID(), 'saas_subscriptions', 'select', 'Tenant billing is tenant-scoped', 'Only active members can view their tenant subscription.'),
(UUID(), 'saas_subscriptions', 'write', 'Tenant billing admins manage subscriptions', 'Tenant owner/admin/billing roles can change plan metadata.'),
(UUID(), 'app_records', 'tenant_scope', 'All platform records are tenant-scoped', 'Every data API read/write is filtered by the resolved tenant_id before per-table authorization.'),
(UUID(), 'realtime', 'tenant_scope', 'Realtime events are tenant-scoped', 'SSE events are emitted only to subscribers in the same tenant and allowed by table policy.');
