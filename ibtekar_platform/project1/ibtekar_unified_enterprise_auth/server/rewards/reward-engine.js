import { createHash, randomUUID } from 'crypto';

const DEFAULT_LEVELS = [
  { code: 'new_contributor', name_ar: 'مشارك جديد', min_points: 0 },
  { code: 'active_contributor', name_ar: 'مساهم نشط', min_points: 100 },
  { code: 'community_builder', name_ar: 'بنّاء مجتمع', min_points: 300 },
  { code: 'innovation_ambassador', name_ar: 'سفير ابتكار', min_points: 750 },
  { code: 'network_leader', name_ar: 'قائد شبكة', min_points: 1500 },
  { code: 'impact_maker', name_ar: 'صانع أثر', min_points: 3000 },
  { code: 'community_pioneer', name_ar: 'رائد مجتمع', min_points: 7000 },
  { code: 'innovation_icon', name_ar: 'أيقونة الابتكار', min_points: 15000 },
];

const INSERT_EVENT_MAP = {
  projects: 'project.created',
  ideas: 'idea.created',
  idea_comments: 'comment.created',
  project_comments: 'comment.created',
  comments: 'comment.created',
  discussion_comments: 'comment.created',
  votes: 'vote.cast',
  idea_votes: 'vote.cast',
  project_votes: 'vote.cast',
  resources: 'resource.shared',
  resource_links: 'resource.shared',
  challenge_participants: 'challenge.joined',
  challenge_registrations: 'challenge.joined',
};

function id(prefix) {
  return `${prefix}_${randomUUID()}`;
}

function safeJson(value, fallback = {}) {
  if (value == null) return fallback;
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); }
  catch { return fallback; }
}

function toBool(value) {
  return value === true || value === 1 || value === '1' || String(value || '').toLowerCase() === 'true';
}

function isCompletedStatus(value) {
  return ['completed', 'complete', 'done', 'finished', 'closed'].includes(String(value || '').toLowerCase());
}

function hashForKey(value) {
  return createHash('sha256').update(String(value)).digest('hex').slice(0, 16);
}

function privacyHash(value) {
  if (!value) return null;
  return createHash('sha256').update(String(value)).digest('hex');
}

function utcDateString(date = new Date()) {
  return new Date(date).toISOString().slice(0, 10);
}

export function buildRewardClickFingerprint({ tenant_id, card_id, short_code, user_id = '', ip = '', user_agent = '', fingerprint = '' } = {}) {
  const stableInput = fingerprint || [tenant_id, card_id, short_code, user_id || 'anonymous', ip || 'no-ip', user_agent || 'no-user-agent'].join('|');
  return createHash('sha256').update(String(stableInput)).digest('hex');
}

export function publicShareCard(card = {}) {
  if (!card) return null;
  return {
    short_code: card.short_code,
    card_type: card.card_type,
    title: card.title,
    body: card.body,
    clicks: Number(card.clicks || 0),
    conversions: Number(card.conversions || 0),
    created_at: card.created_at,
  };
}

function publicLeaderboardRow(row, index, tenantId) {
  return {
    rank: index + 1,
    user_ref: `usr_${hashForKey(`${tenantId}:${row.user_id}`)}`,
    total_points: Number(row.total_points || 0),
    lifetime_points: Number(row.lifetime_points || 0),
    level_code: row.level_code,
    updated_at: row.updated_at,
  };
}

