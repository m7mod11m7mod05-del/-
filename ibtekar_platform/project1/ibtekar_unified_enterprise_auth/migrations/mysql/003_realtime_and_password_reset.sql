-- Adds durable password reset tokens and documents the server-sent-events realtime channel.

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMP NOT NULL,
  used_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_password_reset_user (user_id),
  INDEX idx_password_reset_expiry (expires_at),
  CONSTRAINT fk_password_reset_user FOREIGN KEY (user_id) REFERENCES auth_users(id) ON DELETE CASCADE
);

INSERT IGNORE INTO platform_policy_catalog (id, table_name, action, policy_name, rule_summary) VALUES
(UUID(), 'password_reset_tokens', 'all', 'Server-only password reset tokens', 'Tokens are never exposed through the public data API; reset confirmation consumes a hash once.'),
(UUID(), 'realtime', 'subscribe', 'Realtime subscriptions reuse data policies', 'SSE change events are delivered only when the authenticated subscriber can select the changed row.');
