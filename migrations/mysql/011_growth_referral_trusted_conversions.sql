-- Harden referral tracking so public telemetry cannot grant high-value rewards.
-- Trusted referral conversions are queued for approval with tenant-scoped idempotency.

CREATE TABLE IF NOT EXISTS growth_referral_conversion_reviews (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  idempotency_key VARCHAR(220) NOT NULL,
  event_type ENUM('signup','qualified_lead','project_created','investor_interest','partner_interest','deal_created','deal_won') NOT NULL,
  status ENUM('pending_review','approved','rejected','rewarded','reward_failed') NOT NULL DEFAULT 'pending_review',
  attribution_event_id CHAR(36) NULL,
  campaign_id CHAR(36) NULL,
  referral_link_id CHAR(36) NULL,
  referrer_user_id CHAR(36) NOT NULL,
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
  external_source VARCHAR(128) NULL,
  external_source_id VARCHAR(160) NULL,
  requested_by_user_id CHAR(36) NULL,
  service_actor VARCHAR(128) NULL,
  approved_by_user_id CHAR(36) NULL,
  rejection_reason VARCHAR(255) NULL,
  reward_event_id VARCHAR(64) NULL,
  reward_result JSON NULL,
  metadata JSON NULL,
  reviewed_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_growth_ref_conv_idempotency (tenant_id, idempotency_key),
  KEY idx_growth_ref_conv_status (tenant_id, status, event_type, created_at),
  KEY idx_growth_ref_conv_referrer (tenant_id, referrer_user_id, event_type, created_at),
  KEY idx_growth_ref_conv_external (tenant_id, external_source, external_source_id),
  KEY idx_growth_ref_conv_attr (tenant_id, attribution_event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO platform_policy_catalog (id, table_name, action, policy_name, rule_summary) VALUES
(UUID(), 'growth_referral_conversion_reviews', 'select', 'Growth managers review trusted referral conversions', 'Authenticated tenant growth managers can inspect pending referral conversion reviews before rewards are granted.'),
(UUID(), 'growth_referral_conversion_reviews', 'write', 'Trusted referral conversions require manager approval', 'Rewardable referral milestones are written to a review queue with tenant-scoped idempotency and explicit approval/rejection before reward emission.');
