-- Security/test hardening migration for existing installations.
-- Run after 005_rewards_viral_engine.sql.

CREATE TABLE IF NOT EXISTS reward_click_fingerprints (
  tenant_id VARCHAR(64) NOT NULL,
  card_id VARCHAR(64) NOT NULL,
  fingerprint_hash CHAR(64) NOT NULL,
  ip_hash CHAR(64) NULL,
  user_agent_hash CHAR(64) NULL,
  clicked_on DATE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (tenant_id, card_id, fingerprint_hash, clicked_on),
  KEY idx_reward_click_fingerprints_card_day (tenant_id, card_id, clicked_on)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @old_idx := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'reward_events' AND INDEX_NAME = 'ux_reward_idempotency'
);
SET @drop_old_idx_sql := IF(@old_idx > 0, 'ALTER TABLE reward_events DROP INDEX ux_reward_idempotency', 'SELECT 1');
PREPARE stmt FROM @drop_old_idx_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @new_idx := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'reward_events' AND INDEX_NAME = 'ux_reward_idempotency_tenant'
);
SET @add_new_idx_sql := IF(@new_idx = 0, 'ALTER TABLE reward_events ADD UNIQUE KEY ux_reward_idempotency_tenant (tenant_id, idempotency_key)', 'SELECT 1');
PREPARE stmt FROM @add_new_idx_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
