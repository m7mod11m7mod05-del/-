-- Consolidated runtime schema compatibility for the modular server.
-- This migration moves schema assumptions that were previously satisfied at runtime
-- into the authoritative migration chain.

SET @has_app_records_owner_id := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'app_records' AND COLUMN_NAME = 'owner_id'
);
SET @sql := IF(@has_app_records_owner_id = 0,
  'ALTER TABLE app_records ADD COLUMN owner_id CHAR(36) NULL AFTER user_id',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_app_records_owner_index := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'app_records' AND INDEX_NAME = 'idx_app_records_owner'
);
SET @sql := IF(@has_app_records_owner_index = 0,
  'ALTER TABLE app_records ADD INDEX idx_app_records_owner (owner_id, table_name, created_at)',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_app_records_tenant_owner_index := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'app_records' AND INDEX_NAME = 'idx_app_records_tenant_owner'
);
SET @sql := IF(@has_app_records_tenant_owner_index = 0,
  'ALTER TABLE app_records ADD INDEX idx_app_records_tenant_owner (tenant_id, owner_id, table_name, created_at)',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS runtime_schema_checks (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  check_name VARCHAR(120) NOT NULL,
  status ENUM('passed','failed') NOT NULL DEFAULT 'passed',
  missing_items JSON NULL,
  checked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_runtime_schema_checks_name_time (check_name, checked_at),
  INDEX idx_runtime_schema_checks_status_time (status, checked_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO runtime_schema_checks (check_name, status, missing_items)
VALUES ('migration_012_consolidated_runtime_schemas', 'passed', JSON_ARRAY());
