CREATE TABLE IF NOT EXISTS reward_rules (
  id VARCHAR(64) PRIMARY KEY,
  event_type VARCHAR(100) NOT NULL UNIQUE,
  points INT NOT NULL,
  daily_user_limit INT NOT NULL DEFAULT 10,
  daily_tenant_limit INT NOT NULL DEFAULT 1000,
  cooldown_seconds INT NOT NULL DEFAULT 0,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_reward_rules_enabled (enabled, event_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reward_badges (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(100) NOT NULL UNIQUE,
  name_ar VARCHAR(255) NOT NULL,
  name_en VARCHAR(255) NULL,
  name_fr VARCHAR(255) NULL,
  description_ar TEXT NULL,
  icon VARCHAR(100) NULL,
  min_points INT NOT NULL DEFAULT 0,
  rule JSON NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_reward_badges_points (enabled, min_points)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reward_accounts (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  total_points INT NOT NULL DEFAULT 0,
  lifetime_points INT NOT NULL DEFAULT 0,
  level_code VARCHAR(64) NOT NULL DEFAULT 'new_contributor',
  referral_code VARCHAR(48) NULL UNIQUE,
  last_event_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY ux_reward_account_tenant_user (tenant_id, user_id),
  KEY idx_reward_accounts_tenant_points (tenant_id, total_points DESC),
  KEY idx_reward_accounts_referral (referral_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reward_events (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  event_type VARCHAR(100) NOT NULL,
  source_id VARCHAR(128) NULL,
  points INT NOT NULL,
  status ENUM('accepted','ignored','reversed') NOT NULL DEFAULT 'accepted',
  reason VARCHAR(255) NULL,
  metadata JSON NULL,
  idempotency_key VARCHAR(220) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY ux_reward_idempotency_tenant (tenant_id, idempotency_key),
  KEY idx_reward_events_tenant_user (tenant_id, user_id, created_at),
  KEY idx_reward_events_tenant_type_day (tenant_id, event_type, created_at),
  KEY idx_reward_events_source (tenant_id, event_type, source_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reward_account_badges (
  tenant_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  badge_id VARCHAR(64) NOT NULL,
  awarded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (tenant_id, user_id, badge_id),
  KEY idx_badges_user (tenant_id, user_id),
  CONSTRAINT fk_reward_account_badges_badge FOREIGN KEY (badge_id) REFERENCES reward_badges(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reward_referrals (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  referral_code VARCHAR(48) NOT NULL,
  referrer_user_id VARCHAR(64) NOT NULL,
  referred_user_id VARCHAR(64) NOT NULL,
  status ENUM('pending','activated','rejected') NOT NULL DEFAULT 'pending',
  accepted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  activated_at TIMESTAMP NULL,
  activation_event_id VARCHAR(64) NULL,
  metadata JSON NULL,
  UNIQUE KEY ux_reward_referral_referred (tenant_id, referred_user_id),
  KEY idx_reward_referrals_referrer (tenant_id, referrer_user_id, status),
  KEY idx_reward_referrals_code (referral_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reward_share_cards (
  id VARCHAR(64) PRIMARY KEY,
  tenant_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  card_type VARCHAR(80) NOT NULL,
  short_code VARCHAR(48) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  body TEXT NULL,
  referral_code VARCHAR(48) NULL,
  clicks INT NOT NULL DEFAULT 0,
  conversions INT NOT NULL DEFAULT 0,
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_reward_cards_user (tenant_id, user_id, created_at),
  KEY idx_reward_cards_short (short_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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

CREATE TABLE IF NOT EXISTS reward_streaks (
  tenant_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  streak_type VARCHAR(80) NOT NULL DEFAULT 'daily_activity',
  current_count INT NOT NULL DEFAULT 0,
  best_count INT NOT NULL DEFAULT 0,
  last_activity_date DATE NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (tenant_id, user_id, streak_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO reward_rules (id, event_type, points, daily_user_limit, daily_tenant_limit, cooldown_seconds, metadata) VALUES
('rule_project_create', 'project.created', 30, 5, 500, 60, JSON_OBJECT('label_ar','إنشاء مشروع','growth_loop','content')),
('rule_idea_create', 'idea.created', 20, 10, 1000, 30, JSON_OBJECT('label_ar','إضافة فكرة','growth_loop','content')),
('rule_comment_create', 'comment.created', 4, 50, 5000, 10, JSON_OBJECT('label_ar','تعليق مفيد','growth_loop','community')),
('rule_vote_cast', 'vote.cast', 1, 150, 10000, 1, JSON_OBJECT('label_ar','تصويت','growth_loop','engagement')),
('rule_task_complete', 'startup_task.completed', 15, 30, 3000, 20, JSON_OBJECT('label_ar','إكمال مهمة','growth_loop','retention')),
('rule_profile_complete', 'profile.completed', 25, 1, 1000, 0, JSON_OBJECT('label_ar','إكمال الملف الشخصي','growth_loop','activation')),
('rule_resource_share', 'resource.shared', 12, 15, 1500, 30, JSON_OBJECT('label_ar','مشاركة مورد','growth_loop','community')),
('rule_challenge_join', 'challenge.joined', 10, 10, 1500, 30, JSON_OBJECT('label_ar','الانضمام لتحدي','growth_loop','challenge')),
('rule_message_helpful', 'message.helpful', 5, 40, 4000, 10, JSON_OBJECT('label_ar','رسالة مفيدة','growth_loop','community')),
('rule_referral_accepted', 'referral.accepted', 20, 20, 5000, 0, JSON_OBJECT('label_ar','قبول دعوة','growth_loop','viral','target','referred_user')),
('rule_referred_user_activated', 'referred_user.activated', 100, 50, 5000, 0, JSON_OBJECT('label_ar','تفعيل مستخدم مدعو','growth_loop','viral','target','referrer')),
('rule_referral_self_activation', 'referral.activated_self_bonus', 10, 10, 5000, 0, JSON_OBJECT('label_ar','إكمال التفعيل عبر دعوة','growth_loop','viral','target','referred_user')),
('rule_share_card_generated', 'share_card.generated', 2, 10, 2000, 60, JSON_OBJECT('label_ar','إنشاء بطاقة مشاركة','growth_loop','share')),
('rule_share_card_clicked', 'share_card.clicked', 1, 100, 10000, 5, JSON_OBJECT('label_ar','نقرة على بطاقة مشاركة','growth_loop','share')),
('rule_share_card_converted', 'share_card.converted', 40, 25, 5000, 0, JSON_OBJECT('label_ar','تحويل من بطاقة مشاركة','growth_loop','viral')),
('rule_streak_3_days', 'streak.3_days', 30, 1, 5000, 0, JSON_OBJECT('label_ar','سلسلة 3 أيام','growth_loop','retention')),
('rule_streak_7_days', 'streak.7_days', 120, 1, 5000, 0, JSON_OBJECT('label_ar','سلسلة 7 أيام','growth_loop','retention')),
('rule_streak_30_days', 'streak.30_days', 700, 1, 5000, 0, JSON_OBJECT('label_ar','سلسلة 30 يومًا','growth_loop','retention'));

INSERT IGNORE INTO reward_badges (id, code, name_ar, name_en, name_fr, description_ar, icon, min_points) VALUES
('badge_new_contributor', 'new_contributor', 'مشارك جديد', 'New Contributor', 'Nouveau contributeur', 'بدأ أولى خطواته في منصة الابتكار', 'seedling', 0),
('badge_active_contributor', 'active_contributor', 'مساهم نشط', 'Active Contributor', 'Contributeur actif', 'يشارك بانتظام داخل المنصة', 'activity', 100),
('badge_community_builder', 'community_builder', 'بنّاء مجتمع', 'Community Builder', 'Bâtisseur de communauté', 'يضيف محتوى وتفاعلات مفيدة', 'hammer', 300),
('badge_innovation_ambassador', 'innovation_ambassador', 'سفير ابتكار', 'Innovation Ambassador', 'Ambassadeur innovation', 'يساعد في نشر المنصة واستقطاب مستخدمين نشطين', 'megaphone', 750),
('badge_network_leader', 'network_leader', 'قائد شبكة', 'Network Leader', 'Leader de réseau', 'يبني شبكة مساهمين حول المشاريع والأفكار', 'users', 1500),
('badge_impact_maker', 'impact_maker', 'صانع أثر', 'Impact Maker', 'Créateur d’impact', 'نشاطه ينتج أثرًا ونموًا حقيقيًا', 'sparkles', 3000),
('badge_community_pioneer', 'community_pioneer', 'رائد مجتمع', 'Community Pioneer', 'Pionnier communautaire', 'يقود مساهمات واسعة داخل المجتمع', 'crown', 7000),
('badge_innovation_icon', 'innovation_icon', 'أيقونة الابتكار', 'Innovation Icon', 'Icône de l’innovation', 'أعلى مستوى تأثير وانتشار', 'trophy', 15000);
