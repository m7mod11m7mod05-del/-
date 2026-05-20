import { createHash, randomUUID } from 'crypto';

const ensuredPools = new WeakSet();

export const PUBLIC_REFERRAL_ATTRIBUTION_EVENTS = new Set(['impression', 'click', 'visit']);
export const REFERRAL_CONVERSION_EVENTS = new Set(['signup', 'qualified_lead', 'project_created', 'investor_interest', 'partner_interest', 'deal_created', 'deal_won']);
export const TRUSTED_REFERRAL_CONVERSION_EVENTS = new Set(REFERRAL_CONVERSION_EVENTS);
export const REWARDABLE_REFERRAL_CONVERSION_EVENTS = new Set(['qualified_lead', 'investor_interest', 'partner_interest', 'deal_won']);

export function normalizeReferralEventType(value, fallback = 'visit') {
  return String(value || fallback).trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_');
}

export function isPublicReferralAttributionEvent(value) {
  return PUBLIC_REFERRAL_ATTRIBUTION_EVENTS.has(normalizeReferralEventType(value, ''));
}

export function isTrustedReferralConversionEvent(value) {
  return TRUSTED_REFERRAL_CONVERSION_EVENTS.has(normalizeReferralEventType(value, ''));
}

const REFERRAL_POLICY_SEEDS = [
  {
    event_type: 'visit',
    referrer_points: 0,
    referred_points: 0,
    max_referrer_awards_per_day: 200,
    max_tenant_awards_per_day: 20000,
    cooldown_seconds: 30,
    fraud_window_hours: 24,
    reward_mode: 'visibility',
    metadata: { label_ar: 'زيارة موثقة', visibility_boost: 1, balance_note: 'زيارات بلا نقاط مالية لتقليل التضخم.' },
  },
  {
    event_type: 'signup',
    referrer_points: 10,
    referred_points: 5,
    max_referrer_awards_per_day: 25,
    max_tenant_awards_per_day: 5000,
    cooldown_seconds: 0,
    fraud_window_hours: 72,
    reward_mode: 'hybrid',
    metadata: { label_ar: 'تسجيل مستخدم مدعو', activation_required: true, balance_note: 'مكافأة ثنائية معتدلة لتشجيع الجودة لا الحجم فقط.' },
  },
  {
    event_type: 'qualified_lead',
    referrer_points: 15,
    referred_points: 0,
    max_referrer_awards_per_day: 15,
    max_tenant_awards_per_day: 2500,
    cooldown_seconds: 300,
    fraud_window_hours: 168,
    reward_mode: 'points',
    metadata: { label_ar: 'عميل محتمل مؤهل', qualification: ['business_email', 'project_match', 'human_review'] },
  },
  {
    event_type: 'project_created',
    referrer_points: 25,
    referred_points: 10,
    max_referrer_awards_per_day: 10,
    max_tenant_awards_per_day: 1200,
    cooldown_seconds: 0,
    fraud_window_hours: 168,
    reward_mode: 'hybrid',
    metadata: { label_ar: 'مشروع منشأ عبر إحالة', activation_required: true, visibility_boost: 20 },
  },
  {
    event_type: 'deal_won',
    referrer_points: 75,
    referred_points: 0,
    max_referrer_awards_per_day: 5,
    max_tenant_awards_per_day: 300,
    cooldown_seconds: 0,
    fraud_window_hours: 720,
    reward_mode: 'points',
    metadata: { label_ar: 'صفقة مغلقة عبر إحالة', requires_deal_id: true, manual_review: true },
  },
];

const PARTNER_CATALOG_SEEDS = [
  {
    partner_key: 'open_banking_sandbox',
    name: 'Open Banking / Financial API Sandbox',
    partner_type: 'financial_platform',
    description: 'قالب تكامل مع واجهات مالية أو مصرفية لجلب مؤشرات التمويل والتحقق من جاهزية الاستثمار.',
    capabilities: { signals: ['funding_readiness', 'transaction_health', 'credit_context'], sync: ['inbound'] },
    default_scopes: ['accounts.read', 'transactions.summary', 'funding.signals'],
  },
  {
    partner_key: 'market_data_provider',
    name: 'Market & Sector Data Provider',
    partner_type: 'data_provider',
    description: 'قالب تكامل مع مزودي بيانات السوق والقطاعات لإغناء تقييم الفرص وملاءمة المستثمرين.',
    capabilities: { signals: ['sector_growth', 'company_enrichment', 'intent_data'], sync: ['inbound', 'bidirectional'] },
    default_scopes: ['companies.enrich', 'sectors.read', 'intent.read'],
  },
  {
    partner_key: 'incubator_crm',
    name: 'Incubator / Accelerator CRM',
    partner_type: 'incubator',
    description: 'قالب ربط مع حاضنات ومسرعات أعمال لمزامنة الطلبات، الفرق، وبرامج الاحتضان.',
    capabilities: { signals: ['cohort_membership', 'mentor_match', 'program_status'], sync: ['inbound', 'outbound'] },
    default_scopes: ['startups.read', 'cohorts.read', 'applications.write'],
  },
  {
    partner_key: 'investor_relations_crm',
    name: 'Investor Relations CRM',
    partner_type: 'crm',
    description: 'قالب تكامل CRM لمتابعة حسابات المستثمرين، جهات الاتصال، نقاط اللمس والصفقات.',
    capabilities: { signals: ['engagement', 'deal_stage', 'pipeline_velocity'], sync: ['bidirectional'] },
    default_scopes: ['accounts.read', 'contacts.read', 'deals.write', 'activities.write'],
  },
];

function safeJson(value, fallback = {}) {
  if (value == null) return fallback;
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return fallback; }
}

function json(value, fallback = {}) {
  return JSON.stringify(value && typeof value === 'object' ? value : fallback);
}

function clampString(value, max = 255) {
  return String(value || '').trim().slice(0, max);
}

function normalizeEnum(value, allowed, fallback) {
  const normalized = String(value || '').trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_');
  return allowed.includes(normalized) ? normalized : fallback;
}

function stableHash(value = '') {
  return createHash('sha256').update(String(value || '')).digest('hex');
}

function publicPolicy(row) {
  return {
    ...row,
    referrer_points: Number(row.referrer_points || 0),
    referred_points: Number(row.referred_points || 0),
    max_referrer_awards_per_day: Number(row.max_referrer_awards_per_day || 0),
    max_tenant_awards_per_day: Number(row.max_tenant_awards_per_day || 0),
    cooldown_seconds: Number(row.cooldown_seconds || 0),
    fraud_window_hours: Number(row.fraud_window_hours || 0),
    enabled: Boolean(row.enabled),
    metadata: safeJson(row.metadata, {}),
  };
}

function publicCampaign(row) {
  if (!row) return null;
  return {
    ...row,
    budget_cents: Number(row.budget_cents || 0),
    metadata: safeJson(row.metadata, {}),
  };
}

function publicReferralLink(row, origin = '') {
  if (!row) return null;
  const metadata = safeJson(row.metadata, {});
  const baseUrl = buildReferralUrl(row, origin);
  return {
    ...row,
    clicks: Number(row.clicks || 0),
    conversions: Number(row.conversions || 0),
    metadata,
    share_url: baseUrl,
    share_urls: buildChannelShareUrls(baseUrl, row.share_text || metadata.share_text || ''),
  };
}

function publicPartnerIntegration(row) {
  if (!row) return null;
  return {
    ...row,
    data_scopes: safeJson(row.data_scopes, []),
    metadata: safeJson(row.metadata, {}),
  };
}

function publicAbmAccount(row) {
  if (!row) return null;
  return {
    ...row,
    fit_score: Number(row.fit_score || 0),
    intent_score: Number(row.intent_score || 0),
    engagement_score: Number(row.engagement_score || 0),
    estimated_value_cents: Number(row.estimated_value_cents || 0),
    metadata: safeJson(row.metadata, {}),
  };
}