function escapeSqlString(value) {
  return String(value).replace(/'/g, "''");
}

export function calculateRewardLevel(totalPoints) {
  const points = Number(totalPoints || 0);
  let current = DEFAULT_LEVELS[0].code;
  for (const level of DEFAULT_LEVELS) {
    if (points >= level.min_points) current = level.code;
  }
  return current;
}

export function nextRewardLevel(totalPoints) {
  const points = Number(totalPoints || 0);
  return DEFAULT_LEVELS.find((level) => level.min_points > points) || null;
}

async function tableExists(pool, tableName) {
  const [rows] = await pool.execute(
    'SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :tableName LIMIT 1',
    { tableName }
  );
  return Boolean(rows[0]);
}

async function columnExists(pool, tableName, columnName) {
  const [rows] = await pool.execute(
    'SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :tableName AND COLUMN_NAME = :columnName LIMIT 1',
    { tableName, columnName }
  );
  return Boolean(rows[0]);
}

async function indexExists(pool, tableName, indexName) {
  const [rows] = await pool.execute(
    'SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :tableName AND INDEX_NAME = :indexName LIMIT 1',
    { tableName, indexName }
  );
  return Boolean(rows[0]);
}

export async function ensureRewardsSchema(pool) {
  await pool.execute(`CREATE TABLE IF NOT EXISTS reward_rules (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS reward_badges (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  if (await tableExists(pool, 'reward_badges')) {
    if (!(await columnExists(pool, 'reward_badges', 'name_en'))) await pool.execute('ALTER TABLE reward_badges ADD COLUMN name_en VARCHAR(255) NULL AFTER name_ar');
    if (!(await columnExists(pool, 'reward_badges', 'name_fr'))) await pool.execute('ALTER TABLE reward_badges ADD COLUMN name_fr VARCHAR(255) NULL AFTER name_en');
  }

  await pool.execute(`CREATE TABLE IF NOT EXISTS reward_accounts (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  if (await tableExists(pool, 'reward_accounts')) {
    if (!(await columnExists(pool, 'reward_accounts', 'lifetime_points'))) await pool.execute('ALTER TABLE reward_accounts ADD COLUMN lifetime_points INT NOT NULL DEFAULT 0 AFTER total_points');
    if (!(await columnExists(pool, 'reward_accounts', 'referral_code'))) await pool.execute('ALTER TABLE reward_accounts ADD COLUMN referral_code VARCHAR(48) NULL UNIQUE AFTER level_code');
  }

  await pool.execute(`CREATE TABLE IF NOT EXISTS reward_events (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  if (await tableExists(pool, 'reward_events')) {
    if (await indexExists(pool, 'reward_events', 'ux_reward_idempotency')) {
      await pool.execute('ALTER TABLE reward_events DROP INDEX ux_reward_idempotency').catch(() => undefined);
    }
    if (!(await indexExists(pool, 'reward_events', 'ux_reward_idempotency_tenant'))) {
      await pool.execute('ALTER TABLE reward_events ADD UNIQUE KEY ux_reward_idempotency_tenant (tenant_id, idempotency_key)').catch(() => undefined);
    }
  }

  await pool.execute(`CREATE TABLE IF NOT EXISTS reward_account_badges (
    tenant_id VARCHAR(64) NOT NULL,
    user_id VARCHAR(64) NOT NULL,
    badge_id VARCHAR(64) NOT NULL,
    awarded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (tenant_id, user_id, badge_id),
    KEY idx_badges_user (tenant_id, user_id),
    CONSTRAINT fk_reward_account_badges_badge FOREIGN KEY (badge_id) REFERENCES reward_badges(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS reward_referrals (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS reward_share_cards (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS reward_click_fingerprints (
    tenant_id VARCHAR(64) NOT NULL,
    card_id VARCHAR(64) NOT NULL,
    fingerprint_hash CHAR(64) NOT NULL,
    ip_hash CHAR(64) NULL,
    user_agent_hash CHAR(64) NULL,
    clicked_on DATE NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (tenant_id, card_id, fingerprint_hash, clicked_on),
    KEY idx_reward_click_fingerprints_card_day (tenant_id, card_id, clicked_on)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS reward_streaks (
    tenant_id VARCHAR(64) NOT NULL,
    user_id VARCHAR(64) NOT NULL,
    streak_type VARCHAR(80) NOT NULL DEFAULT 'daily_activity',
    current_count INT NOT NULL DEFAULT 0,
    best_count INT NOT NULL DEFAULT 0,
    last_activity_date DATE NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (tenant_id, user_id, streak_type)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await seedRewardRules(pool);
  await seedRewardBadges(pool);
}

async function seedRewardRules(pool) {
  const rules = [
    ['rule_project_create', 'project.created', 30, 5, 500, 60, { label_ar: 'إنشاء مشروع', growth_loop: 'content' }],
    ['rule_idea_create', 'idea.created', 20, 10, 1000, 30, { label_ar: 'إضافة فكرة', growth_loop: 'content' }],
    ['rule_comment_create', 'comment.created', 4, 50, 5000, 10, { label_ar: 'تعليق مفيد', growth_loop: 'community' }],
    ['rule_vote_cast', 'vote.cast', 1, 150, 10000, 1, { label_ar: 'تصويت', growth_loop: 'engagement' }],
    ['rule_task_complete', 'startup_task.completed', 15, 30, 3000, 20, { label_ar: 'إكمال مهمة', growth_loop: 'retention' }],
    ['rule_profile_complete', 'profile.completed', 25, 1, 1000, 0, { label_ar: 'إكمال الملف الشخصي', growth_loop: 'activation' }],
    ['rule_resource_share', 'resource.shared', 12, 15, 1500, 30, { label_ar: 'مشاركة مورد', growth_loop: 'community' }],
    ['rule_challenge_join', 'challenge.joined', 10, 10, 1500, 30, { label_ar: 'الانضمام لتحدي', growth_loop: 'challenge' }],
    ['rule_message_helpful', 'message.helpful', 5, 40, 4000, 10, { label_ar: 'رسالة مفيدة', growth_loop: 'community' }],
    ['rule_referral_accepted', 'referral.accepted', 10, 25, 5000, 0, { label_ar: 'قبول دعوة', growth_loop: 'viral', target: 'referred_user', reward_balance: 'low_friction' }],
    ['rule_referred_user_activated', 'referred_user.activated', 35, 25, 5000, 0, { label_ar: 'تفعيل مستخدم مدعو', growth_loop: 'viral', target: 'referrer', reward_balance: 'activation_weighted' }],
    ['rule_referral_self_activation', 'referral.activated_self_bonus', 5, 10, 5000, 0, { label_ar: 'إكمال التفعيل عبر دعوة', growth_loop: 'viral', target: 'referred_user', reward_balance: 'welcome_bonus' }],
    ['rule_referral_qualified_lead', 'referral.qualified_lead', 15, 15, 2500, 300, { label_ar: 'إحالة lead مؤهل', growth_loop: 'abm', target: 'referrer', reward_balance: 'quality_weighted' }],
    ['rule_referral_partner_lead', 'referral.partner_lead', 20, 10, 2000, 300, { label_ar: 'إحالة شريك محتمل', growth_loop: 'partnerships', target: 'referrer', reward_balance: 'quality_weighted' }],
    ['rule_referral_deal_won', 'referral.deal_won', 75, 5, 300, 0, { label_ar: 'صفقة مكتملة من إحالة', growth_loop: 'revenue', target: 'referrer', reward_balance: 'revenue_weighted' }],
    ['rule_share_card_generated', 'share_card.generated', 2, 10, 2000, 60, { label_ar: 'إنشاء بطاقة مشاركة', growth_loop: 'share' }],
    ['rule_share_card_clicked', 'share_card.clicked', 1, 100, 10000, 5, { label_ar: 'نقرة على بطاقة مشاركة', growth_loop: 'share' }],
    ['rule_share_card_converted', 'share_card.converted', 25, 20, 5000, 0, { label_ar: 'تحويل من بطاقة مشاركة', growth_loop: 'viral', reward_balance: 'conversion_weighted' }],
    ['rule_streak_3_days', 'streak.3_days', 30, 1, 5000, 0, { label_ar: 'سلسلة 3 أيام', growth_loop: 'retention' }],
    ['rule_streak_7_days', 'streak.7_days', 120, 1, 5000, 0, { label_ar: 'سلسلة 7 أيام', growth_loop: 'retention' }],
    ['rule_streak_30_days', 'streak.30_days', 700, 1, 5000, 0, { label_ar: 'سلسلة 30 يومًا', growth_loop: 'retention' }],
  ];
  for (const [idValue, eventType, points, dailyUserLimit, dailyTenantLimit, cooldownSeconds, metadata] of rules) {
    await pool.execute(
      `INSERT IGNORE INTO reward_rules (id, event_type, points, daily_user_limit, daily_tenant_limit, cooldown_seconds, metadata)
       VALUES (:id, :eventType, :points, :dailyUserLimit, :dailyTenantLimit, :cooldownSeconds, CAST(:metadata AS JSON))`,
      { id: idValue, eventType, points, dailyUserLimit, dailyTenantLimit, cooldownSeconds, metadata: JSON.stringify(metadata) }
    );
  }
}

async function seedRewardBadges(pool) {
  const badges = [
    ['badge_new_contributor', 'new_contributor', 'مشارك جديد', 'New Contributor', 'Nouveau contributeur', 'بدأ أولى خطواته في منصة الابتكار', 'seedling', 0],
    ['badge_active_contributor', 'active_contributor', 'مساهم نشط', 'Active Contributor', 'Contributeur actif', 'يشارك بانتظام داخل المنصة', 'activity', 100],
    ['badge_community_builder', 'community_builder', 'بنّاء مجتمع', 'Community Builder', 'Bâtisseur de communauté', 'يضيف محتوى وتفاعلات مفيدة', 'hammer', 300],
    ['badge_innovation_ambassador', 'innovation_ambassador', 'سفير ابتكار', 'Innovation Ambassador', 'Ambassadeur innovation', 'يساعد في نشر المنصة واستقطاب مستخدمين نشطين', 'megaphone', 750],
    ['badge_network_leader', 'network_leader', 'قائد شبكة', 'Network Leader', 'Leader de réseau', 'يبني شبكة مساهمين حول المشاريع والأفكار', 'users', 1500],
    ['badge_impact_maker', 'impact_maker', 'صانع أثر', 'Impact Maker', 'Créateur d’impact', 'نشاطه ينتج أثرًا ونموًا حقيقيًا', 'sparkles', 3000],
    ['badge_community_pioneer', 'community_pioneer', 'رائد مجتمع', 'Community Pioneer', 'Pionnier communautaire', 'يقود مساهمات واسعة داخل المجتمع', 'crown', 7000],
    ['badge_innovation_icon', 'innovation_icon', 'أيقونة الابتكار', 'Innovation Icon', 'Icône de l’innovation', 'أعلى مستوى تأثير وانتشار', 'trophy', 15000],
  ];
  for (const [idValue, code, nameAr, nameEn, nameFr, descriptionAr, icon, minPoints] of badges) {
    await pool.execute(
      `INSERT IGNORE INTO reward_badges (id, code, name_ar, name_en, name_fr, description_ar, icon, min_points)
       VALUES (:id, :code, :nameAr, :nameEn, :nameFr, :descriptionAr, :icon, :minPoints)`,
      { id: idValue, code, nameAr, nameEn, nameFr, descriptionAr, icon, minPoints }
    );
  }
}

export async function getRewardAccount(pool, tenantId, userId) {
  const [rows] = await pool.execute(
    'SELECT * FROM reward_accounts WHERE tenant_id = :tenantId AND user_id = :userId LIMIT 1',
    { tenantId, userId }
  );
  if (rows[0]) return rows[0];
  const accountId = id('acct');
  await pool.execute(
    'INSERT INTO reward_accounts (id, tenant_id, user_id, level_code) VALUES (:accountId, :tenantId, :userId, :levelCode)',
    { accountId, tenantId, userId, levelCode: calculateRewardLevel(0) }
  );
  const [created] = await pool.execute('SELECT * FROM reward_accounts WHERE id = :accountId', { accountId });
  return created[0];
}

export async function ensureReferralCode(pool, tenantId, userId) {
  const account = await getRewardAccount(pool, tenantId, userId);
  if (account.referral_code) return account.referral_code;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const suffix = hashForKey(`${tenantId}:${userId}:${attempt}:${randomUUID()}`).toUpperCase().slice(0, 8);
    const code = `IBT${suffix}`;
    try {
      await pool.execute(
        'UPDATE reward_accounts SET referral_code = :code WHERE tenant_id = :tenantId AND user_id = :userId AND referral_code IS NULL',
        { code, tenantId, userId }
      );
      const [rows] = await pool.execute('SELECT referral_code FROM reward_accounts WHERE tenant_id = :tenantId AND user_id = :userId LIMIT 1', { tenantId, userId });
      if (rows[0]?.referral_code) return rows[0].referral_code;
    } catch (error) {
      if (error.code !== 'ER_DUP_ENTRY') throw error;
    }
  }
  throw new Error('Could not generate referral code');
}

async function insertRewardEvent(pool, { tenantId, userId, eventType, sourceId, points, status, reason, metadata, idempotencyKey }) {
  const eventId = id('evt');
  await pool.execute(
    `INSERT INTO reward_events (id, tenant_id, user_id, event_type, source_id, points, status, reason, metadata, idempotency_key)
     VALUES (:eventId, :tenantId, :userId, :eventType, :sourceId, :points, :status, :reason, CAST(:metadata AS JSON), :idempotencyKey)`,
    { eventId, tenantId, userId, eventType, sourceId: sourceId || null, points, status, reason, metadata: JSON.stringify(metadata || {}), idempotencyKey }
  );
  const [rows] = await pool.execute('SELECT * FROM reward_events WHERE id = :eventId', { eventId });
  return rows[0];
}

async function dailyCondition() {
  return 'DATE(created_at) = UTC_DATE()';
}

async function applyRewardPoints(pool, tenantId, userId, points) {
  await getRewardAccount(pool, tenantId, userId);
  await pool.execute(
    `UPDATE reward_accounts
     SET total_points = GREATEST(0, total_points + :points),
         lifetime_points = GREATEST(lifetime_points, lifetime_points + GREATEST(:points, 0)),
         last_event_at = UTC_TIMESTAMP()
     WHERE tenant_id = :tenantId AND user_id = :userId`,
    { points, tenantId, userId }
  );
  const [rows] = await pool.execute(
    'SELECT * FROM reward_accounts WHERE tenant_id = :tenantId AND user_id = :userId LIMIT 1',
    { tenantId, userId }
  );
  const levelCode = calculateRewardLevel(Number(rows[0].total_points));
  await pool.execute('UPDATE reward_accounts SET level_code = :levelCode WHERE tenant_id = :tenantId AND user_id = :userId', { levelCode, tenantId, userId });
  return { ...rows[0], level_code: levelCode };
}

async function awardRewardBadges(pool, tenantId, userId, totalPoints) {
  const [badges] = await pool.execute(
    'SELECT * FROM reward_badges WHERE enabled = TRUE AND min_points <= :totalPoints ORDER BY min_points ASC',
    { totalPoints }
  );
  const awarded = [];
  for (const badge of badges) {
    const [result] = await pool.execute(
      'INSERT IGNORE INTO reward_account_badges (tenant_id, user_id, badge_id) VALUES (:tenantId, :userId, :badgeId)',
      { tenantId, userId, badgeId: badge.id }
    );
    if (Number(result.affectedRows || 0) > 0) awarded.push(badge);
  }
  return awarded;
}

async function updateDailyStreak(pool, tenantId, userId, sourceEvent) {
  if (!['project.created', 'idea.created', 'comment.created', 'startup_task.completed', 'resource.shared', 'challenge.joined'].includes(sourceEvent)) return null;
  await pool.execute(
    `INSERT INTO reward_streaks (tenant_id, user_id, streak_type, current_count, best_count, last_activity_date)
     VALUES (:tenantId, :userId, 'daily_activity', 1, 1, UTC_DATE())
     ON DUPLICATE KEY UPDATE
       current_count = CASE
         WHEN last_activity_date = UTC_DATE() THEN current_count
         WHEN last_activity_date = DATE_SUB(UTC_DATE(), INTERVAL 1 DAY) THEN current_count + 1
         ELSE 1
       END,
       best_count = GREATEST(best_count, CASE
         WHEN last_activity_date = UTC_DATE() THEN current_count
         WHEN last_activity_date = DATE_SUB(UTC_DATE(), INTERVAL 1 DAY) THEN current_count + 1
         ELSE 1
       END),
       last_activity_date = UTC_DATE()`,
    { tenantId, userId }
  );
  const [rows] = await pool.execute('SELECT * FROM reward_streaks WHERE tenant_id = :tenantId AND user_id = :userId AND streak_type = \'daily_activity\' LIMIT 1', { tenantId, userId });
  const streak = rows[0] || null;
  if (!streak) return null;
  const milestones = new Map([[3, 'streak.3_days'], [7, 'streak.7_days'], [30, 'streak.30_days']]);
  const milestoneEvent = milestones.get(Number(streak.current_count));
  if (milestoneEvent) {
    await recordRewardEvent(pool, {
      tenant_id: tenantId,
      user_id: userId,
      event_type: milestoneEvent,
      source_id: `${userId}:${streak.current_count}:${new Date().toISOString().slice(0, 10)}`,
      metadata: { source_event: sourceEvent, current_count: streak.current_count },
      skip_streak_update: true,
      skip_referral_activation: true,
    });
  }
  return streak;
}

async function activateReferralIfNeeded(pool, tenantId, referredUserId, activationEvent) {
  const [rows] = await pool.execute(
    `SELECT * FROM reward_referrals
     WHERE tenant_id = :tenantId AND referred_user_id = :referredUserId AND status = 'pending'
     ORDER BY accepted_at ASC LIMIT 1`,
    { tenantId, referredUserId }
  );
  const referral = rows[0];
  if (!referral) return null;
  await pool.execute(
    `UPDATE reward_referrals SET status = 'activated', activated_at = UTC_TIMESTAMP(), activation_event_id = :activationEventId
     WHERE id = :id AND status = 'pending'`,
    { id: referral.id, activationEventId: activationEvent.id }
  );
  await recordRewardEvent(pool, {
    tenant_id: tenantId,
    user_id: referral.referrer_user_id,
    event_type: 'referred_user.activated',
    source_id: referral.id,
    metadata: { referred_user_id: referredUserId, activation_event_type: activationEvent.event_type },
    skip_referral_activation: true,
    skip_streak_update: true,
  });
  await recordRewardEvent(pool, {
    tenant_id: tenantId,
    user_id: referredUserId,
    event_type: 'referral.activated_self_bonus',
    source_id: referral.id,
    metadata: { referrer_user_id: referral.referrer_user_id, activation_event_type: activationEvent.event_type },
    skip_referral_activation: true,
    skip_streak_update: true,
  });
  return referral;
}

export async function recordRewardEvent(pool, input) {
  const tenantId = String(input.tenant_id || input.tenantId || '').trim();
  const userId = String(input.user_id || input.userId || '').trim();
  const eventType = String(input.event_type || input.eventType || '').trim();
  if (!tenantId || !userId || !eventType) {
    return { accepted: false, status: 'ignored', reason: 'tenant_id, user_id and event_type are required' };
  }

  await ensureRewardsSchema(pool);
  const sourceId = input.source_id || input.sourceId ? String(input.source_id || input.sourceId) : null;
  const idempotencyKey = String(input.idempotency_key || input.idempotencyKey || `${tenantId}:${userId}:${eventType}:${sourceId || hashForKey(JSON.stringify(input.metadata || {}))}`);

  const [existing] = await pool.execute(
    'SELECT * FROM reward_events WHERE tenant_id = :tenantId AND idempotency_key = :idempotencyKey LIMIT 1',
    { tenantId, idempotencyKey }
  );
  if (existing[0]) return { accepted: existing[0].status === 'accepted', duplicate: true, event: existing[0] };

  const [rules] = await pool.execute('SELECT * FROM reward_rules WHERE event_type = :eventType AND enabled = TRUE LIMIT 1', { eventType });
  const rule = rules[0];
  if (!rule) {
    const event = await insertRewardEvent(pool, { tenantId, userId, eventType, sourceId, points: 0, status: 'ignored', reason: 'no_enabled_rule', metadata: input.metadata, idempotencyKey });
    return { accepted: false, status: 'ignored', reason: 'no_enabled_rule', event };
  }

  const daySql = await dailyCondition();
  const [userCountRows] = await pool.execute(
    `SELECT COUNT(*) AS count_today FROM reward_events WHERE tenant_id = :tenantId AND user_id = :userId AND event_type = :eventType AND status = 'accepted' AND ${daySql}`,
    { tenantId, userId, eventType }
  );
  if (Number(userCountRows[0]?.count_today || 0) >= Number(rule.daily_user_limit)) {
    const event = await insertRewardEvent(pool, { tenantId, userId, eventType, sourceId, points: 0, status: 'ignored', reason: 'daily_user_limit', metadata: input.metadata, idempotencyKey });
    return { accepted: false, status: 'ignored', reason: 'daily_user_limit', event };
  }

  const [tenantCountRows] = await pool.execute(
    `SELECT COUNT(*) AS count_today FROM reward_events WHERE tenant_id = :tenantId AND event_type = :eventType AND status = 'accepted' AND ${daySql}`,
    { tenantId, eventType }
  );
  if (Number(tenantCountRows[0]?.count_today || 0) >= Number(rule.daily_tenant_limit)) {
    const event = await insertRewardEvent(pool, { tenantId, userId, eventType, sourceId, points: 0, status: 'ignored', reason: 'daily_tenant_limit', metadata: input.metadata, idempotencyKey });
    return { accepted: false, status: 'ignored', reason: 'daily_tenant_limit', event };
  }

  if (Number(rule.cooldown_seconds) > 0) {
    const [recent] = await pool.execute(
      `SELECT created_at FROM reward_events
       WHERE tenant_id = :tenantId AND user_id = :userId AND event_type = :eventType AND status = 'accepted'
       ORDER BY created_at DESC LIMIT 1`,
      { tenantId, userId, eventType }
    );
    if (recent[0]) {
      const last = new Date(recent[0].created_at).getTime();
      if (Date.now() - last < Number(rule.cooldown_seconds) * 1000) {
        const event = await insertRewardEvent(pool, { tenantId, userId, eventType, sourceId, points: 0, status: 'ignored', reason: 'cooldown', metadata: input.metadata, idempotencyKey });
        return { accepted: false, status: 'ignored', reason: 'cooldown', event };
      }
    }
  }

  const event = await insertRewardEvent(pool, { tenantId, userId, eventType, sourceId, points: Number(rule.points), status: 'accepted', reason: null, metadata: input.metadata, idempotencyKey });
  const account = await applyRewardPoints(pool, tenantId, userId, Number(rule.points));
  const badges = await awardRewardBadges(pool, tenantId, userId, account.total_points);
  const next_level = nextRewardLevel(account.total_points);
  let streak = null;
  if (!input.skip_streak_update) streak = await updateDailyStreak(pool, tenantId, userId, eventType);
  if (!input.skip_referral_activation && !eventType.startsWith('referral.') && !eventType.startsWith('referred_user.')) {
    await activateReferralIfNeeded(pool, tenantId, userId, event);
  }
  return { accepted: true, status: 'accepted', event, account, badges_awarded: badges, next_level, streak };
}

export async function acceptReferralCode(pool, { tenant_id, referred_user_id, referral_code, metadata = {} }) {
  const tenantId = String(tenant_id || '').trim();
  const referredUserId = String(referred_user_id || '').trim();
  const referralCode = String(referral_code || '').trim().toUpperCase();
  if (!tenantId || !referredUserId || !referralCode) return { accepted: false, reason: 'missing_referral_data' };
  await ensureRewardsSchema(pool);
  const [accounts] = await pool.execute(
    'SELECT tenant_id, user_id, referral_code FROM reward_accounts WHERE tenant_id = :tenantId AND referral_code = :referralCode LIMIT 1',
    { tenantId, referralCode }
  );
  const referrer = accounts[0];
  if (!referrer || referrer.user_id === referredUserId) return { accepted: false, reason: 'invalid_referral_code' };
  const rewardTenantId = tenantId;
  const referralId = id('ref');
  try {
    await pool.execute(
      `INSERT INTO reward_referrals (id, tenant_id, referral_code, referrer_user_id, referred_user_id, metadata)
       VALUES (:id, :tenantId, :referralCode, :referrerUserId, :referredUserId, CAST(:metadata AS JSON))`,
      { id: referralId, tenantId: rewardTenantId, referralCode, referrerUserId: referrer.user_id, referredUserId, metadata: JSON.stringify({ ...metadata, signup_tenant_id: tenantId }) }
    );
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return { accepted: false, duplicate: true, reason: 'referral_already_recorded' };
    throw error;
  }
  const reward = await recordRewardEvent(pool, {
    tenant_id: rewardTenantId,
    user_id: referredUserId,
    event_type: 'referral.accepted',
    source_id: referralId,
    metadata: { referral_code: referralCode, referrer_user_id: referrer.user_id, ...metadata },
    skip_referral_activation: true,
    skip_streak_update: true,
  });
  return { accepted: true, referral_id: referralId, referrer_user_id: referrer.user_id, reward };
}

export function mapMutationToRewardEvent(table, action, row, previousRow = null) {
  if (!row || action === 'delete') return null;
  if (action === 'insert') {
    if (INSERT_EVENT_MAP[table]) return INSERT_EVENT_MAP[table];
    if (table === 'profiles' && isProfileComplete(row)) return 'profile.completed';
  }
  if (action === 'update') {
    if (table === 'profiles' && isProfileComplete(row) && !isProfileComplete(previousRow || {})) return 'profile.completed';
    if (table === 'startup_tasks' && isTaskCompleted(row) && !isTaskCompleted(previousRow || {})) return 'startup_task.completed';
    if (table === 'messages' && toBool(row.helpful) && !toBool(previousRow?.helpful)) return 'message.helpful';
  }
  return null;
}

function isProfileComplete(row = {}) {
  const data = safeJson(row.data, row);
  return Boolean(
    data.display_name &&
    (data.bio || data.specialty || data.headline || data.about) &&
    (data.avatar_url || data.organization || data.location || data.skills)
  );
}

function isTaskCompleted(row = {}) {
  const data = safeJson(row.data, row);
  return toBool(data.completed) || isCompletedStatus(data.status) || Boolean(data.completed_at);
}

export async function recordMutationReward(pool, req, table, action, row, previousRow = null) {
  if (process.env.REWARDS_ENABLED === 'false') return null;
  const eventType = mapMutationToRewardEvent(table, action, row, previousRow);
  if (!eventType || !req?.user?.id || !req?.tenant?.id) return null;
  const sourceId = row?.id || `${table}:${action}:${Date.now()}`;
  const userId = row.user_id || row.author_id || row.creator_id || row.owner_id || row.sender_id || req.user.id;
  if (!userId) return null;
  return recordRewardEvent(pool, {
    tenant_id: req.tenant.id,
    user_id: userId,
    event_type: eventType,
    source_id: sourceId,
    idempotency_key: `${req.tenant.id}:${eventType}:${table}:${action}:${sourceId}:${userId}`,
    metadata: { table, action, actor_user_id: req.user.id, source_id: sourceId },
  });
}

export async function safeRecordMutationReward(pool, req, table, action, row, previousRow = null) {
  try { return await recordMutationReward(pool, req, table, action, row, previousRow); }
  catch (error) {
    if (process.env.NODE_ENV !== 'production') console.warn('[rewards] skipped mutation reward:', error.message);
    return null;
  }
}

export async function getRewardAccountDetails(pool, tenantId, userId) {
  await ensureRewardsSchema(pool);
  const account = await getRewardAccount(pool, tenantId, userId);
  const [badges] = await pool.execute(
    `SELECT b.* FROM reward_account_badges ab
     JOIN reward_badges b ON b.id = ab.badge_id
     WHERE ab.tenant_id = :tenantId AND ab.user_id = :userId
     ORDER BY b.min_points ASC`,
    { tenantId, userId }
  );
  const [events] = await pool.execute(
    `SELECT id, event_type, source_id, points, status, reason, metadata, created_at
     FROM reward_events WHERE tenant_id = :tenantId AND user_id = :userId
     ORDER BY created_at DESC LIMIT 20`,
    { tenantId, userId }
  );
  const referral_code = await ensureReferralCode(pool, tenantId, userId);
  return {
    account: { ...account, referral_code, metadata: safeJson(account.metadata, {}) },
    badges,
    recent_events: events.map((event) => ({ ...event, metadata: safeJson(event.metadata, {}) })),
    next_level: nextRewardLevel(account.total_points),
  };
}

export async function getRewardLeaderboard(pool, tenantId, limit = 20) {
  await ensureRewardsSchema(pool);
  const normalizedLimit = Math.max(1, Math.min(Number(limit || 20), 100));
  const [rows] = await pool.execute(
    `SELECT user_id, total_points, lifetime_points, level_code, updated_at
     FROM reward_accounts WHERE tenant_id = :tenantId
     ORDER BY total_points DESC, updated_at ASC LIMIT :limit`,
    { tenantId, limit: normalizedLimit }
  );
  return rows.map((row, index) => publicLeaderboardRow(row, index, tenantId));
}

export async function listRewardEvents(pool, tenantId, userId, limit = 50) {
  await ensureRewardsSchema(pool);
  const normalizedLimit = Math.max(1, Math.min(Number(limit || 50), 100));
  const [rows] = await pool.execute(
    `SELECT id, event_type, source_id, points, status, reason, metadata, created_at
     FROM reward_events WHERE tenant_id = :tenantId AND user_id = :userId
     ORDER BY created_at DESC LIMIT :limit`,
    { tenantId, userId, limit: normalizedLimit }
  );
  return rows.map((row) => ({ ...row, metadata: safeJson(row.metadata, {}) }));
}

export async function createShareCard(pool, { tenant_id, user_id, card_type = 'level_up', title, body, metadata = {} }) {
  await ensureRewardsSchema(pool);
  const tenantId = String(tenant_id || '');
  const userId = String(user_id || '');
  const referralCode = await ensureReferralCode(pool, tenantId, userId);
  const cardId = id('card');
  const shortCode = `SC${hashForKey(`${tenantId}:${userId}:${cardId}`).toUpperCase().slice(0, 10)}`;
  const finalTitle = String(title || 'إنجاز جديد في منصة الابتكار').slice(0, 255);
  const finalBody = String(body || `انضم إلى منصة الابتكار عبر رابط دعوتي: ${referralCode}`).slice(0, 1000);
  await pool.execute(
    `INSERT INTO reward_share_cards (id, tenant_id, user_id, card_type, short_code, title, body, referral_code, metadata)
     VALUES (:id, :tenantId, :userId, :cardType, :shortCode, :title, :body, :referralCode, CAST(:metadata AS JSON))`,
    { id: cardId, tenantId, userId, cardType: card_type, shortCode, title: finalTitle, body: finalBody, referralCode, metadata: JSON.stringify(metadata || {}) }
  );
  await recordRewardEvent(pool, {
    tenant_id: tenantId,
    user_id: userId,
    event_type: 'share_card.generated',
    source_id: cardId,
    metadata: { card_type, short_code: shortCode },
    skip_referral_activation: true,
  });
  const [cards] = await pool.execute('SELECT * FROM reward_share_cards WHERE id = :id LIMIT 1', { id: cardId });
  return { ...cards[0], metadata: safeJson(cards[0].metadata, {}) };
}

export async function recordShareCardClick(pool, shortCode, options = {}) {
  await ensureRewardsSchema(pool);
  const tenantId = String(options.tenant_id || '').trim();
  const [cards] = tenantId
    ? await pool.execute('SELECT * FROM reward_share_cards WHERE short_code = :shortCode AND tenant_id = :tenantId LIMIT 1', { shortCode, tenantId })
    : await pool.execute('SELECT * FROM reward_share_cards WHERE short_code = :shortCode LIMIT 1', { shortCode });
  const card = cards[0];
  if (!card) return null;

  await pool.execute(
    'UPDATE reward_share_cards SET clicks = clicks + 1 WHERE id = :id AND tenant_id = :tenantId',
    { id: card.id, tenantId: card.tenant_id }
  );

  const clickedOn = utcDateString(options.clicked_at || new Date());
  const fingerprintHash = buildRewardClickFingerprint({
    tenant_id: card.tenant_id,
    card_id: card.id,
    short_code: shortCode,
    user_id: options.user_id || '',
    ip: options.ip || '',
    user_agent: options.user_agent || '',
    fingerprint: options.fingerprint || '',
  });
  const [fingerprintResult] = await pool.execute(
    `INSERT IGNORE INTO reward_click_fingerprints (tenant_id, card_id, fingerprint_hash, ip_hash, user_agent_hash, clicked_on)
     VALUES (:tenantId, :cardId, :fingerprintHash, :ipHash, :userAgentHash, :clickedOn)`,
    {
      tenantId: card.tenant_id,
      cardId: card.id,
      fingerprintHash,
      ipHash: privacyHash(options.ip),
      userAgentHash: privacyHash(options.user_agent),
      clickedOn,
    }
  );

  if (Number(fingerprintResult?.affectedRows || 0) > 0) {
    await recordRewardEvent(pool, {
      tenant_id: card.tenant_id,
      user_id: card.user_id,
      event_type: 'share_card.clicked',
      source_id: `${card.id}:${clickedOn}`,
      idempotency_key: `${card.tenant_id}:share_card.clicked:${card.id}:${clickedOn}:${fingerprintHash}`,
      metadata: { short_code: shortCode },
      skip_referral_activation: true,
      skip_streak_update: true,
    });
  }

  return publicShareCard({ ...card, clicks: Number(card.clicks || 0) + 1 });
}

export function rewardRulesSnapshot() {
  return {
    levels: DEFAULT_LEVELS,
    insert_event_map: INSERT_EVENT_MAP,
  };
}
