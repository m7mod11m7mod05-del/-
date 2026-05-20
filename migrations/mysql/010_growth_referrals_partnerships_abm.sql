-- Growth revenue layer: balanced referrals, share links with campaign attribution,
-- partner/integration pipeline, and ABM account-to-deal tracking.

CREATE TABLE IF NOT EXISTS growth_referral_reward_policies (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NULL,
  event_type VARCHAR(80) NOT NULL,
  referrer_points INT NOT NULL DEFAULT 0,
  referred_points INT NOT NULL DEFAULT 0,
  max_referrer_awards_per_day INT NOT NULL DEFAULT 20,
  max_tenant_awards_per_day INT NOT NULL DEFAULT 5000,
  cooldown_seconds INT NOT NULL DEFAULT 0,
  fraud_window_hours INT NOT NULL DEFAULT 72,
  reward_mode ENUM('points','visibility','hybrid','none') NOT NULL DEFAULT 'points',
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_growth_ref_policy (tenant_id, event_type),
  KEY idx_growth_ref_policy_event (event_type, enabled),
  KEY idx_growth_ref_policy_tenant (tenant_id, enabled)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS growth_referral_campaigns (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  name VARCHAR(180) NOT NULL,
  status ENUM('draft','active','paused','archived') NOT NULL DEFAULT 'draft',
  owner_user_id CHAR(36) NULL,
  channel VARCHAR(80) NULL,
  objective ENUM('awareness','signup','project_lead','investor_lead','partner_lead','deal') NOT NULL DEFAULT 'signup',
  utm_source VARCHAR(128) NULL,
  utm_medium VARCHAR(128) NULL,
  utm_campaign VARCHAR(160) NULL,
  utm_content VARCHAR(160) NULL,
  utm_term VARCHAR(160) NULL,
  target_path TEXT NULL,
  budget_cents INT NOT NULL DEFAULT 0,
  starts_at TIMESTAMP NULL,
  ends_at TIMESTAMP NULL,
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_growth_campaign_tenant_status (tenant_id, status, created_at),
  KEY idx_growth_campaign_objective (tenant_id, objective, status),
  KEY idx_growth_campaign_utm (tenant_id, utm_campaign)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS growth_referral_links (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  referrer_user_id CHAR(36) NOT NULL,
  campaign_id CHAR(36) NULL,
  referral_code VARCHAR(64) NOT NULL,
  short_code VARCHAR(64) NOT NULL UNIQUE,
  target_path TEXT NULL,
  channel ENUM('copy_link','whatsapp','linkedin','x','email','qr_code','partner','paid_ad','other') NOT NULL DEFAULT 'copy_link',
  title VARCHAR(180) NULL,
  share_text TEXT NULL,
  utm_source VARCHAR(128) NULL,
  utm_medium VARCHAR(128) NULL,
  utm_campaign VARCHAR(160) NULL,
  utm_content VARCHAR(160) NULL,
  utm_term VARCHAR(160) NULL,
  clicks INT NOT NULL DEFAULT 0,
  conversions INT NOT NULL DEFAULT 0,
  last_clicked_at TIMESTAMP NULL,
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_growth_ref_links_user (tenant_id, referrer_user_id, created_at),
  KEY idx_growth_ref_links_campaign (tenant_id, campaign_id, created_at),
  KEY idx_growth_ref_links_code (referral_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS growth_referral_attribution_events (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  event_type ENUM('impression','click','visit','signup','qualified_lead','project_created','investor_interest','partner_interest','deal_created','deal_won') NOT NULL,
  campaign_id CHAR(36) NULL,
  referral_link_id CHAR(36) NULL,
  referrer_user_id CHAR(36) NULL,
  referred_user_id CHAR(36) NULL,
  visitor_id VARCHAR(128) NULL,
  project_id VARCHAR(64) NULL,
  path TEXT NULL,
  source VARCHAR(128) NULL,
  medium VARCHAR(128) NULL,
  campaign VARCHAR(160) NULL,
  content VARCHAR(160) NULL,
  term VARCHAR(160) NULL,
  ip_hash CHAR(64) NULL,
  user_agent_hash CHAR(64) NULL,
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_growth_attr_tenant_time (tenant_id, created_at),
  KEY idx_growth_attr_campaign (tenant_id, campaign_id, event_type, created_at),
  KEY idx_growth_attr_referrer (tenant_id, referrer_user_id, event_type, created_at),
  KEY idx_growth_attr_link (referral_link_id, event_type, created_at),
  KEY idx_growth_attr_visitor (tenant_id, visitor_id, created_at),
  KEY idx_growth_attr_project (tenant_id, project_id, event_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS growth_partner_catalog (
  partner_key VARCHAR(96) PRIMARY KEY,
  name VARCHAR(180) NOT NULL,
  partner_type ENUM('financial_platform','data_provider','incubator','accelerator','crm','analytics','open_banking','other') NOT NULL DEFAULT 'other',
  description TEXT NULL,
  capabilities JSON NULL,
  default_scopes JSON NULL,
  status ENUM('active','preview','deprecated') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_growth_partner_catalog_type (partner_type, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS growth_partner_integrations (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  partner_key VARCHAR(96) NULL,
  partner_name VARCHAR(180) NOT NULL,
  partner_type ENUM('financial_platform','data_provider','incubator','accelerator','crm','analytics','open_banking','other') NOT NULL DEFAULT 'other',
  integration_status ENUM('planned','sandbox','active','paused','retired') NOT NULL DEFAULT 'planned',
  auth_type ENUM('none','api_key','oauth2','saml','service_account','webhook') NOT NULL DEFAULT 'none',
  api_base_url TEXT NULL,
  sync_direction ENUM('inbound','outbound','bidirectional') NOT NULL DEFAULT 'inbound',
  data_scopes JSON NULL,
  sector_focus VARCHAR(160) NULL,
  owner_user_id CHAR(36) NULL,
  last_sync_at TIMESTAMP NULL,
  sync_health ENUM('unknown','healthy','degraded','failing') NOT NULL DEFAULT 'unknown',
  notes TEXT NULL,
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_growth_integrations_tenant_status (tenant_id, integration_status, partner_type),
  KEY idx_growth_integrations_partner_key (partner_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS growth_partner_sync_runs (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  integration_id CHAR(36) NOT NULL,
  status ENUM('queued','running','success','partial','failed') NOT NULL DEFAULT 'queued',
  started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at TIMESTAMP NULL,
  records_in INT NOT NULL DEFAULT 0,
  records_out INT NOT NULL DEFAULT 0,
  error_message TEXT NULL,
  metadata JSON NULL,
  KEY idx_growth_sync_integration (tenant_id, integration_id, started_at),
  KEY idx_growth_sync_status (tenant_id, status, started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS growth_abm_accounts (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  account_name VARCHAR(180) NOT NULL,
  account_type ENUM('investor','corporate','government','incubator','financial_partner','strategic_partner') NOT NULL DEFAULT 'investor',
  domain VARCHAR(180) NULL,
  sector VARCHAR(120) NULL,
  geography VARCHAR(120) NULL,
  stage ENUM('identified','targeted','engaged','qualified','proposal','negotiation','won','lost') NOT NULL DEFAULT 'identified',
  priority ENUM('low','medium','high','strategic') NOT NULL DEFAULT 'medium',
  owner_user_id CHAR(36) NULL,
  fit_score INT NOT NULL DEFAULT 0,
  intent_score INT NOT NULL DEFAULT 0,
  engagement_score INT NOT NULL DEFAULT 0,
  estimated_value_cents INT NOT NULL DEFAULT 0,
  next_action VARCHAR(255) NULL,
  next_action_at TIMESTAMP NULL,
  source VARCHAR(120) NULL,
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_growth_abm_tenant_stage (tenant_id, stage, priority),
  KEY idx_growth_abm_owner (tenant_id, owner_user_id, stage),
  KEY idx_growth_abm_type (tenant_id, account_type, stage),
  KEY idx_growth_abm_scores (tenant_id, fit_score, intent_score, engagement_score)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS growth_abm_contacts (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  account_id CHAR(36) NOT NULL,
  name VARCHAR(180) NOT NULL,
  title VARCHAR(180) NULL,
  email VARCHAR(255) NULL,
  phone VARCHAR(80) NULL,
  linkedin_url TEXT NULL,
  role_in_buying_committee ENUM('champion','decision_maker','influencer','technical','finance','legal','other') NOT NULL DEFAULT 'other',
  consent_status ENUM('unknown','opted_in','legitimate_interest','opted_out') NOT NULL DEFAULT 'unknown',
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_growth_contacts_account (tenant_id, account_id),
  KEY idx_growth_contacts_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS growth_abm_plays (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  name VARCHAR(180) NOT NULL,
  target_account_type ENUM('investor','corporate','government','incubator','financial_partner','strategic_partner') NOT NULL DEFAULT 'investor',
  objective VARCHAR(180) NOT NULL DEFAULT 'book_meeting',
  channel_mix JSON NULL,
  steps JSON NULL,
  status ENUM('draft','active','paused','archived') NOT NULL DEFAULT 'draft',
  owner_user_id CHAR(36) NULL,
  metrics JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_growth_abm_plays_tenant (tenant_id, status, target_account_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS growth_abm_touchpoints (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  account_id CHAR(36) NOT NULL,
  contact_id CHAR(36) NULL,
  play_id CHAR(36) NULL,
  channel ENUM('email','linkedin','event','call','meeting','webinar','referral','partner_intro','ad','other') NOT NULL DEFAULT 'email',
  direction ENUM('outbound','inbound') NOT NULL DEFAULT 'outbound',
  subject VARCHAR(255) NULL,
  outcome ENUM('sent','opened','clicked','replied','meeting_booked','qualified','no_response','negative','converted') NOT NULL DEFAULT 'sent',
  occurred_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  metadata JSON NULL,
  KEY idx_growth_touch_account (tenant_id, account_id, occurred_at),
  KEY idx_growth_touch_outcome (tenant_id, outcome, occurred_at),
  KEY idx_growth_touch_play (tenant_id, play_id, occurred_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS growth_abm_deals (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  account_id CHAR(36) NOT NULL,
  contact_id CHAR(36) NULL,
  deal_name VARCHAR(180) NOT NULL,
  deal_type ENUM('investment','partnership','pilot','subscription','data_integration','incubator_program','other') NOT NULL DEFAULT 'partnership',
  stage ENUM('discovery','qualified','proposal','negotiation','won','lost') NOT NULL DEFAULT 'discovery',
  amount_cents INT NOT NULL DEFAULT 0,
  currency CHAR(3) NOT NULL DEFAULT 'USD',
  probability INT NOT NULL DEFAULT 10,
  expected_close_date DATE NULL,
  won_at TIMESTAMP NULL,
  lost_reason VARCHAR(255) NULL,
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_growth_deals_account (tenant_id, account_id, stage),
  KEY idx_growth_deals_stage (tenant_id, stage, expected_close_date),
  KEY idx_growth_deals_value (tenant_id, amount_cents, probability)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO growth_referral_reward_policies (id, tenant_id, event_type, referrer_points, referred_points, max_referrer_awards_per_day, max_tenant_awards_per_day, cooldown_seconds, fraud_window_hours, reward_mode, enabled, metadata) VALUES
('00000000-0000-4010-8000-000000000001', NULL, 'visit', 0, 0, 200, 20000, 30, 24, 'visibility', 1, JSON_OBJECT('label_ar','زيارة موثقة','visibility_boost',1,'balance_note','زيارات بلا نقاط مالية لتقليل التضخم.')),
('00000000-0000-4010-8000-000000000002', NULL, 'signup', 10, 5, 25, 5000, 0, 72, 'hybrid', 1, JSON_OBJECT('label_ar','تسجيل مستخدم مدعو','activation_required',true,'balance_note','مكافأة ثنائية معتدلة لتشجيع الجودة لا الحجم فقط.')),
('00000000-0000-4010-8000-000000000003', NULL, 'qualified_lead', 15, 0, 15, 2500, 300, 168, 'points', 1, JSON_OBJECT('label_ar','عميل محتمل مؤهل','qualification',JSON_ARRAY('business_email','project_match','human_review'))),
('00000000-0000-4010-8000-000000000004', NULL, 'project_created', 25, 10, 10, 1200, 0, 168, 'hybrid', 1, JSON_OBJECT('label_ar','مشروع منشأ عبر إحالة','activation_required',true,'visibility_boost',20)),
('00000000-0000-4010-8000-000000000005', NULL, 'deal_won', 75, 0, 5, 300, 0, 720, 'points', 1, JSON_OBJECT('label_ar','صفقة مغلقة عبر إحالة','requires_deal_id',true,'manual_review',true))
ON DUPLICATE KEY UPDATE
  referrer_points = VALUES(referrer_points),
  referred_points = VALUES(referred_points),
  max_referrer_awards_per_day = VALUES(max_referrer_awards_per_day),
  max_tenant_awards_per_day = VALUES(max_tenant_awards_per_day),
  cooldown_seconds = VALUES(cooldown_seconds),
  fraud_window_hours = VALUES(fraud_window_hours),
  reward_mode = VALUES(reward_mode),
  enabled = VALUES(enabled),
  metadata = VALUES(metadata);

INSERT INTO growth_partner_catalog (partner_key, name, partner_type, description, capabilities, default_scopes, status) VALUES
('open_banking_sandbox', 'Open Banking / Financial API Sandbox', 'financial_platform', 'قالب تكامل مع واجهات مالية أو مصرفية لجلب مؤشرات التمويل والتحقق من جاهزية الاستثمار.', JSON_OBJECT('signals',JSON_ARRAY('funding_readiness','transaction_health','credit_context'),'sync',JSON_ARRAY('inbound')), JSON_ARRAY('accounts.read','transactions.summary','funding.signals'), 'active'),
('market_data_provider', 'Market & Sector Data Provider', 'data_provider', 'قالب تكامل مع مزودي بيانات السوق والقطاعات لإغناء تقييم الفرص وملاءمة المستثمرين.', JSON_OBJECT('signals',JSON_ARRAY('sector_growth','company_enrichment','intent_data'),'sync',JSON_ARRAY('inbound','bidirectional')), JSON_ARRAY('companies.enrich','sectors.read','intent.read'), 'active'),
('incubator_crm', 'Incubator / Accelerator CRM', 'incubator', 'قالب ربط مع حاضنات ومسرعات أعمال لمزامنة الطلبات، الفرق، وبرامج الاحتضان.', JSON_OBJECT('signals',JSON_ARRAY('cohort_membership','mentor_match','program_status'),'sync',JSON_ARRAY('inbound','outbound')), JSON_ARRAY('startups.read','cohorts.read','applications.write'), 'active'),
('investor_relations_crm', 'Investor Relations CRM', 'crm', 'قالب تكامل CRM لمتابعة حسابات المستثمرين، جهات الاتصال، نقاط اللمس والصفقات.', JSON_OBJECT('signals',JSON_ARRAY('engagement','deal_stage','pipeline_velocity'),'sync',JSON_ARRAY('bidirectional')), JSON_ARRAY('accounts.read','contacts.read','deals.write','activities.write'), 'active')
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  partner_type = VALUES(partner_type),
  description = VALUES(description),
  capabilities = VALUES(capabilities),
  default_scopes = VALUES(default_scopes),
  status = VALUES(status);

INSERT INTO feature_catalog (feature_key, name, description, category, value_type, default_enabled, default_config, status) VALUES
('growth_crm', 'Growth CRM', 'Referral campaigns, campaign attribution, partner pipeline, and ABM operating dashboards.', 'growth', 'boolean', 0, CAST('{}' AS JSON), 'active'),
('partner_integrations', 'Partner integrations', 'Financial/data provider, incubator, accelerator, and CRM integration management.', 'integration', 'boolean', 0, CAST('{}' AS JSON), 'active'),
('abm_pipeline', 'ABM pipeline', 'Target account selection, investor/corporate touchpoints, and deal pipeline tracking.', 'sales', 'boolean', 0, CAST('{}' AS JSON), 'active')
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  description = VALUES(description),
  category = VALUES(category),
  value_type = VALUES(value_type),
  default_enabled = VALUES(default_enabled),
  default_config = VALUES(default_config),
  status = VALUES(status);

INSERT INTO saas_plan_feature_entitlements (id, plan_code, feature_key, enabled, config, limits, source) VALUES
(UUID(), 'free', 'growth_crm', 0, CAST('{}' AS JSON), CAST('{}' AS JSON), 'seed'),
(UUID(), 'free', 'partner_integrations', 0, CAST('{}' AS JSON), CAST('{}' AS JSON), 'seed'),
(UUID(), 'free', 'abm_pipeline', 0, CAST('{}' AS JSON), CAST('{}' AS JSON), 'seed'),
(UUID(), 'team', 'growth_crm', 0, CAST('{}' AS JSON), CAST('{}' AS JSON), 'seed'),
(UUID(), 'team', 'partner_integrations', 0, CAST('{}' AS JSON), CAST('{}' AS JSON), 'seed'),
(UUID(), 'team', 'abm_pipeline', 0, CAST('{}' AS JSON), CAST('{}' AS JSON), 'seed'),
(UUID(), 'business', 'growth_crm', 1, CAST('{}' AS JSON), CAST('{}' AS JSON), 'seed'),
(UUID(), 'business', 'partner_integrations', 1, CAST('{}' AS JSON), CAST('{}' AS JSON), 'seed'),
(UUID(), 'business', 'abm_pipeline', 1, CAST('{}' AS JSON), CAST('{}' AS JSON), 'seed'),
(UUID(), 'enterprise', 'growth_crm', 1, CAST('{}' AS JSON), CAST('{}' AS JSON), 'seed'),
(UUID(), 'enterprise', 'partner_integrations', 1, CAST('{}' AS JSON), CAST('{}' AS JSON), 'seed'),
(UUID(), 'enterprise', 'abm_pipeline', 1, CAST('{}' AS JSON), CAST('{}' AS JSON), 'seed')
ON DUPLICATE KEY UPDATE
  enabled = VALUES(enabled),
  config = VALUES(config),
  limits = VALUES(limits),
  source = VALUES(source);

INSERT INTO reward_rules (id, event_type, points, daily_user_limit, daily_tenant_limit, cooldown_seconds, metadata) VALUES
('rule_referral_accepted', 'referral.accepted', 10, 25, 5000, 0, JSON_OBJECT('label_ar','قبول دعوة','growth_loop','viral','target','referred_user','reward_balance','low_friction')),
('rule_referred_user_activated', 'referred_user.activated', 35, 25, 5000, 0, JSON_OBJECT('label_ar','تفعيل مستخدم مدعو','growth_loop','viral','target','referrer','reward_balance','activation_weighted')),
('rule_referral_self_activation', 'referral.activated_self_bonus', 5, 10, 5000, 0, JSON_OBJECT('label_ar','إكمال التفعيل عبر دعوة','growth_loop','viral','target','referred_user','reward_balance','welcome_bonus')),
('rule_referral_qualified_lead', 'referral.qualified_lead', 15, 15, 2500, 300, JSON_OBJECT('label_ar','إحالة lead مؤهل','growth_loop','abm','target','referrer','reward_balance','quality_weighted')),
('rule_referral_partner_lead', 'referral.partner_lead', 20, 10, 2000, 300, JSON_OBJECT('label_ar','إحالة شريك محتمل','growth_loop','partnerships','target','referrer','reward_balance','quality_weighted')),
('rule_referral_deal_won', 'referral.deal_won', 75, 5, 300, 0, JSON_OBJECT('label_ar','صفقة مكتملة من إحالة','growth_loop','revenue','target','referrer','reward_balance','revenue_weighted')),
('rule_share_card_converted', 'share_card.converted', 25, 20, 5000, 0, JSON_OBJECT('label_ar','تحويل من بطاقة مشاركة','growth_loop','viral','reward_balance','conversion_weighted'))
ON DUPLICATE KEY UPDATE
  points = VALUES(points),
  daily_user_limit = VALUES(daily_user_limit),
  daily_tenant_limit = VALUES(daily_tenant_limit),
  cooldown_seconds = VALUES(cooldown_seconds),
  metadata = VALUES(metadata),
  enabled = TRUE;

INSERT IGNORE INTO platform_policy_catalog (id, table_name, action, policy_name, rule_summary) VALUES
(UUID(), 'growth_referral_reward_policies', 'write', 'Growth managers tune balanced referral rewards', 'Tenant owners/admins can adjust referrer/referred rewards, caps, cooldowns, and anti-abuse windows.'),
(UUID(), 'growth_referral_campaigns', 'write', 'Growth managers run attributable campaigns', 'Campaigns hold UTM defaults and objectives for referral links and paid/partner acquisition.'),
(UUID(), 'growth_partner_integrations', 'write', 'Growth managers manage strategic integrations', 'Partner integrations are tenant scoped and track partner type, scopes, sync direction, and sync health.'),
(UUID(), 'growth_abm_accounts', 'write', 'Growth managers manage ABM target accounts', 'ABM records track investor/corporate fit, intent, engagement, touchpoints, and deal outcomes.');