function publicDeal(row) {
  if (!row) return null;
  return {
    ...row,
    amount_cents: Number(row.amount_cents || 0),
    probability: Number(row.probability || 0),
    metadata: safeJson(row.metadata, {}),
  };
}

function publicReferralConversionReview(row, extras = {}) {
  if (!row) return null;
  return {
    ...row,
    metadata: safeJson(row.metadata, {}),
    reward_result: safeJson(row.reward_result, null),
    idempotent_replay: Boolean(extras.idempotent_replay),
  };
}

function attributionFromQuery(query = {}) {
  return {
    source: clampString(query.utm_source || query.source || '', 128) || null,
    medium: clampString(query.utm_medium || query.medium || '', 128) || null,
    campaign: clampString(query.utm_campaign || query.campaign || '', 160) || null,
    content: clampString(query.utm_content || query.content || '', 160) || null,
    term: clampString(query.utm_term || query.term || '', 160) || null,
  };
}

function normalizeTargetPath(value = '/') {
  const raw = String(value || '/').trim();
  if (/^https?:\/\//i.test(raw)) {
    try {
      const url = new URL(raw);
      return `${url.pathname}${url.search}${url.hash}` || '/';
    } catch {
      return '/';
    }
  }
  return raw.startsWith('/') ? raw.slice(0, 1000) : `/${raw}`.slice(0, 1000);
}

export function buildReferralUrl(link, origin = '') {
  const base = String(origin || '').replace(/\/$/, '');
  const target = normalizeTargetPath(link.target_path || '/');
  const url = new URL(`${base || 'http://localhost'}${target}`);
  if (link.referral_code) url.searchParams.set('ref', link.referral_code);
  if (link.short_code) url.searchParams.set('rl', link.short_code);
  if (link.utm_source) url.searchParams.set('utm_source', link.utm_source);
  if (link.utm_medium) url.searchParams.set('utm_medium', link.utm_medium);
  if (link.utm_campaign) url.searchParams.set('utm_campaign', link.utm_campaign);
  if (link.utm_content) url.searchParams.set('utm_content', link.utm_content);
  if (link.utm_term) url.searchParams.set('utm_term', link.utm_term);
  return base ? url.toString() : `${url.pathname}${url.search}${url.hash}`;
}

export function buildChannelShareUrls(shareUrl, text = '') {
  const encodedUrl = encodeURIComponent(shareUrl || '');
  const encodedText = encodeURIComponent(text || '');
  return {
    copy_link: shareUrl,
    whatsapp: `https://wa.me/?text=${encodedText}%20${encodedUrl}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    x: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
    email: `mailto:?subject=${encodedText}&body=${encodedUrl}`,
  };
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

export async function ensureGrowthRevenueSchema(pool) {
  if (ensuredPools.has(pool)) return;

  await pool.execute(`CREATE TABLE IF NOT EXISTS growth_referral_reward_policies (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS growth_referral_campaigns (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS growth_referral_links (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS growth_referral_attribution_events (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS growth_referral_conversion_reviews (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS growth_partner_catalog (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS growth_partner_integrations (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS growth_partner_sync_runs (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS growth_abm_accounts (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS growth_abm_contacts (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS growth_abm_plays (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS growth_abm_touchpoints (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS growth_abm_deals (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  if (await tableExists(pool, 'growth_referral_links')) {
    for (const columnName of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
      if (!(await columnExists(pool, 'growth_referral_links', columnName))) {
        const size = columnName === 'utm_campaign' || columnName === 'utm_content' || columnName === 'utm_term' ? 160 : 128;
        await pool.execute(`ALTER TABLE growth_referral_links ADD COLUMN ${columnName} VARCHAR(${size}) NULL AFTER share_text`).catch(() => undefined);
      }
    }
  }

  for (const seed of REFERRAL_POLICY_SEEDS) {
    const params = {
      eventType: seed.event_type,
      referrerPoints: seed.referrer_points,
      referredPoints: seed.referred_points,
      maxReferrerAwardsPerDay: seed.max_referrer_awards_per_day,
      maxTenantAwardsPerDay: seed.max_tenant_awards_per_day,
      cooldownSeconds: seed.cooldown_seconds,
      fraudWindowHours: seed.fraud_window_hours,
      rewardMode: seed.reward_mode,
      metadata: json(seed.metadata),
    };
    const [existingPolicies] = await pool.execute('SELECT id FROM growth_referral_reward_policies WHERE tenant_id IS NULL AND event_type = :eventType LIMIT 1', params);
    if (existingPolicies[0]) {
      await pool.execute(`UPDATE growth_referral_reward_policies
        SET referrer_points = :referrerPoints, referred_points = :referredPoints, max_referrer_awards_per_day = :maxReferrerAwardsPerDay, max_tenant_awards_per_day = :maxTenantAwardsPerDay, cooldown_seconds = :cooldownSeconds, fraud_window_hours = :fraudWindowHours, reward_mode = :rewardMode, metadata = CAST(:metadata AS JSON), enabled = TRUE
        WHERE id = :id`, { ...params, id: existingPolicies[0].id });
    } else {
      await pool.execute(`INSERT INTO growth_referral_reward_policies
        (id, tenant_id, event_type, referrer_points, referred_points, max_referrer_awards_per_day, max_tenant_awards_per_day, cooldown_seconds, fraud_window_hours, reward_mode, enabled, metadata)
        VALUES (:id, NULL, :eventType, :referrerPoints, :referredPoints, :maxReferrerAwardsPerDay, :maxTenantAwardsPerDay, :cooldownSeconds, :fraudWindowHours, :rewardMode, TRUE, CAST(:metadata AS JSON))`, { ...params, id: randomUUID() });
    }
  }

  for (const seed of PARTNER_CATALOG_SEEDS) {
    await pool.execute(`INSERT INTO growth_partner_catalog (partner_key, name, partner_type, description, capabilities, default_scopes, status)
      VALUES (:partnerKey, :name, :partnerType, :description, CAST(:capabilities AS JSON), CAST(:defaultScopes AS JSON), 'active')
      ON DUPLICATE KEY UPDATE name = VALUES(name), partner_type = VALUES(partner_type), description = VALUES(description), capabilities = VALUES(capabilities), default_scopes = VALUES(default_scopes), status = 'active'`, {
      partnerKey: seed.partner_key,
      name: seed.name,
      partnerType: seed.partner_type,
      description: seed.description,
      capabilities: json(seed.capabilities),
      defaultScopes: json(seed.default_scopes, []),
    });
  }

  ensuredPools.add(pool);
}

export async function listReferralPolicies(pool, tenantId = null) {
  await ensureGrowthRevenueSchema(pool);
  const [rows] = await pool.execute(`SELECT * FROM growth_referral_reward_policies
    WHERE tenant_id IS NULL OR tenant_id = :tenantId
    ORDER BY tenant_id IS NULL DESC, event_type ASC`, { tenantId });
  const byType = new Map();
  for (const row of rows) byType.set(row.event_type, publicPolicy(row));
  return Array.from(byType.values());
}

export async function upsertReferralPolicy(pool, tenantId, payload = {}) {
  await ensureGrowthRevenueSchema(pool);
  const eventType = normalizeEnum(payload.event_type || payload.eventType, ['visit', 'signup', 'qualified_lead', 'project_created', 'deal_won'], 'signup');
  const data = {
    id: payload.id || randomUUID(),
    tenantId: tenantId || null,
    eventType,
    referrerPoints: Math.max(0, Number(payload.referrer_points ?? payload.referrerPoints ?? 0)),
    referredPoints: Math.max(0, Number(payload.referred_points ?? payload.referredPoints ?? 0)),
    maxReferrerAwardsPerDay: Math.max(1, Number(payload.max_referrer_awards_per_day ?? payload.maxReferrerAwardsPerDay ?? 20)),
    maxTenantAwardsPerDay: Math.max(1, Number(payload.max_tenant_awards_per_day ?? payload.maxTenantAwardsPerDay ?? 5000)),
    cooldownSeconds: Math.max(0, Number(payload.cooldown_seconds ?? payload.cooldownSeconds ?? 0)),
    fraudWindowHours: Math.max(0, Number(payload.fraud_window_hours ?? payload.fraudWindowHours ?? 72)),
    rewardMode: normalizeEnum(payload.reward_mode || payload.rewardMode, ['points', 'visibility', 'hybrid', 'none'], 'points'),
    enabled: payload.enabled === undefined ? true : Boolean(payload.enabled),
    metadata: json(payload.metadata || {}),
  };
  await pool.execute(`INSERT INTO growth_referral_reward_policies
    (id, tenant_id, event_type, referrer_points, referred_points, max_referrer_awards_per_day, max_tenant_awards_per_day, cooldown_seconds, fraud_window_hours, reward_mode, enabled, metadata)
    VALUES (:id, :tenantId, :eventType, :referrerPoints, :referredPoints, :maxReferrerAwardsPerDay, :maxTenantAwardsPerDay, :cooldownSeconds, :fraudWindowHours, :rewardMode, :enabled, CAST(:metadata AS JSON))
    ON DUPLICATE KEY UPDATE referrer_points = VALUES(referrer_points), referred_points = VALUES(referred_points), max_referrer_awards_per_day = VALUES(max_referrer_awards_per_day), max_tenant_awards_per_day = VALUES(max_tenant_awards_per_day), cooldown_seconds = VALUES(cooldown_seconds), fraud_window_hours = VALUES(fraud_window_hours), reward_mode = VALUES(reward_mode), enabled = VALUES(enabled), metadata = VALUES(metadata)`, data);
  const [rows] = await pool.execute('SELECT * FROM growth_referral_reward_policies WHERE tenant_id <=> :tenantId AND event_type = :eventType LIMIT 1', { tenantId: data.tenantId, eventType });
  return publicPolicy(rows[0]);
}

export async function listReferralCampaigns(pool, tenantId) {
  await ensureGrowthRevenueSchema(pool);
  const [rows] = await pool.execute('SELECT * FROM growth_referral_campaigns WHERE tenant_id = :tenantId ORDER BY created_at DESC LIMIT 300', { tenantId });
  return rows.map(publicCampaign);
}

export async function upsertReferralCampaign(pool, tenantId, payload = {}, actorUserId = null) {
  await ensureGrowthRevenueSchema(pool);
  const id = clampString(payload.id, 36) || randomUUID();
  const name = clampString(payload.name || payload.campaign_name || 'Referral campaign', 180);
  const status = normalizeEnum(payload.status, ['draft', 'active', 'paused', 'archived'], 'draft');
  const objective = normalizeEnum(payload.objective, ['awareness', 'signup', 'project_lead', 'investor_lead', 'partner_lead', 'deal'], 'signup');
  const targetPath = normalizeTargetPath(payload.target_path || payload.targetPath || '/');
  const data = {
    id,
    tenantId,
    name,
    status,
    ownerUserId: payload.owner_user_id || payload.ownerUserId || actorUserId || null,
    channel: clampString(payload.channel || '', 80) || null,
    objective,
    utmSource: clampString(payload.utm_source || payload.utmSource || 'referral', 128) || null,
    utmMedium: clampString(payload.utm_medium || payload.utmMedium || 'member_share', 128) || null,
    utmCampaign: clampString(payload.utm_campaign || payload.utmCampaign || name.toLowerCase().replace(/[^a-z0-9]+/g, '_'), 160) || null,
    utmContent: clampString(payload.utm_content || payload.utmContent || '', 160) || null,
    utmTerm: clampString(payload.utm_term || payload.utmTerm || '', 160) || null,
    targetPath,
    budgetCents: Math.max(0, Number(payload.budget_cents ?? payload.budgetCents ?? 0)),
    startsAt: payload.starts_at || payload.startsAt || null,
    endsAt: payload.ends_at || payload.endsAt || null,
    metadata: json(payload.metadata || {}),
  };
  await pool.execute(`INSERT INTO growth_referral_campaigns
    (id, tenant_id, name, status, owner_user_id, channel, objective, utm_source, utm_medium, utm_campaign, utm_content, utm_term, target_path, budget_cents, starts_at, ends_at, metadata)
    VALUES (:id, :tenantId, :name, :status, :ownerUserId, :channel, :objective, :utmSource, :utmMedium, :utmCampaign, :utmContent, :utmTerm, :targetPath, :budgetCents, :startsAt, :endsAt, CAST(:metadata AS JSON))
    ON DUPLICATE KEY UPDATE name = VALUES(name), status = VALUES(status), owner_user_id = VALUES(owner_user_id), channel = VALUES(channel), objective = VALUES(objective), utm_source = VALUES(utm_source), utm_medium = VALUES(utm_medium), utm_campaign = VALUES(utm_campaign), utm_content = VALUES(utm_content), utm_term = VALUES(utm_term), target_path = VALUES(target_path), budget_cents = VALUES(budget_cents), starts_at = VALUES(starts_at), ends_at = VALUES(ends_at), metadata = VALUES(metadata)`, data);
  const [rows] = await pool.execute('SELECT * FROM growth_referral_campaigns WHERE tenant_id = :tenantId AND id = :id LIMIT 1', { tenantId, id });
  return publicCampaign(rows[0]);
}

async function referralCampaign(pool, tenantId, campaignId) {
  if (!campaignId) return null;
  const [rows] = await pool.execute('SELECT * FROM growth_referral_campaigns WHERE tenant_id = :tenantId AND id = :campaignId LIMIT 1', { tenantId, campaignId });
  return rows[0] || null;
}

export async function createReferralLink(pool, payload = {}, origin = '') {
  await ensureGrowthRevenueSchema(pool);
  const tenantId = clampString(payload.tenant_id || payload.tenantId, 64);
  const referrerUserId = clampString(payload.referrer_user_id || payload.referrerUserId || payload.user_id || payload.userId, 64);
  const referralCode = clampString(payload.referral_code || payload.referralCode, 64).toUpperCase();
  if (!tenantId || !referrerUserId || !referralCode) throw Object.assign(new Error('tenant_id, referrer_user_id and referral_code are required'), { status: 400 });
  const campaignId = clampString(payload.campaign_id || payload.campaignId, 36) || null;
  const campaign = await referralCampaign(pool, tenantId, campaignId);
  const shortCode = clampString(payload.short_code || payload.shortCode, 64) || `rl_${stableHash(`${tenantId}:${referrerUserId}:${referralCode}:${Date.now()}:${randomUUID()}`).slice(0, 12)}`;
  const channel = normalizeEnum(payload.channel, ['copy_link', 'whatsapp', 'linkedin', 'x', 'email', 'qr_code', 'partner', 'paid_ad', 'other'], 'copy_link');
  const targetPath = normalizeTargetPath(payload.target_path || payload.targetPath || campaign?.target_path || '/');
  const shareText = clampString(payload.share_text || payload.shareText || `انضم إلى منصة الابتكار عبر رابط دعوتي`, 1000);
  const title = clampString(payload.title || campaign?.name || 'Referral link', 180);
  const data = {
    id: randomUUID(),
    tenantId,
    referrerUserId,
    campaignId: campaign?.id || campaignId,
    referralCode,
    shortCode,
    targetPath,
    channel,
    title,
    shareText,
    utmSource: clampString(payload.utm_source || payload.utmSource || campaign?.utm_source || 'referral', 128) || null,
    utmMedium: clampString(payload.utm_medium || payload.utmMedium || campaign?.utm_medium || channel, 128) || null,
    utmCampaign: clampString(payload.utm_campaign || payload.utmCampaign || campaign?.utm_campaign || campaign?.name || 'member_referral', 160) || null,
    utmContent: clampString(payload.utm_content || payload.utmContent || shortCode, 160) || null,
    utmTerm: clampString(payload.utm_term || payload.utmTerm || campaign?.utm_term || '', 160) || null,
    metadata: json({ ...(payload.metadata || {}), campaign_name: campaign?.name || null }),
  };
  await pool.execute(`INSERT INTO growth_referral_links
    (id, tenant_id, referrer_user_id, campaign_id, referral_code, short_code, target_path, channel, title, share_text, utm_source, utm_medium, utm_campaign, utm_content, utm_term, metadata)
    VALUES (:id, :tenantId, :referrerUserId, :campaignId, :referralCode, :shortCode, :targetPath, :channel, :title, :shareText, :utmSource, :utmMedium, :utmCampaign, :utmContent, :utmTerm, CAST(:metadata AS JSON))`, data);
  const [rows] = await pool.execute('SELECT * FROM growth_referral_links WHERE id = :id AND tenant_id = :tenantId LIMIT 1', { id: data.id, tenantId });
  return publicReferralLink(rows[0], origin);
}

export async function listReferralLinks(pool, tenantId, options = {}) {
  await ensureGrowthRevenueSchema(pool);
  const userId = options.userId || options.user_id || null;
  const params = { tenantId, userId };
  const where = userId ? 'tenant_id = :tenantId AND referrer_user_id = :userId' : 'tenant_id = :tenantId';
  const [rows] = await pool.execute(`SELECT * FROM growth_referral_links WHERE ${where} ORDER BY created_at DESC LIMIT 300`, params);
  return rows.map((row) => publicReferralLink(row, options.origin || ''));
}

export async function resolveReferralLink(pool, tenantId, shortCode = '') {
  await ensureGrowthRevenueSchema(pool);
  const [rows] = await pool.execute('SELECT * FROM growth_referral_links WHERE tenant_id = :tenantId AND short_code = :shortCode LIMIT 1', { tenantId, shortCode: clampString(shortCode, 64) });
  return rows[0] || null;
}

export async function recordReferralAttribution(pool, payload = {}) {
  await ensureGrowthRevenueSchema(pool);
  const tenantId = clampString(payload.tenant_id || payload.tenantId, 64);
  if (!tenantId) throw Object.assign(new Error('tenant_id is required'), { status: 400 });
  const eventType = normalizeEnum(payload.event_type || payload.eventType, ['impression', 'click', 'visit', 'signup', 'qualified_lead', 'project_created', 'investor_interest', 'partner_interest', 'deal_created', 'deal_won'], 'visit');
  let link = payload.referralLink || null;
  if (!link && (payload.short_code || payload.shortCode)) link = await resolveReferralLink(pool, tenantId, payload.short_code || payload.shortCode);
  const fromQuery = attributionFromQuery(payload.query || payload || {});
  const campaignId = clampString(payload.campaign_id || payload.campaignId || link?.campaign_id || '', 36) || null;
  const id = payload.id || randomUUID();
  const referrerUserId = clampString(payload.referrer_user_id || payload.referrerUserId || link?.referrer_user_id || '', 64) || null;
  const data = {
    id,
    tenantId,
    eventType,
    campaignId,
    referralLinkId: link?.id || clampString(payload.referral_link_id || payload.referralLinkId || '', 36) || null,
    referrerUserId,
    referredUserId: clampString(payload.referred_user_id || payload.referredUserId || payload.user_id || payload.userId || '', 64) || null,
    visitorId: clampString(payload.visitor_id || payload.visitorId || '', 128) || null,
    projectId: clampString(payload.project_id || payload.projectId || '', 64) || null,
    path: clampString(payload.path || '', 1000) || null,
    source: clampString(payload.source || payload.utm_source || fromQuery.source || link?.utm_source || '', 128) || null,
    medium: clampString(payload.medium || payload.utm_medium || fromQuery.medium || link?.utm_medium || '', 128) || null,
    campaign: clampString(payload.campaign || payload.utm_campaign || fromQuery.campaign || link?.utm_campaign || '', 160) || null,
    content: clampString(payload.content || payload.utm_content || fromQuery.content || link?.utm_content || '', 160) || null,
    term: clampString(payload.term || payload.utm_term || fromQuery.term || link?.utm_term || '', 160) || null,
    ipHash: payload.ip ? stableHash(payload.ip) : (payload.ip_hash || null),
    userAgentHash: payload.user_agent ? stableHash(payload.user_agent) : (payload.user_agent_hash || null),
    metadata: json(payload.metadata || {}),
  };
  await pool.execute(`INSERT INTO growth_referral_attribution_events
    (id, tenant_id, event_type, campaign_id, referral_link_id, referrer_user_id, referred_user_id, visitor_id, project_id, path, source, medium, campaign, content, term, ip_hash, user_agent_hash, metadata)
    VALUES (:id, :tenantId, :eventType, :campaignId, :referralLinkId, :referrerUserId, :referredUserId, :visitorId, :projectId, :path, :source, :medium, :campaign, :content, :term, :ipHash, :userAgentHash, CAST(:metadata AS JSON))`, data);
  if (link?.id) {
    if (['click', 'visit'].includes(eventType)) {
      await pool.execute('UPDATE growth_referral_links SET clicks = clicks + 1, last_clicked_at = UTC_TIMESTAMP() WHERE id = :id AND tenant_id = :tenantId', { id: link.id, tenantId }).catch(() => undefined);
    }
    if (REFERRAL_CONVERSION_EVENTS.has(eventType)) {
      await pool.execute('UPDATE growth_referral_links SET conversions = conversions + 1 WHERE id = :id AND tenant_id = :tenantId', { id: link.id, tenantId }).catch(() => undefined);
    }
  }
  const [rows] = await pool.execute('SELECT * FROM growth_referral_attribution_events WHERE id = :id AND tenant_id = :tenantId LIMIT 1', { id, tenantId });
  return { ...rows[0], metadata: safeJson(rows[0]?.metadata, {}) };
}


function normalizeTrustedConversionEvent(value) {
  const eventType = normalizeReferralEventType(value, '');
  if (!TRUSTED_REFERRAL_CONVERSION_EVENTS.has(eventType)) {
    throw Object.assign(new Error('Invalid trusted referral conversion event'), { status: 400, event_type: eventType || null });
  }
  return eventType;
}

function rewardSummaryForStorage(reward) {
  if (!reward) return { skipped: true, reason: 'no_reward_rule_for_event' };
  return {
    accepted: Boolean(reward.accepted),
    duplicate: Boolean(reward.duplicate),
    status: reward.status || reward.event?.status || null,
    reason: reward.reason || reward.event?.reason || null,
    reward_event_id: reward.event?.id || null,
    points: Number(reward.event?.points || 0),
  };
}

export function buildReferralConversionIdempotencyKey(payload = {}) {
  const explicit = clampString(payload.idempotency_key || payload.idempotencyKey || payload.external_event_id || payload.externalEventId || '', 220);
  if (explicit) return explicit;
  const eventType = normalizeReferralEventType(payload.event_type || payload.eventType, '');
  const source = clampString(payload.external_source || payload.externalSource || payload.source_system || payload.sourceSystem || payload.source || '', 80);
  const sourceId = clampString(payload.external_source_id || payload.externalSourceId || payload.source_id || payload.sourceId || payload.deal_id || payload.dealId || payload.lead_id || payload.leadId || payload.project_id || payload.projectId || '', 120);
  if (eventType && source && sourceId) return `${source}:${eventType}:${sourceId}`.slice(0, 220);
  return '';
}

async function getRawReferralConversionReview(pool, tenantId, conversionId) {
  const [rows] = await pool.execute('SELECT * FROM growth_referral_conversion_reviews WHERE tenant_id = :tenantId AND id = :conversionId LIMIT 1', { tenantId, conversionId });
  return rows[0] || null;
}

async function getRawReferralConversionReviewByKey(pool, tenantId, idempotencyKey) {
  const [rows] = await pool.execute('SELECT * FROM growth_referral_conversion_reviews WHERE tenant_id = :tenantId AND idempotency_key = :idempotencyKey LIMIT 1', { tenantId, idempotencyKey });
  return rows[0] || null;
}

export async function recordTrustedReferralConversionRequest(pool, payload = {}, actor = {}) {
  await ensureGrowthRevenueSchema(pool);
  const tenantId = clampString(payload.tenant_id || payload.tenantId, 64);
  if (!tenantId) throw Object.assign(new Error('tenant_id is required'), { status: 400 });
  const eventType = normalizeTrustedConversionEvent(payload.event_type || payload.eventType);
  const idempotencyKey = buildReferralConversionIdempotencyKey(payload);
  if (!idempotencyKey) throw Object.assign(new Error('idempotency_key is required for trusted referral conversions'), { status: 400 });
  const referrerUserId = clampString(payload.referrer_user_id || payload.referrerUserId, 64);
  if (!referrerUserId) throw Object.assign(new Error('referrer_user_id is required for trusted referral conversions'), { status: 400 });

  const existing = await getRawReferralConversionReviewByKey(pool, tenantId, idempotencyKey);
  if (existing) return { review: publicReferralConversionReview(existing, { idempotent_replay: true }), idempotent_replay: true, created: false };

  const fromQuery = attributionFromQuery(payload.query || payload || {});
  let link = payload.referralLink || null;
  if (!link && (payload.short_code || payload.shortCode)) link = await resolveReferralLink(pool, tenantId, payload.short_code || payload.shortCode);
  const data = {
    id: clampString(payload.id, 36) || randomUUID(),
    tenantId,
    idempotencyKey,
    eventType,
    campaignId: clampString(payload.campaign_id || payload.campaignId || link?.campaign_id || '', 36) || null,
    referralLinkId: link?.id || clampString(payload.referral_link_id || payload.referralLinkId || '', 36) || null,
    referrerUserId,
    referredUserId: clampString(payload.referred_user_id || payload.referredUserId || payload.user_id || payload.userId || '', 64) || null,
    visitorId: clampString(payload.visitor_id || payload.visitorId || '', 128) || null,
    projectId: clampString(payload.project_id || payload.projectId || '', 64) || null,
    path: clampString(payload.path || '', 1000) || null,
    source: clampString(payload.source || payload.utm_source || fromQuery.source || link?.utm_source || '', 128) || null,
    medium: clampString(payload.medium || payload.utm_medium || fromQuery.medium || link?.utm_medium || '', 128) || null,
    campaign: clampString(payload.campaign || payload.utm_campaign || fromQuery.campaign || link?.utm_campaign || '', 160) || null,
    content: clampString(payload.content || payload.utm_content || fromQuery.content || link?.utm_content || '', 160) || null,
    term: clampString(payload.term || payload.utm_term || fromQuery.term || link?.utm_term || '', 160) || null,
    ipHash: payload.ip ? stableHash(payload.ip) : (payload.ip_hash || null),
    userAgentHash: payload.user_agent ? stableHash(payload.user_agent) : (payload.user_agent_hash || null),
    externalSource: clampString(payload.external_source || payload.externalSource || payload.source_system || payload.sourceSystem || '', 128) || null,
    externalSourceId: clampString(payload.external_source_id || payload.externalSourceId || payload.source_id || payload.sourceId || payload.deal_id || payload.dealId || payload.lead_id || payload.leadId || '', 160) || null,
    requestedByUserId: actor.requested_by_user_id || actor.user_id || payload.requested_by_user_id || payload.requestedByUserId || null,
    serviceActor: clampString(actor.service_actor || actor.serviceActor || payload.service_actor || payload.serviceActor || '', 128) || null,
    metadata: json({ ...(payload.metadata || {}), trust_level: actor.service_actor ? 'internal_service_key' : 'authenticated_growth_manager', created_review_status: 'pending_review' }),
  };

  try {
    await pool.execute(`INSERT INTO growth_referral_conversion_reviews
      (id, tenant_id, idempotency_key, event_type, status, campaign_id, referral_link_id, referrer_user_id, referred_user_id, visitor_id, project_id, path, source, medium, campaign, content, term, ip_hash, user_agent_hash, external_source, external_source_id, requested_by_user_id, service_actor, metadata)
      VALUES (:id, :tenantId, :idempotencyKey, :eventType, 'pending_review', :campaignId, :referralLinkId, :referrerUserId, :referredUserId, :visitorId, :projectId, :path, :source, :medium, :campaign, :content, :term, :ipHash, :userAgentHash, :externalSource, :externalSourceId, :requestedByUserId, :serviceActor, CAST(:metadata AS JSON))`, data);
  } catch (error) {
    if (error.code !== 'ER_DUP_ENTRY') throw error;
    const duplicate = await getRawReferralConversionReviewByKey(pool, tenantId, idempotencyKey);
    return { review: publicReferralConversionReview(duplicate, { idempotent_replay: true }), idempotent_replay: true, created: false };
  }

  const review = await getRawReferralConversionReview(pool, tenantId, data.id);
  return { review: publicReferralConversionReview(review), idempotent_replay: false, created: true };
}

export async function listReferralConversionReviews(pool, tenantId, options = {}) {
  await ensureGrowthRevenueSchema(pool);
  const status = clampString(options.status || '', 32);
  const params = { tenantId, status };
  const whereStatus = status ? 'AND status = :status' : '';
  const [rows] = await pool.execute(`SELECT * FROM growth_referral_conversion_reviews WHERE tenant_id = :tenantId ${whereStatus} ORDER BY created_at DESC LIMIT 300`, params);
  return rows.map((row) => publicReferralConversionReview(row));
}

export async function getReferralConversionReview(pool, tenantId, conversionId) {
  await ensureGrowthRevenueSchema(pool);
  const row = await getRawReferralConversionReview(pool, tenantId, conversionId);
  return publicReferralConversionReview(row);
}

export async function approveReferralConversionReview(pool, tenantId, conversionId, actorUserId = null, metadata = {}) {
  await ensureGrowthRevenueSchema(pool);
  const review = await getRawReferralConversionReview(pool, tenantId, conversionId);
  if (!review) throw Object.assign(new Error('Referral conversion review not found'), { status: 404 });
  if (review.status === 'rejected') throw Object.assign(new Error('Rejected referral conversion cannot be approved'), { status: 409 });

  let event = null;
  if (review.attribution_event_id) {
    const [eventRows] = await pool.execute('SELECT * FROM growth_referral_attribution_events WHERE tenant_id = :tenantId AND id = :eventId LIMIT 1', { tenantId, eventId: review.attribution_event_id });
    event = eventRows[0] ? { ...eventRows[0], metadata: safeJson(eventRows[0].metadata, {}) } : null;
  }
  if (!event) {
    event = await recordReferralAttribution(pool, {
      id: randomUUID(),
      tenant_id: tenantId,
      event_type: review.event_type,
      campaign_id: review.campaign_id,
      referral_link_id: review.referral_link_id,
      referrer_user_id: review.referrer_user_id,
      referred_user_id: review.referred_user_id,
      visitor_id: review.visitor_id,
      project_id: review.project_id,
      path: review.path,
      source: review.source,
      medium: review.medium,
      campaign: review.campaign,
      content: review.content,
      term: review.term,
      ip_hash: review.ip_hash,
      user_agent_hash: review.user_agent_hash,
      metadata: { ...safeJson(review.metadata, {}), ...metadata, conversion_review_id: review.id, review_status: 'approved', approved_by_user_id: actorUserId || null, approved_at: new Date().toISOString() },
    });
  }

  await pool.execute(`UPDATE growth_referral_conversion_reviews
    SET status = 'approved', attribution_event_id = :eventId, approved_by_user_id = :actorUserId, reviewed_at = COALESCE(reviewed_at, UTC_TIMESTAMP()), metadata = CAST(:metadata AS JSON)
    WHERE tenant_id = :tenantId AND id = :conversionId`, {
    tenantId,
    conversionId,
    eventId: event.id,
    actorUserId: actorUserId || null,
    metadata: json({ ...safeJson(review.metadata, {}), ...metadata, review_status: 'approved', approved_by_user_id: actorUserId || null }),
  });
  const updated = await getRawReferralConversionReview(pool, tenantId, conversionId);
  return { review: publicReferralConversionReview(updated), attribution_event: event };
}

export async function rejectReferralConversionReview(pool, tenantId, conversionId, actorUserId = null, reason = '') {
  await ensureGrowthRevenueSchema(pool);
  const review = await getRawReferralConversionReview(pool, tenantId, conversionId);
  if (!review) throw Object.assign(new Error('Referral conversion review not found'), { status: 404 });
  if (['approved', 'rewarded', 'reward_failed'].includes(review.status)) throw Object.assign(new Error('Reviewed referral conversion cannot be rejected'), { status: 409 });
  await pool.execute(`UPDATE growth_referral_conversion_reviews
    SET status = 'rejected', approved_by_user_id = :actorUserId, rejection_reason = :reason, reviewed_at = UTC_TIMESTAMP(), metadata = CAST(:metadata AS JSON)
    WHERE tenant_id = :tenantId AND id = :conversionId`, {
    tenantId,
    conversionId,
    actorUserId: actorUserId || null,
    reason: clampString(reason, 255) || null,
    metadata: json({ ...safeJson(review.metadata, {}), review_status: 'rejected', rejected_by_user_id: actorUserId || null }),
  });
  const updated = await getRawReferralConversionReview(pool, tenantId, conversionId);
  return publicReferralConversionReview(updated);
}

export async function markReferralConversionRewardResult(pool, tenantId, conversionId, reward = null) {
  await ensureGrowthRevenueSchema(pool);
  const summary = rewardSummaryForStorage(reward);
  const status = reward ? (reward.accepted ? 'rewarded' : 'reward_failed') : 'approved';
  await pool.execute(`UPDATE growth_referral_conversion_reviews
    SET status = :status, reward_event_id = :rewardEventId, reward_result = CAST(:rewardResult AS JSON)
    WHERE tenant_id = :tenantId AND id = :conversionId`, {
    tenantId,
    conversionId,
    status,
    rewardEventId: summary.reward_event_id || null,
    rewardResult: json(summary),
  });
  const updated = await getRawReferralConversionReview(pool, tenantId, conversionId);
  return publicReferralConversionReview(updated);
}

export async function getReferralSummary(pool, tenantId, userId = null, origin = '') {
  await ensureGrowthRevenueSchema(pool);
  const params = { tenantId, userId };
  const userFilter = userId ? 'AND referrer_user_id = :userId' : '';
  const [eventRows] = await pool.execute(`SELECT event_type, COUNT(*) AS count FROM growth_referral_attribution_events WHERE tenant_id = :tenantId ${userFilter} GROUP BY event_type`, params);
  const [campaignRows] = await pool.execute(`SELECT campaign_id, campaign, COUNT(*) AS events, SUM(event_type IN ('signup','qualified_lead','project_created','investor_interest','partner_interest','deal_created','deal_won')) AS conversions
    FROM growth_referral_attribution_events WHERE tenant_id = :tenantId ${userFilter} GROUP BY campaign_id, campaign ORDER BY events DESC LIMIT 20`, params);
  const links = await listReferralLinks(pool, tenantId, { userId, origin });
  const totals = eventRows.reduce((acc, row) => {
    acc[row.event_type] = Number(row.count || 0);
    return acc;
  }, {});
  totals.conversions = ['signup', 'qualified_lead', 'project_created', 'investor_interest', 'partner_interest', 'deal_created', 'deal_won'].reduce((sum, key) => sum + Number(totals[key] || 0), 0);
  return {
    totals,
    policies: await listReferralPolicies(pool, tenantId),
    campaigns: campaignRows.map((row) => ({ ...row, events: Number(row.events || 0), conversions: Number(row.conversions || 0) })),
    links,
  };
}

export async function listPartnerCatalog(pool) {
  await ensureGrowthRevenueSchema(pool);
  const [rows] = await pool.execute('SELECT * FROM growth_partner_catalog WHERE status <> \'deprecated\' ORDER BY partner_type ASC, name ASC');
  return rows.map((row) => ({ ...row, capabilities: safeJson(row.capabilities, {}), default_scopes: safeJson(row.default_scopes, []) }));
}

export async function listPartnerIntegrations(pool, tenantId) {
  await ensureGrowthRevenueSchema(pool);
  const [rows] = await pool.execute('SELECT * FROM growth_partner_integrations WHERE tenant_id = :tenantId ORDER BY updated_at DESC LIMIT 300', { tenantId });
  return rows.map(publicPartnerIntegration);
}

export async function upsertPartnerIntegration(pool, tenantId, payload = {}, actorUserId = null) {
  await ensureGrowthRevenueSchema(pool);
  const id = clampString(payload.id, 36) || randomUUID();
  const partnerType = normalizeEnum(payload.partner_type || payload.partnerType, ['financial_platform', 'data_provider', 'incubator', 'accelerator', 'crm', 'analytics', 'open_banking', 'other'], 'other');
  const status = normalizeEnum(payload.integration_status || payload.status, ['planned', 'sandbox', 'active', 'paused', 'retired'], 'planned');
  const data = {
    id,
    tenantId,
    partnerKey: clampString(payload.partner_key || payload.partnerKey || '', 96) || null,
    partnerName: clampString(payload.partner_name || payload.partnerName || payload.name || 'Partner integration', 180),
    partnerType,
    integrationStatus: status,
    authType: normalizeEnum(payload.auth_type || payload.authType, ['none', 'api_key', 'oauth2', 'saml', 'service_account', 'webhook'], 'none'),
    apiBaseUrl: clampString(payload.api_base_url || payload.apiBaseUrl || '', 1000) || null,
    syncDirection: normalizeEnum(payload.sync_direction || payload.syncDirection, ['inbound', 'outbound', 'bidirectional'], 'inbound'),
    dataScopes: json(payload.data_scopes || payload.dataScopes || []),
    sectorFocus: clampString(payload.sector_focus || payload.sectorFocus || '', 160) || null,
    ownerUserId: payload.owner_user_id || payload.ownerUserId || actorUserId || null,
    syncHealth: normalizeEnum(payload.sync_health || payload.syncHealth, ['unknown', 'healthy', 'degraded', 'failing'], 'unknown'),
    notes: clampString(payload.notes || '', 4000) || null,
    metadata: json(payload.metadata || {}),
  };
  await pool.execute(`INSERT INTO growth_partner_integrations
    (id, tenant_id, partner_key, partner_name, partner_type, integration_status, auth_type, api_base_url, sync_direction, data_scopes, sector_focus, owner_user_id, sync_health, notes, metadata)
    VALUES (:id, :tenantId, :partnerKey, :partnerName, :partnerType, :integrationStatus, :authType, :apiBaseUrl, :syncDirection, CAST(:dataScopes AS JSON), :sectorFocus, :ownerUserId, :syncHealth, :notes, CAST(:metadata AS JSON))
    ON DUPLICATE KEY UPDATE partner_key = VALUES(partner_key), partner_name = VALUES(partner_name), partner_type = VALUES(partner_type), integration_status = VALUES(integration_status), auth_type = VALUES(auth_type), api_base_url = VALUES(api_base_url), sync_direction = VALUES(sync_direction), data_scopes = VALUES(data_scopes), sector_focus = VALUES(sector_focus), owner_user_id = VALUES(owner_user_id), sync_health = VALUES(sync_health), notes = VALUES(notes), metadata = VALUES(metadata)`, data);
  const [rows] = await pool.execute('SELECT * FROM growth_partner_integrations WHERE tenant_id = :tenantId AND id = :id LIMIT 1', { tenantId, id });
  return publicPartnerIntegration(rows[0]);
}

export async function createPartnerSyncRun(pool, tenantId, integrationId, payload = {}) {
  await ensureGrowthRevenueSchema(pool);
  const id = payload.id || randomUUID();
  const status = normalizeEnum(payload.status, ['queued', 'running', 'success', 'partial', 'failed'], 'queued');
  await pool.execute(`INSERT INTO growth_partner_sync_runs (id, tenant_id, integration_id, status, finished_at, records_in, records_out, error_message, metadata)
    VALUES (:id, :tenantId, :integrationId, :status, :finishedAt, :recordsIn, :recordsOut, :errorMessage, CAST(:metadata AS JSON))`, {
    id,
    tenantId,
    integrationId,
    status,
    finishedAt: payload.finished_at || payload.finishedAt || (['success', 'partial', 'failed'].includes(status) ? new Date() : null),
    recordsIn: Math.max(0, Number(payload.records_in ?? payload.recordsIn ?? 0)),
    recordsOut: Math.max(0, Number(payload.records_out ?? payload.recordsOut ?? 0)),
    errorMessage: clampString(payload.error_message || payload.errorMessage || '', 4000) || null,
    metadata: json(payload.metadata || {}),
  });
  await pool.execute(`UPDATE growth_partner_integrations SET last_sync_at = UTC_TIMESTAMP(), sync_health = CASE WHEN :status IN ('success','partial') THEN 'healthy' WHEN :status = 'failed' THEN 'failing' ELSE sync_health END WHERE tenant_id = :tenantId AND id = :integrationId`, { tenantId, integrationId, status }).catch(() => undefined);
  const [rows] = await pool.execute('SELECT * FROM growth_partner_sync_runs WHERE tenant_id = :tenantId AND id = :id LIMIT 1', { tenantId, id });
  return { ...rows[0], records_in: Number(rows[0]?.records_in || 0), records_out: Number(rows[0]?.records_out || 0), metadata: safeJson(rows[0]?.metadata, {}) };
}

export async function listAbmAccounts(pool, tenantId) {
  await ensureGrowthRevenueSchema(pool);
  const [rows] = await pool.execute('SELECT * FROM growth_abm_accounts WHERE tenant_id = :tenantId ORDER BY FIELD(priority, \'strategic\', \'high\', \'medium\', \'low\'), updated_at DESC LIMIT 300', { tenantId });
  return rows.map(publicAbmAccount);
}

export async function upsertAbmAccount(pool, tenantId, payload = {}, actorUserId = null) {
  await ensureGrowthRevenueSchema(pool);
  const id = clampString(payload.id, 36) || randomUUID();
  const accountType = normalizeEnum(payload.account_type || payload.accountType, ['investor', 'corporate', 'government', 'incubator', 'financial_partner', 'strategic_partner'], 'investor');
  const stage = normalizeEnum(payload.stage, ['identified', 'targeted', 'engaged', 'qualified', 'proposal', 'negotiation', 'won', 'lost'], 'identified');
  const priority = normalizeEnum(payload.priority, ['low', 'medium', 'high', 'strategic'], 'medium');
  const data = {
    id,
    tenantId,
    accountName: clampString(payload.account_name || payload.accountName || payload.name || 'ABM account', 180),
    accountType,
    domain: clampString(payload.domain || '', 180) || null,
    sector: clampString(payload.sector || '', 120) || null,
    geography: clampString(payload.geography || '', 120) || null,
    stage,
    priority,
    ownerUserId: payload.owner_user_id || payload.ownerUserId || actorUserId || null,
    fitScore: Math.min(100, Math.max(0, Number(payload.fit_score ?? payload.fitScore ?? 0))),
    intentScore: Math.min(100, Math.max(0, Number(payload.intent_score ?? payload.intentScore ?? 0))),
    engagementScore: Math.min(100, Math.max(0, Number(payload.engagement_score ?? payload.engagementScore ?? 0))),
    estimatedValueCents: Math.max(0, Number(payload.estimated_value_cents ?? payload.estimatedValueCents ?? 0)),
    nextAction: clampString(payload.next_action || payload.nextAction || '', 255) || null,
    nextActionAt: payload.next_action_at || payload.nextActionAt || null,
    source: clampString(payload.source || 'manual', 120) || null,
    metadata: json(payload.metadata || {}),
  };
  await pool.execute(`INSERT INTO growth_abm_accounts
    (id, tenant_id, account_name, account_type, domain, sector, geography, stage, priority, owner_user_id, fit_score, intent_score, engagement_score, estimated_value_cents, next_action, next_action_at, source, metadata)
    VALUES (:id, :tenantId, :accountName, :accountType, :domain, :sector, :geography, :stage, :priority, :ownerUserId, :fitScore, :intentScore, :engagementScore, :estimatedValueCents, :nextAction, :nextActionAt, :source, CAST(:metadata AS JSON))
    ON DUPLICATE KEY UPDATE account_name = VALUES(account_name), account_type = VALUES(account_type), domain = VALUES(domain), sector = VALUES(sector), geography = VALUES(geography), stage = VALUES(stage), priority = VALUES(priority), owner_user_id = VALUES(owner_user_id), fit_score = VALUES(fit_score), intent_score = VALUES(intent_score), engagement_score = VALUES(engagement_score), estimated_value_cents = VALUES(estimated_value_cents), next_action = VALUES(next_action), next_action_at = VALUES(next_action_at), source = VALUES(source), metadata = VALUES(metadata)`, data);
  const [rows] = await pool.execute('SELECT * FROM growth_abm_accounts WHERE tenant_id = :tenantId AND id = :id LIMIT 1', { tenantId, id });
  return publicAbmAccount(rows[0]);
}

export async function createAbmContact(pool, tenantId, payload = {}) {
  await ensureGrowthRevenueSchema(pool);
  const id = payload.id || randomUUID();
  await pool.execute(`INSERT INTO growth_abm_contacts
    (id, tenant_id, account_id, name, title, email, phone, linkedin_url, role_in_buying_committee, consent_status, metadata)
    VALUES (:id, :tenantId, :accountId, :name, :title, :email, :phone, :linkedinUrl, :roleInBuyingCommittee, :consentStatus, CAST(:metadata AS JSON))`, {
    id,
    tenantId,
    accountId: clampString(payload.account_id || payload.accountId, 36),
    name: clampString(payload.name || 'Contact', 180),
    title: clampString(payload.title || '', 180) || null,
    email: clampString(payload.email || '', 255).toLowerCase() || null,
    phone: clampString(payload.phone || '', 80) || null,
    linkedinUrl: clampString(payload.linkedin_url || payload.linkedinUrl || '', 1000) || null,
    roleInBuyingCommittee: normalizeEnum(payload.role_in_buying_committee || payload.roleInBuyingCommittee, ['champion', 'decision_maker', 'influencer', 'technical', 'finance', 'legal', 'other'], 'other'),
    consentStatus: normalizeEnum(payload.consent_status || payload.consentStatus, ['unknown', 'opted_in', 'legitimate_interest', 'opted_out'], 'unknown'),
    metadata: json(payload.metadata || {}),
  });
  const [rows] = await pool.execute('SELECT * FROM growth_abm_contacts WHERE tenant_id = :tenantId AND id = :id LIMIT 1', { tenantId, id });
  return { ...rows[0], metadata: safeJson(rows[0]?.metadata, {}) };
}

export async function createAbmTouchpoint(pool, tenantId, payload = {}) {
  await ensureGrowthRevenueSchema(pool);
  const id = payload.id || randomUUID();
  const accountId = clampString(payload.account_id || payload.accountId, 36);
  const outcome = normalizeEnum(payload.outcome, ['sent', 'opened', 'clicked', 'replied', 'meeting_booked', 'qualified', 'no_response', 'negative', 'converted'], 'sent');
  await pool.execute(`INSERT INTO growth_abm_touchpoints
    (id, tenant_id, account_id, contact_id, play_id, channel, direction, subject, outcome, occurred_at, metadata)
    VALUES (:id, :tenantId, :accountId, :contactId, :playId, :channel, :direction, :subject, :outcome, :occurredAt, CAST(:metadata AS JSON))`, {
    id,
    tenantId,
    accountId,
    contactId: clampString(payload.contact_id || payload.contactId || '', 36) || null,
    playId: clampString(payload.play_id || payload.playId || '', 36) || null,
    channel: normalizeEnum(payload.channel, ['email', 'linkedin', 'event', 'call', 'meeting', 'webinar', 'referral', 'partner_intro', 'ad', 'other'], 'email'),
    direction: normalizeEnum(payload.direction, ['outbound', 'inbound'], 'outbound'),
    subject: clampString(payload.subject || '', 255) || null,
    outcome,
    occurredAt: payload.occurred_at || payload.occurredAt || new Date(),
    metadata: json(payload.metadata || {}),
  });
  const scoreDelta = ['replied', 'meeting_booked', 'qualified', 'converted'].includes(outcome) ? 15 : ['opened', 'clicked'].includes(outcome) ? 5 : 1;
  await pool.execute('UPDATE growth_abm_accounts SET engagement_score = LEAST(100, engagement_score + :scoreDelta), stage = CASE WHEN :outcome IN (\'meeting_booked\',\'qualified\') AND stage IN (\'identified\',\'targeted\',\'engaged\') THEN \'qualified\' WHEN :outcome = \'converted\' THEN \'won\' ELSE stage END WHERE tenant_id = :tenantId AND id = :accountId', { tenantId, accountId, scoreDelta, outcome }).catch(() => undefined);
  const [rows] = await pool.execute('SELECT * FROM growth_abm_touchpoints WHERE tenant_id = :tenantId AND id = :id LIMIT 1', { tenantId, id });
  return { ...rows[0], metadata: safeJson(rows[0]?.metadata, {}) };
}

export async function upsertAbmDeal(pool, tenantId, payload = {}) {
  await ensureGrowthRevenueSchema(pool);
  const id = clampString(payload.id, 36) || randomUUID();
  const stage = normalizeEnum(payload.stage, ['discovery', 'qualified', 'proposal', 'negotiation', 'won', 'lost'], 'discovery');
  const data = {
    id,
    tenantId,
    accountId: clampString(payload.account_id || payload.accountId, 36),
    contactId: clampString(payload.contact_id || payload.contactId || '', 36) || null,
    dealName: clampString(payload.deal_name || payload.dealName || payload.name || 'ABM deal', 180),
    dealType: normalizeEnum(payload.deal_type || payload.dealType, ['investment', 'partnership', 'pilot', 'subscription', 'data_integration', 'incubator_program', 'other'], 'partnership'),
    stage,
    amountCents: Math.max(0, Number(payload.amount_cents ?? payload.amountCents ?? 0)),
    currency: clampString(payload.currency || 'USD', 3).toUpperCase() || 'USD',
    probability: Math.min(100, Math.max(0, Number(payload.probability ?? 10))),
    expectedCloseDate: payload.expected_close_date || payload.expectedCloseDate || null,
    wonAt: payload.won_at || payload.wonAt || (stage === 'won' ? new Date() : null),
    lostReason: clampString(payload.lost_reason || payload.lostReason || '', 255) || null,
    metadata: json(payload.metadata || {}),
  };
  await pool.execute(`INSERT INTO growth_abm_deals
    (id, tenant_id, account_id, contact_id, deal_name, deal_type, stage, amount_cents, currency, probability, expected_close_date, won_at, lost_reason, metadata)
    VALUES (:id, :tenantId, :accountId, :contactId, :dealName, :dealType, :stage, :amountCents, :currency, :probability, :expectedCloseDate, :wonAt, :lostReason, CAST(:metadata AS JSON))
    ON DUPLICATE KEY UPDATE account_id = VALUES(account_id), contact_id = VALUES(contact_id), deal_name = VALUES(deal_name), deal_type = VALUES(deal_type), stage = VALUES(stage), amount_cents = VALUES(amount_cents), currency = VALUES(currency), probability = VALUES(probability), expected_close_date = VALUES(expected_close_date), won_at = VALUES(won_at), lost_reason = VALUES(lost_reason), metadata = VALUES(metadata)`, data);
  if (data.accountId) {
    await pool.execute('UPDATE growth_abm_accounts SET stage = CASE WHEN :stage = \'won\' THEN \'won\' WHEN :stage = \'lost\' THEN \'lost\' WHEN stage IN (\'identified\',\'targeted\',\'engaged\',\'qualified\') AND :stage IN (\'proposal\',\'negotiation\') THEN \'proposal\' ELSE stage END, estimated_value_cents = GREATEST(estimated_value_cents, :amountCents) WHERE tenant_id = :tenantId AND id = :accountId', { tenantId, accountId: data.accountId, stage, amountCents: data.amountCents }).catch(() => undefined);
  }
  const [rows] = await pool.execute('SELECT * FROM growth_abm_deals WHERE tenant_id = :tenantId AND id = :id LIMIT 1', { tenantId, id });
  return publicDeal(rows[0]);
}

export async function getAbmDashboard(pool, tenantId) {
  await ensureGrowthRevenueSchema(pool);
  const [stageRows] = await pool.execute('SELECT stage, COUNT(*) AS count, COALESCE(SUM(estimated_value_cents), 0) AS value_cents FROM growth_abm_accounts WHERE tenant_id = :tenantId GROUP BY stage', { tenantId });
  const [typeRows] = await pool.execute('SELECT account_type, COUNT(*) AS count FROM growth_abm_accounts WHERE tenant_id = :tenantId GROUP BY account_type', { tenantId });
  const [dealRows] = await pool.execute('SELECT stage, COUNT(*) AS count, COALESCE(SUM(amount_cents), 0) AS amount_cents FROM growth_abm_deals WHERE tenant_id = :tenantId GROUP BY stage', { tenantId });
  const [touchRows] = await pool.execute('SELECT outcome, COUNT(*) AS count FROM growth_abm_touchpoints WHERE tenant_id = :tenantId AND occurred_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 DAY) GROUP BY outcome', { tenantId });
  const accounts = await listAbmAccounts(pool, tenantId);
  const [deals] = await pool.execute('SELECT * FROM growth_abm_deals WHERE tenant_id = :tenantId ORDER BY updated_at DESC LIMIT 100', { tenantId });
  return {
    accounts,
    deals: deals.map(publicDeal),
    by_stage: stageRows.map((row) => ({ ...row, count: Number(row.count || 0), value_cents: Number(row.value_cents || 0) })),
    by_type: typeRows.map((row) => ({ ...row, count: Number(row.count || 0) })),
    deals_by_stage: dealRows.map((row) => ({ ...row, count: Number(row.count || 0), amount_cents: Number(row.amount_cents || 0) })),
    touchpoints_30d: touchRows.map((row) => ({ ...row, count: Number(row.count || 0) })),
  };
}

export async function getGrowthOverview(pool, tenantId, origin = '') {
  await ensureGrowthRevenueSchema(pool);
  const [referralRows] = await pool.execute('SELECT event_type, COUNT(*) AS count FROM growth_referral_attribution_events WHERE tenant_id = :tenantId GROUP BY event_type', { tenantId });
  const [campaignCount] = await pool.execute('SELECT COUNT(*) AS count FROM growth_referral_campaigns WHERE tenant_id = :tenantId', { tenantId });
  const [integrationRows] = await pool.execute('SELECT partner_type, integration_status, COUNT(*) AS count FROM growth_partner_integrations WHERE tenant_id = :tenantId GROUP BY partner_type, integration_status', { tenantId });
  const abm = await getAbmDashboard(pool, tenantId);
  const referrals = await getReferralSummary(pool, tenantId, null, origin);
  return {
    referrals,
    referral_events: referralRows.map((row) => ({ ...row, count: Number(row.count || 0) })),
    campaigns_count: Number(campaignCount[0]?.count || 0),
    integrations: integrationRows.map((row) => ({ ...row, count: Number(row.count || 0) })),
    abm,
  };
}
