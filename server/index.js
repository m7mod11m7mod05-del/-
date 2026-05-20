import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { createPool } from 'mysql2/promise';
import nodemailer from 'nodemailer';
import { randomUUID, createHash } from 'crypto';
import QRCode from 'qrcode';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { notifyActivity } from './functions/notify-activity.js';
import { createConversation } from './functions/create-conversation.js';
import { aiAssistant } from './functions/ai-assistant.js';
import { registerPublicApi } from './functions/public-api.js';
import { registerRewardsRoutes } from './rewards/routes.js';
import { ensureGrowthRevenueSchema, recordReferralAttribution } from './growth/growth-engine.js';
import { registerGrowthRoutes } from './growth/routes.js';
import { registerSocialAuthRoutes } from './routes/social-auth.js';
import { ensureSocialAuthSchema } from './security/social-auth.js';
import { authCookieToBearer, clearAuthCookie, setAuthCookie } from './middleware/auth-cookies.js';
import { acceptReferralCode, ensureReferralCode, ensureRewardsSchema, safeRecordMutationReward } from './rewards/reward-engine.js';
import { applyFilters, applySelect } from './query-utils.js';
import {
  assertActionAllowed,
  assertKnownTable,
  canSelect,
  findRow,
  hasRole,
  isAdmin,
  listRows,
  maskSensitiveRow,
  normalizeRecord,
  safeJson
} from './security/policy-engine.js';
import {
  canManageTenant,
  createTenantForUser,
  ensureSaasSchema,
  ensureUserTenant,
  getDefaultTenant,
  getPreferredTenant,
  getTenantById,
  getUserMembership,
  listUserTenants,
  publicTenant,
  requireTenantManager,
  resolveTenant,
  slugifyTenant
} from './security/tenant.js';
import { assertAllowedBucket, assertAllowedMimeType, assertUserOwnsAvatarPath, sanitizeStoragePath } from './security/storage.js';
import {
  apiOriginFromRequest,
  auditEnterpriseAuth,
  base64UrlJson,
  confirmTotpSetup,
  consumeSsoState,
  createIdentityProvider,
  createMfaChallenge,
  createScimToken,
  createSsoStart,
  createTotpSetup,
  deactivateScimUser,
  deleteIdentityProvider,
  ensureEnterpriseAuthSchema,
  exchangeOAuthCode,
  getEffectivePermissions,
  getIdentityProvider,
  getScimUser,
  getTenantEnterpriseSettings,
  listIdentityProviders,
  listMfaFactors,
  listPublicSsoProviders,
  listRoleBindings,
  listScimUsers,
  normalizeRedirect,
  normalizeSsoProfile,
  parseSamlAttributes,
  shouldRequireMfa,
  updateIdentityProvider,
  updateTenantEnterpriseSettings,
  upsertEnterpriseUser,
  upsertRoleBinding,
  upsertScimUser,
  verifyMfaChallenge,
  authenticateScimToken,
  disableMfaFactor,
} from './security/enterprise-auth.js';
import {
  assertFeatureEnabled,
  deleteTenantFeatureOverride,
  ensureFeatureControlSchema,
  evaluateFeature,
  evaluateFeatureSet,
  featureForTable,
  listFeatureCatalog,
  listPlanFeatureEntitlements,
  listTenantFeatureOverrides,
  planFeaturesAsMap,
  publicFeatureDecision,
  upsertPlanFeatureEntitlement,
  upsertTenantFeatureOverride,
} from './security/feature-control.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 8080);
const JWT_SECRET = process.env.JWT_SECRET;
const APP_ORIGIN = process.env.APP_ORIGIN || 'http://localhost:5173';

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be set and at least 32 characters long.');
}

const pool = createPool({
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || 'ibtekar',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'ibtekar',
  waitForConnections: true,
  connectionLimit: Number(process.env.MYSQL_CONNECTION_LIMIT || 10),
  namedPlaceholders: true,
  timezone: 'Z'
});

await ensureSaasSchema(pool);
await ensureFeatureControlSchema(pool);
await ensureEnterpriseAuthSchema(pool);
await ensureSocialAuthSchema(pool);
await ensureRewardsSchema(pool);
await ensureGrowthRevenueSchema(pool);
await ensureReferralLoopSchema(pool);
await ensureVisibilityScoreSchema(pool);

const uploadRoot = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadRoot, { recursive: true });
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: Number(process.env.MAX_UPLOAD_BYTES || 10 * 1024 * 1024) }
});

const allowedOrigins = new Set(APP_ORIGIN.split(',').map((x) => x.trim()).filter(Boolean));
app.set('trust proxy', 1);
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", ...Array.from(allowedOrigins)],
      frameAncestors: ["'none'"],
      objectSrc: ["'none'"]
    }
  }
}));
app.use(cors({
  origin(origin, cb) {
    if (!origin || allowedOrigins.has(origin)) return cb(null, true);
    return cb(new Error('Origin not allowed'));
  },
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(authCookieToBearer());
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: Number(process.env.RATE_LIMIT || 600), standardHeaders: true, legacyHeaders: false }));
app.use('/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: Number(process.env.AUTH_RATE_LIMIT || 50), standardHeaders: true, legacyHeaders: false }));

function sendFeatureDisabled(res, decision, options = {}) {
  const payload = { error: 'feature_disabled', feature: publicFeatureDecision(decision) };
  if (options.publicNotFound) return res.status(404).json(payload);
  const status = decision.source === 'plan_entitlement' || decision.source === 'catalog_default' ? 402 : 403;
  return res.status(status).json(payload);
}

async function resolveRequestTenant(req) {
  if (!req.tenant) req.tenant = await resolveTenant(pool, req, req.user || null);
  return req.tenant;
}

function requireFeatureEnabled(featureKey, options = {}) {
  return async (req, res, next) => {
    try {
      const tenant = await resolveRequestTenant(req);
      const decision = await assertFeatureEnabled(pool, { featureKey, tenant, user: req.user || null });
      req.features = { ...(req.features || {}), [decision.feature_key]: decision };
      return next();
    } catch (error) {
      if (error.feature) return sendFeatureDisabled(res, error.feature, options);
      return next(error);
    }
  };
}

async function requireRequestFeature(req, featureKey) {
  const tenant = await resolveRequestTenant(req);
  const decision = await assertFeatureEnabled(pool, { featureKey, tenant, user: req.user || null });
  req.features = { ...(req.features || {}), [decision.feature_key]: decision };
  return decision;
}

async function featureEnabledForTenant(featureKey, tenant) {
  const decision = await evaluateFeature(pool, { featureKey, tenant });
  return Boolean(decision.enabled);
}

const requirePublicProjectPagesEnabled = requireFeatureEnabled('public_project_pages', { publicNotFound: true });
const requireViralSharingEnabled = requireFeatureEnabled('viral_sharing', { publicNotFound: true });


const realtimeClients = new Map();

function createResetToken() {
  const raw = randomUUID() + randomUUID();
  const hash = createHash('sha256').update(raw).digest('hex');
  return { raw, hash };
}

function getResetUrl(rawToken) {
  const base = process.env.PASSWORD_RESET_URL || `${APP_ORIGIN.split(',')[0].replace(/\/$/, '')}/reset-password`;
  const joiner = base.includes('?') ? '&' : '?';
  return `${base}${joiner}token=${encodeURIComponent(rawToken)}`;
}

async function sendPasswordResetEmail(email, resetUrl) {
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASSWORD;
  const from = process.env.SMTP_FROM || smtpUser;
  if (!smtpHost || !from) {
    if (process.env.NODE_ENV !== 'production') console.info(`[password-reset] ${email}: ${resetUrl}`);
    return { delivered: false, reason: 'SMTP is not configured' };
  }
  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || smtpPort === 465,
    auth: smtpUser && smtpPass ? { user: smtpUser, pass: smtpPass } : undefined,
  });
  await transporter.sendMail({
    from,
    to: email,
    subject: process.env.PASSWORD_RESET_SUBJECT || 'إعادة تعيين كلمة المرور - منصة الابتكار',
    text: `استخدم الرابط التالي لإعادة تعيين كلمة المرور. ينتهي الرابط خلال 60 دقيقة:\n\n${resetUrl}`,
    html: `<p>استخدم الرابط التالي لإعادة تعيين كلمة المرور. ينتهي الرابط خلال 60 دقيقة:</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
  });
  return { delivered: true };
}

async function sendMfaCodeEmail(email, code) {
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASSWORD;
  const from = process.env.SMTP_FROM || smtpUser;
  if (!smtpHost || !from) {
    if (process.env.NODE_ENV !== 'production') console.info(`[mfa-code] ${email}: ${code}`);
    return { delivered: false, reason: 'SMTP is not configured' };
  }
  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || smtpPort === 465,
    auth: smtpUser && smtpPass ? { user: smtpUser, pass: smtpPass } : undefined,
  });
  await transporter.sendMail({
    from,
    to: email,
    subject: process.env.MFA_EMAIL_SUBJECT || 'رمز التحقق متعدد العوامل - منصة الابتكار',
    text: `رمز التحقق الخاص بك هو: ${code}\nينتهي الرمز خلال ${process.env.MFA_CHALLENGE_TTL_MINUTES || 10} دقائق.`,
    html: `<p>رمز التحقق الخاص بك هو:</p><h2 style="letter-spacing:4px">${code}</h2><p>ينتهي الرمز خلال ${process.env.MFA_CHALLENGE_TTL_MINUTES || 10} دقائق.</p>`,
  });
  return { delivered: true };
}

function appRedirectWithSession(redirectTo, session) {
  const base = APP_ORIGIN.split(',')[0].trim().replace(/\/$/, '') || 'http://localhost:5173';
  const normalized = normalizeRedirect(redirectTo || '/');
  const url = normalized.startsWith('http://') || normalized.startsWith('https://') ? new URL(normalized) : new URL(normalized, base);
  url.hash = `session=${encodeURIComponent(base64UrlJson(session))}`;
  return url.toString();
}




async function ensurePublicProjectGrowthSchema(pool) {
  await pool.execute(`CREATE TABLE IF NOT EXISTS projects (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    title_ar VARCHAR(255) NOT NULL,
    title_en VARCHAR(255) NULL,
    title_fr VARCHAR(255) NULL,
    description_ar TEXT NULL,
    description_en TEXT NULL,
    description_fr TEXT NULL,
    sector VARCHAR(120) NULL,
    country VARCHAR(120) NULL,
    city VARCHAR(120) NULL,
    stage VARCHAR(120) NULL,
    funding_need VARCHAR(160) NULL,
    public_slug_ar VARCHAR(255) NULL,
    public_slug_en VARCHAR(255) NULL,
    public_slug_fr VARCHAR(255) NULL,
    public_status ENUM('draft','published','private','archived','deleted','rejected') NOT NULL DEFAULT 'draft',
    cover_image TEXT NULL,
    og_image TEXT NULL,
    views_count INT UNSIGNED NOT NULL DEFAULT 0,
    shares_count INT UNSIGNED NOT NULL DEFAULT 0,
    leads_count INT UNSIGNED NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_projects_slug_ar (public_slug_ar),
    UNIQUE KEY uniq_projects_slug_en (public_slug_en),
    UNIQUE KEY uniq_projects_slug_fr (public_slug_fr),
    KEY idx_projects_user (user_id, created_at),
    KEY idx_projects_public_status (public_status, created_at),
    KEY idx_projects_sector (sector, public_status),
    KEY idx_projects_country (country, public_status),
    KEY idx_projects_stage (stage, public_status),
    KEY idx_projects_funding_need (funding_need, public_status),
    KEY idx_projects_growth (views_count, shares_count, leads_count)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS project_shares (
    id CHAR(36) PRIMARY KEY,
    project_id CHAR(36) NOT NULL,
    user_id CHAR(36) NULL,
    platform ENUM('whatsapp','linkedin','facebook','copy_link','download_card','qr_code','x','email','other') NOT NULL DEFAULT 'other',
    ref_code VARCHAR(64) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_project_shares_project (project_id, created_at),
    KEY idx_project_shares_user (user_id, created_at),
    KEY idx_project_shares_platform (platform, created_at),
    KEY idx_project_shares_ref (ref_code, created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS project_public_views (
    id CHAR(64) PRIMARY KEY,
    project_id CHAR(36) NOT NULL,
    ref_code VARCHAR(64) NULL,
    source VARCHAR(128) NULL,
    user_agent_hash CHAR(64) NULL,
    ip_hash CHAR(64) NULL,
    country VARCHAR(120) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_project_public_views_project (project_id, created_at),
    KEY idx_project_public_views_ref (ref_code, created_at),
    KEY idx_project_public_views_source (source, created_at),
    KEY idx_project_public_views_country (country, created_at),
    KEY idx_project_public_views_dedupe (project_id, ip_hash, user_agent_hash, created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS project_leads (
    id CHAR(36) PRIMARY KEY,
    project_id CHAR(36) NOT NULL,
    name VARCHAR(255) NULL,
    email VARCHAR(255) NULL,
    phone VARCHAR(64) NULL,
    message TEXT NULL,
    lead_type ENUM('investor','partner','customer','mentor','media','other') NOT NULL DEFAULT 'investor',
    source VARCHAR(128) NULL,
    ref_code VARCHAR(64) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_project_leads_project (project_id, created_at),
    KEY idx_project_leads_type (lead_type, created_at),
    KEY idx_project_leads_email (email),
    KEY idx_project_leads_ref (ref_code, created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
}

function stableHash(value = '') {
  return createHash('sha256').update(String(value || '')).digest('hex');
}

function clientIp(req) {
  return String(req.headers?.['x-forwarded-for'] || req.ip || req.socket?.remoteAddress || '').split(',')[0].trim();
}

function clientCountry(req) {
  return String(req.headers?.['cf-ipcountry'] || req.headers?.['x-vercel-ip-country'] || req.headers?.['x-country-code'] || '').slice(0, 120) || null;
}

function normalizeSharePlatform(value = '') {
  const platform = String(value || '').toLowerCase().replace(/[^a-z0-9_]/g, '_');
  return ['whatsapp','linkedin','facebook','copy_link','download_card','qr_code','x','email','other'].includes(platform) ? platform : 'other';
}

function normalizeLeadType(value = '') {
  const leadType = String(value || '').toLowerCase().replace(/[^a-z0-9_]/g, '_');
  return ['investor','partner','customer','mentor','media','other'].includes(leadType) ? leadType : 'investor';
}

async function incrementProjectCounter(projectId, field) {
  if (!projectId || !['views_count', 'shares_count', 'leads_count'].includes(field)) return;
  await pool.execute(`UPDATE projects SET ${field} = ${field} + 1 WHERE id = :projectId`, { projectId }).catch(() => undefined);
}

async function recordProjectPublicView({ req, projectId, refCode = null, source = 'public_project', country = null }) {
  if (!projectId) return null;
  await ensurePublicProjectGrowthSchema(pool);
  const uaHash = stableHash(req.headers?.['user-agent'] || '');
  const ipHash = stableHash(clientIp(req));
  const day = new Date().toISOString().slice(0, 10);
  const id = `view_${stableHash(`${projectId}:${refCode || ''}:${source}:${uaHash}:${ipHash}:${day}`).slice(0, 40)}`;
  const [result] = await pool.execute(
    `INSERT IGNORE INTO project_public_views (id, project_id, ref_code, source, user_agent_hash, ip_hash, country)
     VALUES (:id, :projectId, :refCode, :source, :userAgentHash, :ipHash, :country)`,
    { id, projectId, refCode, source: String(source || 'public_project').slice(0, 128), userAgentHash: uaHash, ipHash, country: country || clientCountry(req) }
  );
  if (result?.affectedRows) await incrementProjectCounter(projectId, 'views_count');
  return { id, inserted: Boolean(result?.affectedRows) };
}

async function recordProjectShare({ projectId, userId = null, platform = 'other', refCode = null }) {
  if (!projectId) return null;
  await ensurePublicProjectGrowthSchema(pool);
  const id = randomUUID();
  await pool.execute(
    `INSERT INTO project_shares (id, project_id, user_id, platform, ref_code)
     VALUES (:id, :projectId, :userId, :platform, :refCode)`,
    { id, projectId, userId, platform: normalizeSharePlatform(platform), refCode: normalizeReferralCode(refCode) || null }
  );
  await incrementProjectCounter(projectId, 'shares_count');
  return { id, project_id: projectId, platform: normalizeSharePlatform(platform) };
}

async function recordProjectLead({ projectId, name = null, email = null, phone = null, message = null, leadType = 'investor', source = 'public_project_contact', refCode = null }) {
  if (!projectId) return null;
  await ensurePublicProjectGrowthSchema(pool);
  const id = randomUUID();
  await pool.execute(
    `INSERT INTO project_leads (id, project_id, name, email, phone, message, lead_type, source, ref_code)
     VALUES (:id, :projectId, :name, :email, :phone, :message, :leadType, :source, :refCode)`,
    {
      id,
      projectId,
      name: name ? String(name).slice(0, 255) : null,
      email: email ? String(email).slice(0, 255) : null,
      phone: phone ? String(phone).slice(0, 64) : null,
      message: message ? String(message).slice(0, 4000) : null,
      leadType: normalizeLeadType(leadType),
      source: String(source || 'public_project_contact').slice(0, 128),
      refCode: normalizeReferralCode(refCode) || null,
    }
  );
  await incrementProjectCounter(projectId, 'leads_count');
  return { id, project_id: projectId, lead_type: normalizeLeadType(leadType) };
}

async function ensureVisibilityScoreSchema(pool) {
  await pool.execute(`CREATE TABLE IF NOT EXISTS project_visibility_events (
    id VARCHAR(96) PRIMARY KEY,
    tenant_id VARCHAR(64) NULL,
    project_id VARCHAR(64) NOT NULL,
    event_type ENUM('visit','signup','investor_interest','referred_project') NOT NULL,
    actor_user_id VARCHAR(64) NULL,
    visitor_id VARCHAR(128) NULL,
    source VARCHAR(128) NULL,
    points INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metadata JSON NULL,
    KEY idx_visibility_events_project (project_id, created_at),
    KEY idx_visibility_events_type (event_type, created_at),
    KEY idx_visibility_events_actor (actor_user_id),
    KEY idx_visibility_events_visitor (visitor_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS project_visibility_scores (
    project_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NULL,
    total_score INT NOT NULL DEFAULT 0,
    visit_points INT NOT NULL DEFAULT 0,
    signup_points INT NOT NULL DEFAULT 0,
    investor_interest_points INT NOT NULL DEFAULT 0,
    referred_project_points INT NOT NULL DEFAULT 0,
    visit_count INT NOT NULL DEFAULT 0,
    signup_count INT NOT NULL DEFAULT 0,
    investor_interest_count INT NOT NULL DEFAULT 0,
    referred_project_count INT NOT NULL DEFAULT 0,
    last_activity_at TIMESTAMP NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_visibility_scores_total (total_score),
    KEY idx_visibility_scores_activity (last_activity_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
}

function visibilityEventId({ projectId, eventType, actorUserId = '', visitorId = '', sourceId = '' }) {
  const day = eventType === 'visit' ? new Date().toISOString().slice(0, 10) : '';
  return `vis_${createHash('sha256').update(`${projectId}:${eventType}:${actorUserId || visitorId || 'anon'}:${sourceId}:${day}`).digest('hex').slice(0, 40)}`;
}

function visibilityColumnForEvent(eventType) {
  const map = {
    visit: { points: 'visit_points', count: 'visit_count' },
    signup: { points: 'signup_points', count: 'signup_count' },
    investor_interest: { points: 'investor_interest_points', count: 'investor_interest_count' },
    referred_project: { points: 'referred_project_points', count: 'referred_project_count' },
  };
  return map[eventType] || map.visit;
}

async function awardProjectVisibility({ projectId, eventType, points, tenantId = null, actorUserId = null, visitorId = null, source = null, sourceId = '', metadata = {} }) {
  if (!projectId || !points) return { awarded: false, reason: 'missing_project_or_points' };
  await ensureVisibilityScoreSchema(pool);
  const id = visibilityEventId({ projectId, eventType, actorUserId, visitorId, sourceId });
  const [insertResult] = await pool.execute(
    `INSERT IGNORE INTO project_visibility_events (id, tenant_id, project_id, event_type, actor_user_id, visitor_id, source, points, metadata)
     VALUES (:id, :tenantId, :projectId, :eventType, :actorUserId, :visitorId, :source, :points, CAST(:metadata AS JSON))`,
    { id, tenantId, projectId, eventType, actorUserId, visitorId, source, points, metadata: JSON.stringify(metadata || {}) }
  );
  if (!insertResult?.affectedRows) return { awarded: false, id, reason: 'duplicate_event' };

  const column = visibilityColumnForEvent(eventType);
  await pool.execute(
    `INSERT INTO project_visibility_scores (project_id, tenant_id, total_score, ${column.points}, ${column.count}, last_activity_at)
     VALUES (:projectId, :tenantId, :points, :points, 1, UTC_TIMESTAMP())
     ON DUPLICATE KEY UPDATE
       tenant_id = COALESCE(project_visibility_scores.tenant_id, VALUES(tenant_id)),
       total_score = total_score + VALUES(total_score),
       ${column.points} = ${column.points} + VALUES(${column.points}),
       ${column.count} = ${column.count} + VALUES(${column.count}),
       last_activity_at = UTC_TIMESTAMP()`,
    { projectId, tenantId, points }
  );
  return { awarded: true, id, points };
}

async function getLatestSharedProjectForReferral({ refCode, visitorId }) {
  if (!refCode || !visitorId) return null;
  const [rows] = await pool.execute(
    `SELECT project_id FROM referrals
     WHERE ref_code = :refCode AND visitor_id = :visitorId AND project_id IS NOT NULL
     ORDER BY created_at DESC LIMIT 1`,
    { refCode, visitorId }
  );
  return rows[0]?.project_id || null;
}

async function getProjectVisibilityScore(projectId) {
  const [rows] = await pool.execute('SELECT * FROM project_visibility_scores WHERE project_id = :projectId LIMIT 1', { projectId });
  const row = rows[0] || {};
  const total = Number(row.total_score || 0);
  return {
    project_id: projectId,
    total_score: total,
    visit_points: Number(row.visit_points || 0),
    signup_points: Number(row.signup_points || 0),
    investor_interest_points: Number(row.investor_interest_points || 0),
    referred_project_points: Number(row.referred_project_points || 0),
    visit_count: Number(row.visit_count || 0),
    signup_count: Number(row.signup_count || 0),
    investor_interest_count: Number(row.investor_interest_count || 0),
    referred_project_count: Number(row.referred_project_count || 0),
    last_activity_at: row.last_activity_at || null,
    badges: {
      active_project: total >= 15 || Boolean(row.last_activity_at),
      most_shared: Number(row.signup_count || 0) + Number(row.referred_project_count || 0) >= 3 || Number(row.referred_project_points || 0) >= 20,
      most_viewed: Number(row.visit_count || 0) >= 20 || Number(row.visit_points || 0) >= 20,
    }
  };
}

async function ensureReferralLoopSchema(pool) {
  await pool.execute(`CREATE TABLE IF NOT EXISTS referrals (
    id VARCHAR(64) PRIMARY KEY,
    referrer_user_id VARCHAR(64) NOT NULL,
    visitor_id VARCHAR(128) NULL,
    referred_user_id VARCHAR(64) NULL,
    project_id VARCHAR(64) NULL,
    source VARCHAR(128) NULL,
    ref_code VARCHAR(64) NOT NULL,
    path TEXT NULL,
    conversion_type ENUM('visit','signup','project') NOT NULL DEFAULT 'visit',
    points_awarded INT NOT NULL DEFAULT 0,
    visibility_boost INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    converted_at TIMESTAMP NULL,
    metadata JSON NULL,
    KEY idx_referrals_code (ref_code),
    KEY idx_referrals_referrer (referrer_user_id, created_at),
    KEY idx_referrals_visitor (visitor_id),
    KEY idx_referrals_referred (referred_user_id),
    KEY idx_referrals_project (project_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
}

function normalizeReferralCode(value = '') {
  return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 64);
}

async function getReferrerByCode(pool, referralCode, tenantId = null) {
  const code = normalizeReferralCode(referralCode);
  if (!code) return null;
  const params = { code };
  let tenantSql = '';
  if (tenantId) {
    params.tenantId = tenantId;
    tenantSql = ' AND tenant_id = :tenantId';
  }
  const [accounts] = await pool.execute(
    `SELECT tenant_id, user_id, referral_code FROM reward_accounts WHERE referral_code = :code${tenantSql} LIMIT 1`,
    params
  );
  return accounts[0] || null;
}

async function recordReferralVisit({ req = null, referrerUserId, visitorId, projectId = null, source = 'project_share', refCode, path = '', country = null, metadata = {} }) {
  await ensureReferralLoopSchema(pool);
  const existingId = visitorId ? `visit_${createHash('sha256').update(`${refCode}:${visitorId}:${projectId || ''}`).digest('hex').slice(0, 32)}` : `visit_${randomUUID()}`;
  await pool.execute(
    `INSERT INTO referrals (id, referrer_user_id, visitor_id, project_id, source, ref_code, path, conversion_type, metadata)
     VALUES (:id, :referrerUserId, :visitorId, :projectId, :source, :refCode, :path, 'visit', CAST(:metadata AS JSON))
     ON DUPLICATE KEY UPDATE project_id = COALESCE(VALUES(project_id), project_id), source = VALUES(source), path = VALUES(path), metadata = VALUES(metadata)`,
    { id: existingId, referrerUserId, visitorId: visitorId || null, projectId, source, refCode, path, metadata: JSON.stringify(metadata || {}) }
  );
  if (projectId) {
    await recordProjectPublicView({ req: req || {}, projectId, refCode, source, country }).catch(() => undefined);
    await awardProjectVisibility({
      projectId,
      eventType: 'visit',
      points: 1,
      actorUserId: referrerUserId,
      visitorId,
      source,
      sourceId: refCode,
      metadata: { ...metadata, ref_code: refCode, referral_visit_id: existingId }
    }).catch(() => undefined);
  }
  return existingId;
}

async function recordReferralConversion({ referrerUserId, referredUserId, visitorId, projectId = null, source, refCode, conversionType, pointsAwarded, visibilityBoost = 0, metadata = {} }) {
  await ensureReferralLoopSchema(pool);
  const conversionId = `conv_${createHash('sha256').update(`${refCode}:${referredUserId || visitorId || ''}:${conversionType}:${projectId || ''}`).digest('hex').slice(0, 32)}`;
  await pool.execute(
    `INSERT INTO referrals (id, referrer_user_id, visitor_id, referred_user_id, project_id, source, ref_code, conversion_type, points_awarded, visibility_boost, converted_at, metadata)
     VALUES (:id, :referrerUserId, :visitorId, :referredUserId, :projectId, :source, :refCode, :conversionType, :pointsAwarded, :visibilityBoost, UTC_TIMESTAMP(), CAST(:metadata AS JSON))
     ON DUPLICATE KEY UPDATE referred_user_id = COALESCE(VALUES(referred_user_id), referred_user_id), project_id = COALESCE(VALUES(project_id), project_id), converted_at = COALESCE(converted_at, UTC_TIMESTAMP()), points_awarded = GREATEST(points_awarded, VALUES(points_awarded)), visibility_boost = GREATEST(visibility_boost, VALUES(visibility_boost)), metadata = VALUES(metadata)`,
    { id: conversionId, referrerUserId, visitorId: visitorId || null, referredUserId: referredUserId || null, projectId, source, refCode, conversionType, pointsAwarded, visibilityBoost, metadata: JSON.stringify(metadata || {}) }
  );
  return conversionId;
}

function normalizeShareSlug(value = '') {
  return decodeURIComponent(String(value || ''))
    .trim()
    .toLowerCase()
    .replace(/[ً-ٰٟ]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/[^\p{L}\p{N}-]+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function slugifyProjectTitle(title) {
  const slug = normalizeShareSlug(title || 'project');
  return slug || 'project';
}

function pickFirstString(row, keys = []) {
  for (const key of keys) {
    const value = row?.[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number') return String(value);
  }
  return '';
}

function getProjectLocalizedTitle(row, lang = 'ar') {
  return pickFirstString(row, [`title_${lang}`, 'title', 'title_ar', 'title_en', 'title_fr']) || String(row?.id || 'project');
}

function getProjectLocalizedDescription(row, lang = 'ar') {
  return pickFirstString(row, [`description_${lang}`, 'description', 'short_description', 'summary']);
}

function getProjectLocalizedMetaTitle(row, lang = 'ar') {
  return pickFirstString(row, [`meta_title_${lang}`, 'meta_title']);
}

function getProjectLocalizedMetaDescription(row, lang = 'ar') {
  return pickFirstString(row, [`meta_description_${lang}`, 'meta_description']);
}

function getProjectShareSlug(row, lang = 'ar') {
  return slugifyProjectTitle(
    pickFirstString(row, [`slug_${lang}`, `title_${lang}`, 'public_slug', 'share_slug', 'slug', 'title', 'title_ar', 'title_en', 'title_fr']) || String(row?.id || 'project')
  );
}

function getProjectSlugCandidates(row) {
  const values = [
    row?.public_slug,
    row?.share_slug,
    row?.slug,
    row?.slug_ar,
    row?.slug_en,
    row?.slug_fr,
    row?.title,
    row?.title_ar,
    row?.title_en,
    row?.title_fr,
    row?.id != null ? String(row.id) : '',
  ];
  return new Set(
    values
      .filter((value) => typeof value === 'string' && value.trim())
      .flatMap((value) => [value, slugifyProjectTitle(value)])
      .map((value) => normalizeShareSlug(value))
      .filter(Boolean)
  );
}

function projectMatchesShareSlug(row, slug) {
  return getProjectSlugCandidates(row).has(normalizeShareSlug(slug));
}

function buildProjectSharePath(row, lang = 'ar') {
  const prefix = lang === 'en' ? '/en' : lang === 'fr' ? '/fr' : '';
  return `${prefix}/share/project/${encodeURIComponent(getProjectShareSlug(row, lang))}`;
}

function buildProjectShareUrl(row, lang = 'ar', origin = APP_ORIGIN.split(',')[0].replace(/\/$/, '')) {
  return `${origin}${buildProjectSharePath(row, lang)}`;
}

function escapeXml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapText(value, maxCharsPerLine = 26, maxLines = 3) {
  const text = String(value || '').trim();
  if (!text) return [];
  const words = text.split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxCharsPerLine || !current) {
      current = next;
    } else {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, Math.max(0, maxCharsPerLine - 1)).trim()}…`;
  }
  return lines;
}

function getProjectMediaUrl(row) {
  return pickFirstString(row, ['logo_url', 'logo', 'image_url', 'cover_image', 'cover_url', 'thumbnail_url']);
}

function getSectorLabel(row, lang = 'ar') {
  const sector = pickFirstString(row, ['sector']);
  if (!sector) return lang === 'ar' ? 'قطاع غير محدد' : lang === 'fr' ? 'Secteur non précisé' : 'Sector not specified';
  return sector.replace(/[_-]+/g, ' ').replace(/\b\w/g, (x) => x.toUpperCase());
}

function getFundingLabel(row, lang = 'ar') {
  const funding = pickFirstString(row, ['funding_type', 'required_funding_type', 'funding_need', 'investment_type', 'finance_type']);
  if (funding) return funding;
  return lang === 'ar' ? 'يبحث عن مستثمر' : lang === 'fr' ? 'Recherche un investisseur' : 'Looking for investment';
}

function getCountryCityLabel(row, lang = 'ar') {
  const country = pickFirstString(row, ['country']);
  const city = pickFirstString(row, ['city', 'region']);
  const combined = [country, city].filter(Boolean).join(' / ');
  if (combined) return combined;
  return lang === 'ar' ? 'الموقع غير محدد' : lang === 'fr' ? 'Lieu non précisé' : 'Location not specified';
}

async function findPublicProjectByShareSlug(slug) {
  const tenant = await getDefaultTenant(pool);
  const rows = await listRows(pool, 'projects', tenant);
  return rows.find((row) => projectMatchesShareSlug(row, slug)) || null;
}

function svgInnerContent(svgString) {
  return String(svgString || '').replace(/^[\s\S]*?<svg[^>]*>/i, '').replace(/<\/svg>\s*$/i, '');
}

async function buildProjectQrSvg(project, lang = 'ar') {
  const origin = APP_ORIGIN.split(',')[0].replace(/\/$/, '');
  const shareUrl = buildProjectShareUrl(project, lang, origin);
  const title = getProjectLocalizedTitle(project, lang);
  const qrSvg = await QRCode.toString(shareUrl, {
    type: 'svg',
    margin: 1,
    width: 420,
    color: { dark: '#0f172a', light: '#ffffff' },
  });
  const qrInner = svgInnerContent(qrSvg);
  const scanLabel = lang === 'ar' ? 'امسح للوصول إلى المشروع' : lang === 'fr' ? 'Scannez pour ouvrir le projet' : 'Scan to open the project';
  const platformName = lang === 'ar' ? 'منصة ابتكار' : 'Ibtekar';
  const titleLines = wrapText(title, lang === 'ar' ? 22 : 28, 2);
  const titleSvg = titleLines.map((line, index) => `<tspan x="300" dy="${index === 0 ? 0 : 34}">${escapeXml(line)}</tspan>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
  <svg xmlns="http://www.w3.org/2000/svg" width="600" height="760" viewBox="0 0 600 760" role="img" aria-label="${escapeXml(scanLabel)}">
    <defs>
      <linearGradient id="qrBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#eff6ff" />
        <stop offset="100%" stop-color="#dbeafe" />
      </linearGradient>
      <filter id="qrShadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="12" stdDeviation="18" flood-color="#0f172a" flood-opacity="0.14" />
      </filter>
    </defs>
    <rect width="600" height="760" rx="40" fill="url(#qrBg)" />
    <rect x="44" y="44" width="512" height="672" rx="34" fill="#ffffff" filter="url(#qrShadow)" />
    <text x="300" y="104" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="800" fill="#1d4ed8">${escapeXml(platformName)}</text>
    <text x="300" y="164" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" font-weight="800" fill="#0f172a">${titleSvg}</text>
    <g transform="translate(90 250)">${qrInner}</g>
    <text x="300" y="704" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" font-weight="700" fill="#0f172a">${escapeXml(scanLabel)}</text>
  </svg>`;
}

async function buildProjectOgSvg(project, lang = 'ar') {
  const origin = APP_ORIGIN.split(',')[0].replace(/\/$/, '');
  const title = getProjectLocalizedMetaTitle(project, lang) || getProjectLocalizedTitle(project, lang);
  const description = getProjectLocalizedMetaDescription(project, lang) || getProjectLocalizedDescription(project, lang) || (lang === 'ar' ? 'مشروع ابتكاري جاهز للمشاركة العامة.' : lang === 'fr' ? 'Projet innovant prêt à être partagé.' : 'Innovative project ready to be shared.');
  const shareUrl = buildProjectShareUrl(project, lang, origin);
  const qrSvg = await QRCode.toString(shareUrl, {
    type: 'svg',
    margin: 0,
    width: 180,
    color: { dark: '#0f172a', light: '#ffffff' },
  });
  const qrInner = svgInnerContent(qrSvg);
  const titleLines = wrapText(title, lang === 'ar' ? 24 : 30, 3);
  const descriptionLines = wrapText(description, lang === 'ar' ? 42 : 52, 3);
  const sector = getSectorLabel(project, lang);
  const location = getCountryCityLabel(project, lang);
  const funding = getFundingLabel(project, lang);
  const imageUrl = getProjectMediaUrl(project);
  const badgeText = lang === 'ar' ? 'صفحة مشروع قابلة للمشاركة' : lang === 'fr' ? 'Page projet partageable' : 'Public project page';
  const platformName = lang === 'ar' ? 'منصة ابتكار' : 'Ibtekar';
  const scanLabel = lang === 'ar' ? 'امسح للوصول مباشرة' : lang === 'fr' ? 'Scannez pour ouvrir' : 'Scan to open';
  const linkLabel = lang === 'ar' ? 'الرابط المباشر' : lang === 'fr' ? 'Lien direct' : 'Direct link';
  const titleX = lang === 'ar' ? 640 : 72;
  const titleAnchor = lang === 'ar' ? 'end' : 'start';
  const descX = titleX;
  const chipStartX = lang === 'ar' ? 640 : 72;
  const thumbX = 780;
  const thumbWidth = 360;

  const chipDefs = [
    { label: sector, x: lang === 'ar' ? chipStartX - 180 : chipStartX, y: 124, width: 170 },
    { label: location, x: lang === 'ar' ? chipStartX - 364 : chipStartX + 182, y: 124, width: 170 },
    { label: funding, x: lang === 'ar' ? chipStartX - 364 : chipStartX, y: 172, width: 352 },
  ];

  const chips = chipDefs.map((chip) => `
    <g>
      <rect x="${chip.x}" y="${chip.y}" width="${chip.width}" height="36" rx="18" fill="#ffffff" fill-opacity="0.88" />
      <text x="${chip.x + chip.width / 2}" y="${chip.y + 23}" font-family="Arial, sans-serif" font-size="15" font-weight="600" fill="#0f172a" text-anchor="middle">${escapeXml(chip.label)}</text>
    </g>`).join('');

  const titleSvg = titleLines.map((line, index) => `<tspan x="${titleX}" dy="${index === 0 ? 0 : 54}">${escapeXml(line)}</tspan>`).join('');
  const descSvg = descriptionLines.map((line, index) => `<tspan x="${descX}" dy="${index === 0 ? 0 : 30}">${escapeXml(line)}</tspan>`).join('');
  const thumbImage = imageUrl ? `<image href="${escapeXml(imageUrl)}" x="${thumbX}" y="74" width="${thumbWidth}" height="220" preserveAspectRatio="xMidYMid slice" />` : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
  <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${escapeXml(title)}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#eff6ff" />
        <stop offset="55%" stop-color="#ffffff" />
        <stop offset="100%" stop-color="#dbeafe" />
      </linearGradient>
      <linearGradient id="accent" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#2563eb" />
        <stop offset="100%" stop-color="#0f172a" />
      </linearGradient>
      <clipPath id="thumbClip">
        <rect x="${thumbX}" y="74" width="${thumbWidth}" height="220" rx="28" />
      </clipPath>
      <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="12" stdDeviation="18" flood-color="#0f172a" flood-opacity="0.12" />
      </filter>
    </defs>
    <rect width="1200" height="630" fill="url(#bg)" />
    <circle cx="1080" cy="84" r="120" fill="#bfdbfe" fill-opacity="0.45" />
    <circle cx="162" cy="560" r="180" fill="#dbeafe" fill-opacity="0.65" />
    <rect x="40" y="40" width="1120" height="550" rx="36" fill="#ffffff" fill-opacity="0.86" filter="url(#shadow)" />

    <g>
      <rect x="72" y="70" width="220" height="34" rx="17" fill="#dbeafe" />
      <text x="182" y="92" text-anchor="middle" font-family="Arial, sans-serif" font-size="15" font-weight="700" fill="#1d4ed8">${escapeXml(badgeText)}</text>
    </g>

    ${chips}

    <text x="${titleX}" y="250" text-anchor="${titleAnchor}" font-family="Arial, sans-serif" font-size="44" font-weight="800" fill="#0f172a">${titleSvg}</text>
    <text x="${descX}" y="390" text-anchor="${titleAnchor}" font-family="Arial, sans-serif" font-size="24" fill="#334155">${descSvg}</text>

    <g>
      <rect x="72" y="474" width="420" height="74" rx="24" fill="url(#accent)" />
      <text x="104" y="503" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="#bfdbfe">${escapeXml(platformName)}</text>
      <text x="104" y="532" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#ffffff">${escapeXml(linkLabel)}</text>
      <text x="104" y="510" transform="translate(0,28)" font-family="Arial, sans-serif" font-size="15" fill="#dbeafe">${escapeXml(shareUrl.replace(/^https?:\/\//, ''))}</text>
    </g>

    <g>
      <rect x="${thumbX}" y="74" width="${thumbWidth}" height="220" rx="28" fill="#e2e8f0" />
      ${thumbImage}
      <rect x="${thumbX}" y="74" width="${thumbWidth}" height="220" rx="28" fill="none" stroke="#cbd5e1" clip-path="url(#thumbClip)" />
    </g>

    <g>
      <rect x="866" y="330" width="250" height="220" rx="28" fill="#ffffff" stroke="#dbeafe" />
      <text x="991" y="364" text-anchor="middle" font-family="Arial, sans-serif" font-size="17" font-weight="700" fill="#1d4ed8">${escapeXml(scanLabel)}</text>
      <g transform="translate(901 382) scale(1)">${qrInner}</g>
    </g>
  </svg>`;
}

function matchesRealtimeFilter(row, filter) {
  if (!filter) return true;
  const match = String(filter).match(/^([a-zA-Z_][a-zA-Z0-9_]*)=eq\.(.+)$/);
  if (!match) return true;
  const [, column, expected] = match;
  return String(row?.[column] ?? '') === decodeURIComponent(expected);
}

async function userCanReceiveRealtime(user, event, tenant = null) {
  if (!user?.id) return false;
  if (!event.table || !event.row) return false;
  if (event.action === 'DELETE') return true;
  try { return await canSelect(pool, user, event.table, event.row, tenant); }
  catch { return false; }
}

async function broadcastRealtime(table, action, row, oldRow = null) {
  const event = {
    event: action,
    schema: 'public',
    table,
    commit_timestamp: new Date().toISOString(),
    new: action === 'DELETE' ? null : maskSensitiveRow(table, row),
    old: oldRow ? { id: oldRow.id } : null,
    row: action === 'DELETE' ? oldRow : row,
  };
  for (const [id, client] of realtimeClients) {
    if (client.table && client.table !== table) continue;
    if (client.event && client.event !== '*' && client.event !== action) continue;
    const filterTarget = action === 'DELETE' ? oldRow : row;
    if (!matchesRealtimeFilter(filterTarget, client.filter)) continue;
    if (!(await userCanReceiveRealtime(client.user, event, client.tenant))) continue;
    client.res.write('event: postgres_changes\n');
    client.res.write(`data: ${JSON.stringify({ ...event, row: undefined })}\n\n`);
  }
}


const identifier = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

function assertIdentifier(name) {
  if (!identifier.test(name)) throw Object.assign(new Error('Invalid identifier'), { status: 400 });
  return name;
}

function publicUser(user) {
  if (!user) return null;
  return { id: user.id, email: user.email, user_metadata: user.user_metadata || {}, created_at: user.created_at };
}

function signSession(user, tenant = null, tenants = [], options = {}) {
  const safeUser = publicUser(user);
  const ttlSeconds = Number(options.ttlSeconds || process.env.JWT_TTL_SECONDS || 7 * 24 * 3600);
  const amr = Array.isArray(options.amr) && options.amr.length ? options.amr : ['pwd'];
  const payload = {
    sub: safeUser.id,
    email: safeUser.email,
    tenant_id: tenant?.id || null,
    amr,
    mfa: Boolean(options.mfaVerified),
  };
  const access_token = jwt.sign(payload, JWT_SECRET, { expiresIn: ttlSeconds });
  const features = options.features || {};
  const feature_flags = Object.fromEntries(Object.entries(features).map(([key, value]) => [key, Boolean(value?.enabled)]));
  return {
    access_token,
    token_type: 'bearer',
    user: safeUser,
    tenant: tenant ? publicTenant(tenant) : null,
    tenants,
    permissions: options.permissions || [],
    roles: options.roles || null,
    features,
    feature_flags,
    auth: { method: options.method || amr[0] || 'pwd', amr, mfa_verified: Boolean(options.mfaVerified) },
    expires_at: Math.floor(Date.now() / 1000) + ttlSeconds
  };
}

async function signEnterpriseSession(user, tenant = null, tenants = [], options = {}) {
  const enterpriseSettings = tenant?.id ? await getTenantEnterpriseSettings(pool, tenant.id).catch(() => ({})) : {};
  const effective = tenant?.id && user?.id ? await getEffectivePermissions(pool, tenant.id, user.id).catch(() => ({ roles: null, permissions: [] })) : { roles: null, permissions: [] };
  const features = tenant?.id ? await evaluateFeatureSet(pool, { tenant, user }).catch(() => ({})) : {};
  return signSession(user, tenant, tenants, {
    ttlSeconds: enterpriseSettings.session_ttl_seconds || undefined,
    roles: effective.roles,
    permissions: effective.permissions,
    features,
    ...options,
  });
}

async function getUserById(id) {
  const [rows] = await pool.execute('SELECT id, email, user_metadata, created_at FROM auth_users WHERE id = :id AND disabled_at IS NULL LIMIT 1', { id });
  if (!rows[0]) return null;
  return { ...rows[0], user_metadata: safeJson(rows[0].user_metadata, {}) };
}

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : String(req.query?.token || '');
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.jwtTenantId = payload.tenant_id || '';
    req.authClaims = payload;
    const user = await getUserById(payload.sub);
    if (!user) return res.status(401).json({ error: 'Invalid session' });
    req.user = user;
    req.tenant = await resolveTenant(pool, req, user);
    req.membership = await getUserMembership(pool, req.tenant?.id, user.id);
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid session' });
  }
}

async function optionalAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : String(req.query?.token || '');
  if (!token) {
    req.tenant = await resolveTenant(pool, req, null);
    return next();
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.jwtTenantId = payload.tenant_id || '';
    req.authClaims = payload;
    req.user = await getUserById(payload.sub);
    req.tenant = await resolveTenant(pool, req, req.user);
    req.membership = req.user ? await getUserMembership(pool, req.tenant?.id, req.user.id) : null;
  } catch {}
  if (!req.tenant) req.tenant = await resolveTenant(pool, req, null);
  return next();
}


const tenantManagerOnly = (req, res, next) => requireTenantManager(pool, req, res, next);
const enterpriseAdminOnly = (req, res, next) => {
  const role = String(req.membership?.role || '');
  if (['owner', 'admin', 'security_admin'].includes(role)) return next();
  return res.status(403).json({ error: 'Enterprise security admin role required' });
};
const platformAdminOnly = async (req, res, next) => {
  if (await isAdmin(pool, req.user, req.tenant)) return next();
  return res.status(403).json({ error: 'Platform admin role required' });
};

async function audit(req, table, action, rowId, status) {
  const metadata = { status, route: req.originalUrl, method: req.method, tenant_id: req.tenant?.id || null, created_at: new Date().toISOString() };
  await pool.execute(
    'INSERT INTO audit_log (tenant_id, actor_user_id, action, target_table, target_id, ip_address, metadata) VALUES (:tenant_id, :actor_user_id, :action, :target_table, :target_id, :ip_address, CAST(:metadata AS JSON))',
    {
      tenant_id: req.tenant?.id || null,
      actor_user_id: req.user?.id || null,
      action,
      target_table: table,
      target_id: rowId || null,
      ip_address: req.ip,
      metadata: JSON.stringify(metadata)
    }
  ).catch(() => undefined);
}

function storedUserId(row, req) {
  return row.user_id || row.author_id || row.creator_id || row.owner_id || row.mentor_id || row.requester_id || row.backer_id || row.sender_id || req.user?.id || null;
}

async function persistRow(table, row, req) {
  const tenant_id = req.tenant?.id || row.tenant_id || (await getDefaultTenant(pool))?.id;
  const data = { ...row, tenant_id };
  await pool.execute(
    'INSERT INTO app_records (id, table_name, tenant_id, user_id, data) VALUES (:id, :table, :tenant_id, :user_id, CAST(:data AS JSON)) ON DUPLICATE KEY UPDATE tenant_id = VALUES(tenant_id), user_id = VALUES(user_id), data = VALUES(data), updated_at = CURRENT_TIMESTAMP',
    { id: data.id, table, tenant_id, user_id: storedUserId(data, req), data: JSON.stringify(data) }
  );
}



app.post('/projects/:id/public-view', requirePublicProjectPagesEnabled, optionalAuth, async (req, res) => {
  const projectId = String(req.params.id || '').slice(0, 64);
  if (!projectId) return res.status(400).json({ error: 'project_id is required' });
  const refCode = normalizeReferralCode(req.body.ref || req.body.ref_code || req.query.ref);
  const result = await recordProjectPublicView({
    req,
    projectId,
    refCode: refCode || null,
    source: String(req.body.source || 'public_project').slice(0, 128),
    country: req.body.country ? String(req.body.country).slice(0, 120) : clientCountry(req),
  });
  if (result?.inserted) {
    await awardProjectVisibility({
      projectId,
      eventType: 'visit',
      points: 1,
      tenantId: req.tenant?.id || null,
      actorUserId: req.user?.id || null,
      visitorId: String(req.body.visitor_id || '').slice(0, 128) || null,
      source: String(req.body.source || 'public_project').slice(0, 128),
      sourceId: refCode || req.ip,
      metadata: { ref_code: refCode || null, table: 'project_public_views' }
    }).catch(() => undefined);
  }
  res.status(result?.inserted ? 201 : 202).json({ ok: Boolean(result?.inserted), data: result });
});

app.post('/projects/:id/share', requireViralSharingEnabled, optionalAuth, async (req, res) => {
  const projectId = String(req.params.id || '').slice(0, 64);
  if (!projectId) return res.status(400).json({ error: 'project_id is required' });
  const data = await recordProjectShare({
    projectId,
    userId: req.user?.id || (req.body.user_id ? String(req.body.user_id).slice(0, 64) : null),
    platform: req.body.platform || 'other',
    refCode: req.body.ref || req.body.ref_code || req.query.ref,
  });
  res.status(201).json({ ok: true, data });
});

app.post('/projects/:id/leads', requirePublicProjectPagesEnabled, optionalAuth, async (req, res) => {
  const projectId = String(req.params.id || '').slice(0, 64);
  if (!projectId) return res.status(400).json({ error: 'project_id is required' });
  const data = await recordProjectLead({
    projectId,
    name: req.body.name,
    email: req.body.email,
    phone: req.body.phone,
    message: req.body.message,
    leadType: req.body.lead_type || 'investor',
    source: req.body.source || 'public_project_lead',
    refCode: req.body.ref || req.body.ref_code || req.query.ref,
  });
  const leadRefCode = normalizeReferralCode(req.body.ref || req.body.ref_code || req.query.ref);
  const leadReferrer = leadRefCode ? await getReferrerByCode(pool, leadRefCode, req.tenant?.id).catch(() => null) : null;
  if (leadReferrer && (!req.user?.id || leadReferrer.user_id !== req.user.id)) {
    await recordReferralAttribution(pool, {
      tenant_id: req.tenant?.id || leadReferrer.tenant_id,
      event_type: 'visit',
      short_code: req.body.rl || req.query?.rl,
      referrer_user_id: leadReferrer.user_id,
      referred_user_id: req.user?.id || null,
      visitor_id: req.body.visitor_id,
      project_id: projectId,
      source: req.body.source || 'public_project_lead',
      path: String(req.body.path || req.originalUrl || '').slice(0, 1000),
      query: { ...(req.query || {}), ...(req.body || {}) },
      ip: req.ip,
      user_agent: req.headers['user-agent'] || '',
      metadata: { lead_id: data?.id || null, ref_code: leadRefCode, untrusted_conversion_candidate: normalizeLeadType(req.body.lead_type || 'investor') === 'partner' ? 'partner_interest' : 'qualified_lead', review_required: true },
    }).catch(() => undefined);
  }
  await awardProjectVisibility({
    projectId,
    eventType: 'investor_interest',
    points: 10,
    tenantId: req.tenant?.id || null,
    actorUserId: req.user?.id || null,
    visitorId: String(req.body.visitor_id || '').slice(0, 128) || null,
    source: String(req.body.source || 'public_project_lead').slice(0, 128),
    sourceId: data?.id || req.user?.id || req.ip,
    metadata: { ref_code: normalizeReferralCode(req.body.ref || req.body.ref_code || req.query.ref) || null, table: 'project_leads' }
  }).catch(() => undefined);
  res.status(201).json({ ok: true, data, score: await getProjectVisibilityScore(projectId) });
});

app.get('/projects/:id/public-stats', requirePublicProjectPagesEnabled, optionalAuth, async (req, res) => {
  await ensurePublicProjectGrowthSchema(pool);
  const projectId = String(req.params.id || '').slice(0, 64);
  const [[project]] = await pool.execute('SELECT id, views_count, shares_count, leads_count FROM projects WHERE id = :projectId LIMIT 1', { projectId }).catch(() => [[]]);
  const [[views]] = await pool.execute('SELECT COUNT(*) AS count FROM project_public_views WHERE project_id = :projectId', { projectId });
  const [[shares]] = await pool.execute('SELECT COUNT(*) AS count FROM project_shares WHERE project_id = :projectId', { projectId });
  const [[leads]] = await pool.execute('SELECT COUNT(*) AS count FROM project_leads WHERE project_id = :projectId', { projectId });
  res.json({ data: {
    project_id: projectId,
    views_count: Number(project?.views_count ?? views?.count ?? 0),
    shares_count: Number(project?.shares_count ?? shares?.count ?? 0),
    leads_count: Number(project?.leads_count ?? leads?.count ?? 0),
    raw: { views: Number(views?.count || 0), shares: Number(shares?.count || 0), leads: Number(leads?.count || 0) }
  }});
});


function metricRows(rows = [], keyColumn, labelColumn = keyColumn, valueColumn = 'value') {
  return rows.map((row) => ({
    key: String(row[keyColumn] || 'unknown'),
    label: String(row[labelColumn] || row[keyColumn] || 'غير محدد'),
    value: Number(row[valueColumn] || 0),
  }));
}

function localizedProjectMetricTitle(row) {
  return pickFirstString(row, ['title_ar', 'title_en', 'title_fr', 'title', 'name']) || String(row.id || 'project');
}

function viralCoefficientStatus(value) {
  if (value >= 1) return 'viral';
  if (value >= 0.5) return 'promising';
  return 'limited';
}

app.get('/analytics/public-projects/growth', requirePublicProjectPagesEnabled, optionalAuth, async (_req, res) => {
  try {
    await ensurePublicProjectGrowthSchema(pool);
    await ensureReferralLoopSchema(pool).catch(() => undefined);
    await ensureVisibilityScoreSchema(pool).catch(() => undefined);

    const [[projectTotals]] = await pool.execute(`
      SELECT
        COUNT(*) AS projects_count,
        COALESCE(SUM(views_count), 0) AS projects_views_count,
        COALESCE(SUM(shares_count), 0) AS projects_shares_count,
        COALESCE(SUM(leads_count), 0) AS projects_leads_count
      FROM projects
      WHERE public_status IS NULL OR public_status NOT IN ('private','draft','deleted','archived','rejected')
    `).catch(() => [[{}]]);

    const [[viewTotals]] = await pool.execute('SELECT COUNT(*) AS count FROM project_public_views').catch(() => [[{}]]);
    const [[shareTotals]] = await pool.execute('SELECT COUNT(*) AS count FROM project_shares').catch(() => [[{}]]);
    const [[leadTotals]] = await pool.execute('SELECT COUNT(*) AS count FROM project_leads').catch(() => [[{}]]);
    const [[contactClicks]] = await pool.execute("SELECT COUNT(*) AS count FROM project_visibility_events WHERE event_type = 'investor_interest'").catch(() => [[{}]]);
    const [[signupTotals]] = await pool.execute("SELECT COUNT(DISTINCT referred_user_id) AS count FROM referrals WHERE conversion_type = 'signup' AND referred_user_id IS NOT NULL").catch(() => [[{}]]);
    const [[referredProjectTotals]] = await pool.execute("SELECT COUNT(*) AS count FROM referrals WHERE conversion_type = 'project'").catch(() => [[{}]]);

    const [[viralBase]] = await pool.execute(`
      SELECT
        COUNT(DISTINCT referrer_user_id) AS referrers_count,
        COUNT(DISTINCT referred_user_id) AS referred_users_count
      FROM referrals
      WHERE conversion_type = 'signup' AND referred_user_id IS NOT NULL AND referrer_user_id IS NOT NULL
    `).catch(() => [[{}]]);
    const referrersCount = Number(viralBase?.referrers_count || 0);
    const referredUsersCount = Number(viralBase?.referred_users_count || 0);
    const coefficient = referrersCount > 0 ? referredUsersCount / referrersCount : 0;
    const coefficientStatus = viralCoefficientStatus(coefficient);

    const [trafficSourceRows] = await pool.execute(`
      SELECT COALESCE(NULLIF(source, ''), 'direct') AS source, COUNT(*) AS value
      FROM project_public_views
      GROUP BY COALESCE(NULLIF(source, ''), 'direct')
      ORDER BY value DESC
      LIMIT 12
    `).catch(() => [[]]);

    const [platformRows] = await pool.execute(`
      SELECT COALESCE(NULLIF(platform, ''), 'other') AS platform, COUNT(*) AS value
      FROM project_shares
      GROUP BY COALESCE(NULLIF(platform, ''), 'other')
      ORDER BY value DESC
      LIMIT 12
    `).catch(() => [[]]);

    const [sectorRows] = await pool.execute(`
      SELECT COALESCE(NULLIF(p.sector, ''), 'general') AS sector, COUNT(v.id) AS value
      FROM projects p
      LEFT JOIN project_public_views v ON v.project_id = p.id
      GROUP BY COALESCE(NULLIF(p.sector, ''), 'general')
      HAVING value > 0
      ORDER BY value DESC
      LIMIT 12
    `).catch(() => [[]]);

    const [countryRows] = await pool.execute(`
      SELECT COALESCE(NULLIF(v.country, ''), NULLIF(p.country, ''), 'unknown') AS country, COUNT(v.id) AS value
      FROM project_public_views v
      LEFT JOIN projects p ON p.id = v.project_id
      GROUP BY COALESCE(NULLIF(v.country, ''), NULLIF(p.country, ''), 'unknown')
      ORDER BY value DESC
      LIMIT 12
    `).catch(() => [[]]);

    const [projectRows] = await pool.execute(`
      SELECT
        p.id,
        p.title, p.title_ar, p.title_en, p.title_fr,
        p.sector, p.country,
        COALESCE(p.views_count, 0) AS stored_views_count,
        COALESCE(p.shares_count, 0) AS stored_shares_count,
        COALESCE(p.leads_count, 0) AS stored_leads_count,
        COALESCE(v.views_count, 0) AS raw_views_count,
        COALESCE(s.shares_count, 0) AS raw_shares_count,
        COALESCE(l.leads_count, 0) AS raw_leads_count,
        COALESCE(i.contact_clicks_count, 0) AS contact_clicks_count,
        COALESCE(r.signup_count, 0) AS signup_count,
        COALESCE(r.referred_project_count, 0) AS referred_project_count
      FROM projects p
      LEFT JOIN (SELECT project_id, COUNT(*) AS views_count FROM project_public_views GROUP BY project_id) v ON v.project_id = p.id
      LEFT JOIN (SELECT project_id, COUNT(*) AS shares_count FROM project_shares GROUP BY project_id) s ON s.project_id = p.id
      LEFT JOIN (SELECT project_id, COUNT(*) AS leads_count FROM project_leads GROUP BY project_id) l ON l.project_id = p.id
      LEFT JOIN (SELECT project_id, COUNT(*) AS contact_clicks_count FROM project_visibility_events WHERE event_type = 'investor_interest' GROUP BY project_id) i ON i.project_id = p.id
      LEFT JOIN (
        SELECT project_id,
          SUM(CASE WHEN conversion_type = 'signup' THEN 1 ELSE 0 END) AS signup_count,
          SUM(CASE WHEN conversion_type = 'project' THEN 1 ELSE 0 END) AS referred_project_count
        FROM referrals
        WHERE project_id IS NOT NULL
        GROUP BY project_id
      ) r ON r.project_id = p.id
      WHERE p.public_status IS NULL OR p.public_status NOT IN ('private','draft','deleted','archived','rejected')
      ORDER BY (
        GREATEST(COALESCE(p.views_count, 0), COALESCE(v.views_count, 0)) +
        (GREATEST(COALESCE(p.shares_count, 0), COALESCE(s.shares_count, 0)) * 2) +
        (GREATEST(COALESCE(p.leads_count, 0), COALESCE(l.leads_count, 0)) * 10) +
        (COALESCE(i.contact_clicks_count, 0) * 10) +
        (COALESCE(r.signup_count, 0) * 5) +
        (COALESCE(r.referred_project_count, 0) * 20)
      ) DESC
      LIMIT 20
    `).catch(() => [[]]);

    const topProjects = projectRows.map((row) => {
      const viewsCount = Math.max(Number(row.stored_views_count || 0), Number(row.raw_views_count || 0));
      const sharesCount = Math.max(Number(row.stored_shares_count || 0), Number(row.raw_shares_count || 0));
      const leadsCount = Math.max(Number(row.stored_leads_count || 0), Number(row.raw_leads_count || 0));
      const contactClicksCount = Number(row.contact_clicks_count || 0);
      const signupCount = Number(row.signup_count || 0);
      const referredProjectCount = Number(row.referred_project_count || 0);
      return {
        id: String(row.id || ''),
        title: localizedProjectMetricTitle(row),
        sector: row.sector || null,
        country: row.country || null,
        views_count: viewsCount,
        shares_count: sharesCount,
        leads_count: leadsCount,
        contact_clicks_count: contactClicksCount,
        signup_count: signupCount,
        referred_project_count: referredProjectCount,
        viral_score: viewsCount + (sharesCount * 2) + (leadsCount * 10) + (contactClicksCount * 10) + (signupCount * 5) + (referredProjectCount * 20),
      };
    });

    const explanation = coefficient >= 1
      ? `كل مستخدم مُحيل يجلب ${coefficient.toFixed(2)} مستخدم جديد في المتوسط؛ هذا يعني أن حلقة النمو بدأت تدخل نطاق النمو الفيروسي.`
      : coefficient > 0
        ? `كل مستخدم مُحيل يجلب ${coefficient.toFixed(2)} مستخدم جديد في المتوسط؛ النمو موجود لكنه يحتاج رفع المشاركات والتحويلات للوصول إلى 1.0+.`
        : 'لم يتم تسجيل تحويلات إحالة كافية بعد لحساب نمو فيروسي فعلي.';

    res.json({
      data: {
        totals: {
          projects_count: Number(projectTotals?.projects_count || 0),
          views_count: Math.max(Number(projectTotals?.projects_views_count || 0), Number(viewTotals?.count || 0)),
          shares_count: Math.max(Number(projectTotals?.projects_shares_count || 0), Number(shareTotals?.count || 0)),
          leads_count: Math.max(Number(projectTotals?.projects_leads_count || 0), Number(leadTotals?.count || 0)),
          contact_clicks_count: Number(contactClicks?.count || 0),
          signups_count: Number(signupTotals?.count || 0),
          referred_projects_count: Number(referredProjectTotals?.count || 0),
        },
        viral_coefficient: {
          referrers_count: referrersCount,
          referred_users_count: referredUsersCount,
          coefficient,
          status: coefficientStatus,
          explanation,
        },
        top_projects: topProjects,
        traffic_sources: metricRows(trafficSourceRows, 'source'),
        sharing_platforms: metricRows(platformRows, 'platform'),
        sectors: metricRows(sectorRows, 'sector'),
        countries: metricRows(countryRows, 'country'),
        generated_at: new Date().toISOString(),
      }
    });
  } catch (error) {
    console.error('[public-project-growth-analytics]', error);
    res.status(500).json({ error: 'Unable to load public project analytics' });
  }
});

app.get('/referrals/code', requireViralSharingEnabled, requireAuth, async (req, res) => {
  const referral_code = await ensureReferralCode(pool, req.tenant.id, req.user.id);
  res.json({ data: { referral_code, user_id: req.user.id, tenant_id: req.tenant.id } });
});

app.post('/referrals/visit', requireViralSharingEnabled, optionalAuth, async (req, res) => {
  await ensureReferralLoopSchema(pool);
  const refCode = normalizeReferralCode(req.body.ref || req.body.referral_code || req.query?.ref);
  const visitorId = String(req.body.visitor_id || '').slice(0, 128) || null;
  const projectId = req.body.project_id ? String(req.body.project_id).slice(0, 64) : null;
  const source = String(req.body.source || 'project_share').slice(0, 128);
  const referrer = await getReferrerByCode(pool, refCode, req.tenant?.id);
  if (!referrer) return res.status(202).json({ ok: false, reason: 'invalid_referral_code' });
  if (req.user?.id && req.user.id === referrer.user_id) return res.status(202).json({ ok: false, reason: 'self_referral_ignored' });
  const id = await recordReferralVisit({ referrerUserId: referrer.user_id, visitorId, projectId, source, refCode, path: String(req.body.path || req.originalUrl || '').slice(0, 1000), country: clientCountry(req), req, metadata: { user_agent: req.headers['user-agent'] || '' } });
  await recordReferralAttribution(pool, {
    tenant_id: req.tenant?.id || referrer.tenant_id,
    event_type: 'visit',
    short_code: req.body.rl || req.query?.rl,
    referrer_user_id: referrer.user_id,
    visitor_id: visitorId,
    project_id: projectId,
    source,
    path: String(req.body.path || req.originalUrl || '').slice(0, 1000),
    query: { ...(req.query || {}), ...(req.body || {}) },
    ip: req.ip,
    user_agent: req.headers['user-agent'] || '',
    metadata: { referral_visit_id: id, ref_code: refCode },
  }).catch(() => undefined);
  res.status(201).json({ ok: true, data: { id, referrer_user_id: referrer.user_id } });
});

app.post('/referrals/convert/signup', requireViralSharingEnabled, requireAuth, async (req, res) => {
  await ensureReferralLoopSchema(pool);
  const refCode = normalizeReferralCode(req.body.ref || req.body.referral_code);
  const referrer = await getReferrerByCode(pool, refCode, req.tenant?.id);
  if (!referrer || referrer.user_id === req.user.id) return res.status(202).json({ ok: false, reason: 'invalid_referral_code' });
  await acceptReferralCode(pool, { tenant_id: req.tenant.id, referred_user_id: req.user.id, referral_code: refCode, metadata: { visitor_id: req.body.visitor_id || null, source: req.body.source || 'signup', referral_loop_table: true } }).catch(() => undefined);
  const id = await recordReferralConversion({ referrerUserId: referrer.user_id, referredUserId: req.user.id, visitorId: req.body.visitor_id, source: req.body.source || 'signup', refCode, conversionType: 'signup', pointsAwarded: 5, visibilityBoost: 5, metadata: { route: 'convert/signup' } });
  await recordReferralAttribution(pool, {
    tenant_id: req.tenant.id,
    event_type: 'signup',
    short_code: req.body.rl || req.query?.rl,
    referrer_user_id: referrer.user_id,
    referred_user_id: req.user.id,
    visitor_id: req.body.visitor_id,
    source: req.body.source || 'signup',
    path: String(req.body.path || req.originalUrl || '').slice(0, 1000),
    query: { ...(req.query || {}), ...(req.body || {}) },
    ip: req.ip,
    user_agent: req.headers['user-agent'] || '',
    metadata: { referral_conversion_id: id, ref_code: refCode },
  }).catch(() => undefined);
  const originalProjectId = await getLatestSharedProjectForReferral({ refCode, visitorId: req.body.visitor_id });
  if (originalProjectId) {
    await awardProjectVisibility({ projectId: originalProjectId, eventType: 'signup', points: 5, tenantId: req.tenant?.id, actorUserId: req.user.id, visitorId: req.body.visitor_id, source: req.body.source || 'signup', sourceId: req.user.id, metadata: { ref_code: refCode, referral_conversion_id: id } }).catch(() => undefined);
  }
  res.status(201).json({ ok: true, data: { id, points_awarded: 5, visibility_boost: 5, referrer_user_id: referrer.user_id, project_id: originalProjectId } });
});

app.post('/referrals/convert/project', requireViralSharingEnabled, requireAuth, async (req, res) => {
  await ensureReferralLoopSchema(pool);
  const refCode = normalizeReferralCode(req.body.ref || req.body.referral_code);
  const projectId = req.body.project_id ? String(req.body.project_id).slice(0, 64) : null;
  const referrer = await getReferrerByCode(pool, refCode, req.tenant?.id);
  if (!referrer || referrer.user_id === req.user.id) return res.status(202).json({ ok: false, reason: 'invalid_referral_code' });
  const id = await recordReferralConversion({ referrerUserId: referrer.user_id, referredUserId: req.user.id, visitorId: req.body.visitor_id, projectId, source: req.body.source || 'project_created', refCode, conversionType: 'project', pointsAwarded: 20, visibilityBoost: 20, metadata: { route: 'convert/project' } });
  await recordReferralAttribution(pool, {
    tenant_id: req.tenant.id,
    event_type: 'project_created',
    short_code: req.body.rl || req.query?.rl,
    referrer_user_id: referrer.user_id,
    referred_user_id: req.user.id,
    visitor_id: req.body.visitor_id,
    project_id: projectId,
    source: req.body.source || 'project_created',
    path: String(req.body.path || req.originalUrl || '').slice(0, 1000),
    query: { ...(req.query || {}), ...(req.body || {}) },
    ip: req.ip,
    user_agent: req.headers['user-agent'] || '',
    metadata: { referral_conversion_id: id, ref_code: refCode },
  }).catch(() => undefined);
  const originalProjectId = await getLatestSharedProjectForReferral({ refCode, visitorId: req.body.visitor_id });
  const visibilityProjectId = originalProjectId || projectId;
  if (visibilityProjectId) {
    await awardProjectVisibility({ projectId: visibilityProjectId, eventType: 'referred_project', points: 20, tenantId: req.tenant?.id, actorUserId: req.user.id, visitorId: req.body.visitor_id, source: req.body.source || 'project_created', sourceId: projectId || req.user.id, metadata: { ref_code: refCode, referral_conversion_id: id, new_project_id: projectId } }).catch(() => undefined);
  }
  await acceptReferralCode(pool, { tenant_id: req.tenant.id, referred_user_id: req.user.id, referral_code: refCode, metadata: { visitor_id: req.body.visitor_id || null, project_id: projectId, source: 'project_created' } }).catch(() => undefined);
  res.status(201).json({ ok: true, data: { id, points_awarded: 20, visibility_boost: 20, referrer_user_id: referrer.user_id, project_id: visibilityProjectId } });
});


app.get('/visibility/projects/scores', optionalAuth, async (_req, res) => {
  await ensureVisibilityScoreSchema(pool);
  const [rows] = await pool.execute(
    `SELECT project_id, tenant_id, total_score, visit_points, signup_points, investor_interest_points, referred_project_points,
            visit_count, signup_count, investor_interest_count, referred_project_count, last_activity_at
     FROM project_visibility_scores
     ORDER BY total_score DESC, last_activity_at DESC
     LIMIT 500`
  );
  res.json({ data: rows.map((row) => ({
    ...row,
    total_score: Number(row.total_score || 0),
    visit_count: Number(row.visit_count || 0),
    signup_count: Number(row.signup_count || 0),
    investor_interest_count: Number(row.investor_interest_count || 0),
    referred_project_count: Number(row.referred_project_count || 0),
    badges: {
      active_project: Number(row.total_score || 0) >= 15 || Boolean(row.last_activity_at),
      most_shared: Number(row.signup_count || 0) + Number(row.referred_project_count || 0) >= 3 || Number(row.referred_project_points || 0) >= 20,
      most_viewed: Number(row.visit_count || 0) >= 20 || Number(row.visit_points || 0) >= 20,
    }
  })) });
});

app.get('/visibility/project/:id', optionalAuth, async (req, res) => {
  await ensureVisibilityScoreSchema(pool);
  res.json({ data: await getProjectVisibilityScore(String(req.params.id).slice(0, 64)) });
});

app.post('/visibility/investor-interest', optionalAuth, async (req, res) => {
  await ensureVisibilityScoreSchema(pool);
  const projectId = req.body.project_id ? String(req.body.project_id).slice(0, 64) : '';
  if (!projectId) return res.status(400).json({ error: 'project_id is required' });
  const project = await findRow(pool, 'projects', projectId, req.tenant).catch(() => null);
  if (project?.author_id && req.user?.id && project.author_id === req.user.id) return res.status(202).json({ ok: false, reason: 'owner_interest_ignored' });
  const visitorId = String(req.body.visitor_id || '').slice(0, 128) || null;
  const actorUserId = req.user?.id || null;
  const lead = await recordProjectLead({
    projectId,
    name: req.body.name,
    email: req.body.email,
    phone: req.body.phone,
    message: req.body.message,
    leadType: req.body.lead_type || 'investor',
    source: req.body.source || 'public_project_contact',
    refCode: req.body.ref || req.body.ref_code,
  }).catch(() => null);
  const interestRefCode = normalizeReferralCode(req.body.ref || req.body.ref_code || req.query?.ref);
  const interestReferrer = interestRefCode ? await getReferrerByCode(pool, interestRefCode, req.tenant?.id || project?.tenant_id).catch(() => null) : null;
  if (interestReferrer && (!req.user?.id || interestReferrer.user_id !== req.user.id)) {
    await recordReferralAttribution(pool, {
      tenant_id: req.tenant?.id || project?.tenant_id || interestReferrer.tenant_id,
      event_type: 'visit',
      short_code: req.body.rl || req.query?.rl,
      referrer_user_id: interestReferrer.user_id,
      referred_user_id: req.user?.id || null,
      visitor_id: visitorId,
      project_id: projectId,
      source: req.body.source || 'public_project_contact',
      path: String(req.body.path || req.originalUrl || '').slice(0, 1000),
      query: { ...(req.query || {}), ...(req.body || {}) },
      ip: req.ip,
      user_agent: req.headers['user-agent'] || '',
      metadata: { lead_id: lead?.id || null, ref_code: interestRefCode, untrusted_conversion_candidate: normalizeLeadType(req.body.lead_type || 'investor') === 'partner' ? 'partner_interest' : 'investor_interest', review_required: true },
    }).catch(() => undefined);
  }
  const result = await awardProjectVisibility({
    projectId,
    eventType: 'investor_interest',
    points: 10,
    tenantId: req.tenant?.id || project?.tenant_id || null,
    actorUserId,
    visitorId,
    source: String(req.body.source || 'public_project_contact').slice(0, 128),
    sourceId: lead?.id || actorUserId || visitorId || req.ip,
    metadata: { route: 'visibility/investor-interest', user_agent: req.headers['user-agent'] || '', lead_id: lead?.id || null }
  });
  res.status(result.awarded ? 201 : 202).json({ ok: result.awarded, data: { ...result, score: await getProjectVisibilityScore(projectId) } });
});

app.get(['/api/og/project/:slug/qr.svg', '/api/og/project/:slug/qr'], requirePublicProjectPagesEnabled, async (req, res) => {
  try {
    const lang = ['ar', 'en', 'fr'].includes(String(req.query.lang || '')) ? String(req.query.lang) : 'ar';
    const project = await findPublicProjectByShareSlug(req.params.slug);
    if (!project) return res.status(404).type('text/plain').send('Project not found');
    const svg = await buildProjectQrSvg(project, lang);
    const filename = `${getProjectShareSlug(project, lang)}-qr-code.svg`;
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
    res.setHeader('Content-Disposition', req.query.download ? `attachment; filename="${filename}"` : `inline; filename="${filename}"`);
    return res.send(svg);
  } catch (error) {
    console.error('[project-qr-code]', error);
    return res.status(500).type('text/plain').send('Unable to generate project QR code');
  }
});

app.get(['/api/og/project/:slug', '/api/og/project/:slug.svg'], requirePublicProjectPagesEnabled, async (req, res) => {
  try {
    const lang = ['ar', 'en', 'fr'].includes(String(req.query.lang || '')) ? String(req.query.lang) : 'ar';
    const project = await findPublicProjectByShareSlug(req.params.slug);
    if (!project) return res.status(404).type('text/plain').send('Project not found');
    const svg = await buildProjectOgSvg(project, lang);
    const filename = `${getProjectShareSlug(project, lang)}-share-card.svg`;
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
    res.setHeader('Content-Disposition', req.query.download ? `attachment; filename="${filename}"` : `inline; filename="${filename}"`);
    return res.send(svg);
  } catch (error) {
    console.error('[og-project-card]', error);
    return res.status(500).type('text/plain').send('Unable to generate project card');
  }
});


function normalizeTrendingProject(row, scoreMap, weeklyMap) {
  const id = String(row.id || '');
  const score = scoreMap.get(id) || {};
  const weekly = weeklyMap.get(id) || {};
  const total = Number(score.total_score || 0);
  const visitCount = Number(score.visit_count || 0);
  const signupCount = Number(score.signup_count || 0);
  const referredProjectCount = Number(score.referred_project_count || 0);
  const visitPoints = Number(score.visit_points || 0);
  const referredProjectPoints = Number(score.referred_project_points || 0);
  return {
    ...row,
    id,
    weekly_visit_count: Number(weekly.weekly_visit_count || 0),
    weekly_visit_points: Number(weekly.weekly_visit_points || 0),
    visibility_score: {
      project_id: id,
      total_score: total,
      visit_points: visitPoints,
      signup_points: Number(score.signup_points || 0),
      investor_interest_points: Number(score.investor_interest_points || 0),
      referred_project_points: referredProjectPoints,
      visit_count: visitCount,
      signup_count: signupCount,
      investor_interest_count: Number(score.investor_interest_count || 0),
      referred_project_count: referredProjectCount,
      last_activity_at: score.last_activity_at || null,
      badges: {
        active_project: total >= 15 || Boolean(score.last_activity_at),
        most_shared: signupCount + referredProjectCount >= 3 || referredProjectPoints >= 20,
        most_viewed: visitCount >= 20 || visitPoints >= 20,
      }
    }
  };
}

function projectSeekingInvestment(row) {
  const values = [row.funding_type, row.required_funding_type, row.funding_need, row.investment_type, row.finance_type, row.status, row.stage]
    .filter(Boolean)
    .map((value) => String(value).toLowerCase());
  return values.some((value) =>
    value.includes('invest') ||
    value.includes('fund') ||
    value.includes('seed') ||
    value.includes('تمويل') ||
    value.includes('استثمار') ||
    value.includes('مستثمر') ||
    value.includes('financement') ||
    value.includes('investisseur')
  );
}

async function getTrendingProjectsPayload() {
  await ensureVisibilityScoreSchema(pool);
  const [projectRows] = await pool.execute(
    `SELECT * FROM projects
     WHERE status IS NULL OR status NOT IN ('deleted','archived','rejected')
     ORDER BY created_at DESC
     LIMIT 500`
  );
  const [scoreRows] = await pool.execute(
    `SELECT project_id, tenant_id, total_score, visit_points, signup_points, investor_interest_points, referred_project_points,
            visit_count, signup_count, investor_interest_count, referred_project_count, last_activity_at
     FROM project_visibility_scores`
  );
  const [weeklyRows] = await pool.execute(
    `SELECT project_id, COUNT(*) AS weekly_visit_count, COALESCE(SUM(points), 0) AS weekly_visit_points
     FROM project_visibility_events
     WHERE event_type = 'visit' AND created_at >= UTC_TIMESTAMP() - INTERVAL 7 DAY
     GROUP BY project_id`
  );

  const scoreMap = new Map(scoreRows.map((row) => [String(row.project_id), row]));
  const weeklyMap = new Map(weeklyRows.map((row) => [String(row.project_id), row]));
  const projects = projectRows.map((row) => normalizeTrendingProject(row, scoreMap, weeklyMap));
  const byScore = (a, b) => Number(b.visibility_score?.total_score || 0) - Number(a.visibility_score?.total_score || 0) || String(b.created_at || '').localeCompare(String(a.created_at || ''));

  const mostViewedWeek = [...projects]
    .filter((project) => Number(project.weekly_visit_count || 0) > 0 || Number(project.visibility_score?.visit_count || 0) > 0)
    .sort((a, b) => Number(b.weekly_visit_count || 0) - Number(a.weekly_visit_count || 0) || Number(b.weekly_visit_points || 0) - Number(a.weekly_visit_points || 0) || byScore(a, b))
    .slice(0, 12);

  const mostShared = [...projects]
    .filter((project) => Number(project.visibility_score?.signup_count || 0) + Number(project.visibility_score?.referred_project_count || 0) > 0 || Number(project.visibility_score?.referred_project_points || 0) > 0)
    .sort((a, b) => (Number(b.visibility_score?.signup_count || 0) + Number(b.visibility_score?.referred_project_count || 0)) - (Number(a.visibility_score?.signup_count || 0) + Number(a.visibility_score?.referred_project_count || 0)) || byScore(a, b))
    .slice(0, 12);

  const seekingInvestment = [...projects]
    .filter(projectSeekingInvestment)
    .sort(byScore)
    .slice(0, 12);

  const newest = [...projects]
    .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
    .slice(0, 12);

  const sectorGroups = new Map();
  [...projects].sort(byScore).forEach((project) => {
    const sector = String(project.sector || 'general').trim() || 'general';
    if (!sectorGroups.has(sector)) sectorGroups.set(sector, []);
    if (sectorGroups.get(sector).length < 6) sectorGroups.get(sector).push(project);
  });

  return {
    most_viewed_week: mostViewedWeek,
    most_shared: mostShared,
    seeking_investment: seekingInvestment,
    newest,
    by_sector: Array.from(sectorGroups.entries()).slice(0, 12).map(([sector, rows]) => ({ sector, projects: rows })),
  };
}

app.get('/visibility/projects/trending', optionalAuth, async (_req, res) => {
  try {
    res.json({ data: await getTrendingProjectsPayload() });
  } catch (error) {
    console.error('[trending-projects]', error);
    res.status(500).json({ error: 'Unable to load trending projects' });
  }
});



const SITEMAP_LANGS = ['ar', 'en', 'fr'];
const SITEMAP_LANG_PATHS = {
  ar: '',
  en: '/en',
  fr: '/fr',
};

function getPrimaryOrigin() {
  return APP_ORIGIN.split(',')[0].trim().replace(/\/$/, '') || 'http://localhost:5173';
}

function xmlEscape(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatSitemapDate(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return new Date().toISOString().slice(0, 10);
  return date.toISOString().slice(0, 10);
}

function sendXml(res, xml) {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=900, s-maxage=900');
  return res.send(xml);
}

function sitemapUrl(loc, { lastmod, changefreq = 'weekly', priority = '0.7', alternates = [] } = {}) {
  const alternateXml = alternates.map((item) => `\n    <xhtml:link rel="alternate" hreflang="${xmlEscape(item.hreflang)}" href="${xmlEscape(item.href)}" />`).join('');
  return `  <url>\n    <loc>${xmlEscape(loc)}</loc>${alternateXml}\n    <lastmod>${xmlEscape(lastmod || formatSitemapDate())}</lastmod>\n    <changefreq>${xmlEscape(changefreq)}</changefreq>\n    <priority>${xmlEscape(priority)}</priority>\n  </url>`;
}

function sitemapUrlSet(items, { withAlternates = false } = {}) {
  const xmlns = withAlternates
    ? 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml"'
    : 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset ${xmlns}>\n${items.join('\n')}\n</urlset>`;
}

function sitemapIndex(items) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items.map((item) => `  <sitemap>\n    <loc>${xmlEscape(item.loc)}</loc>\n    <lastmod>${xmlEscape(item.lastmod || formatSitemapDate())}</lastmod>\n  </sitemap>`).join('\n')}\n</sitemapindex>`;
}

function isProjectPublic(row) {
  const status = String(row?.status || row?.project_status || row?.visibility || '').toLowerCase();
  return !['draft', 'private', 'deleted', 'archived', 'rejected'].includes(status);
}

async function listPublicProjectsForSitemap() {
  const tenant = await getDefaultTenant(pool);
  const rows = await listRows(pool, 'projects', tenant);
  return rows.filter(isProjectPublic);
}

function projectAlternateLinksForSitemap(project) {
  const origin = getPrimaryOrigin();
  return [
    { hreflang: 'ar', href: buildProjectShareUrl(project, 'ar', origin) },
    { hreflang: 'en', href: buildProjectShareUrl(project, 'en', origin) },
    { hreflang: 'fr', href: buildProjectShareUrl(project, 'fr', origin) },
    { hreflang: 'x-default', href: buildProjectShareUrl(project, 'ar', origin) },
  ];
}

function buildStaticSitemap() {
  const origin = getPrimaryOrigin();
  const routes = [
    { path: '/', priority: '1.0', changefreq: 'daily' },
    { path: '/projects', priority: '0.8', changefreq: 'daily' },
    { path: '/contact', priority: '0.5', changefreq: 'monthly' },
    { path: '/login', priority: '0.3', changefreq: 'monthly' },
  ];
  return sitemapUrlSet(routes.map((route) => sitemapUrl(`${origin}${route.path}`, route)));
}

function buildSeoSitemap(lang = 'ar') {
  const origin = getPrimaryOrigin();
  const prefix = SITEMAP_LANG_PATHS[lang] || '';
  const trendingPath = lang === 'fr' ? '/fr/projets-tendance' : `${prefix}/trending-projects`;
  const routes = [
    { path: trendingPath, priority: '0.9', changefreq: 'daily' },
  ];
  return sitemapUrlSet(routes.map((route) => sitemapUrl(`${origin}${route.path}`, route)));
}

async function buildProjectsSitemap(lang = 'ar') {
  const origin = getPrimaryOrigin();
  const projects = await listPublicProjectsForSitemap();
  const urls = projects.map((project) => sitemapUrl(buildProjectShareUrl(project, lang, origin), {
    lastmod: formatSitemapDate(project.updated_at || project.created_at),
    changefreq: 'daily',
    priority: '0.8',
    alternates: projectAlternateLinksForSitemap(project),
  }));
  return sitemapUrlSet(urls, { withAlternates: true });
}

app.get(['/sitemap.xml', '/sitemap-index.xml'], async (_req, res) => {
  const origin = getPrimaryOrigin();
  const today = formatSitemapDate();
  const sitemaps = [
    { loc: `${origin}/sitemap-static.xml`, lastmod: today },
    { loc: `${origin}/sitemap-seo-ar.xml`, lastmod: today },
    { loc: `${origin}/sitemap-seo-en.xml`, lastmod: today },
    { loc: `${origin}/sitemap-seo-fr.xml`, lastmod: today },
  ];
  const defaultTenant = await getDefaultTenant(pool);
  if (await featureEnabledForTenant('public_project_pages', defaultTenant)) {
    sitemaps.push(
      { loc: `${origin}/sitemap-projects-ar.xml`, lastmod: today },
      { loc: `${origin}/sitemap-projects-en.xml`, lastmod: today },
      { loc: `${origin}/sitemap-projects-fr.xml`, lastmod: today },
    );
  }
  return sendXml(res, sitemapIndex(sitemaps));
});

app.get('/sitemap-static.xml', (_req, res) => sendXml(res, buildStaticSitemap()));
app.get('/sitemap-seo-ar.xml', (_req, res) => sendXml(res, buildSeoSitemap('ar')));
app.get('/sitemap-seo-en.xml', (_req, res) => sendXml(res, buildSeoSitemap('en')));
app.get('/sitemap-seo-fr.xml', (_req, res) => sendXml(res, buildSeoSitemap('fr')));
app.get('/sitemap-projects-ar.xml', requirePublicProjectPagesEnabled, async (_req, res) => sendXml(res, await buildProjectsSitemap('ar')));
app.get('/sitemap-projects-en.xml', requirePublicProjectPagesEnabled, async (_req, res) => sendXml(res, await buildProjectsSitemap('en')));
app.get('/sitemap-projects-fr.xml', requirePublicProjectPagesEnabled, async (_req, res) => sendXml(res, await buildProjectsSitemap('fr')));

app.get('/robots.txt', (_req, res) => {
  const origin = getPrimaryOrigin();
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  return res.send(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap-index.xml\n`);
});

app.get('/health', async (_req, res) => {
  await pool.query('SELECT 1');
  const tenant = await getDefaultTenant(pool);
  res.json({ ok: true, database: 'mysql', policy_engine: 'enabled', saas: 'enabled', enterprise_auth: 'enabled', feature_control: 'enabled', rewards: process.env.REWARDS_ENABLED === 'false' ? 'disabled' : 'enabled', default_tenant: tenant?.slug, timestamp: new Date().toISOString() });
});

app.get('/features/catalog', optionalAuth, async (_req, res, next) => {
  try { res.json({ data: await listFeatureCatalog(pool) }); } catch (error) { next(error); }
});

app.get('/features/effective', optionalAuth, async (req, res, next) => {
  try {
    const keys = String(req.query.keys || '').split(',').map((key) => key.trim()).filter(Boolean);
    const tenant = await resolveRequestTenant(req);
    const features = await evaluateFeatureSet(pool, { tenant, user: req.user || null, keys: keys.length ? keys : undefined, includeTrace: req.query.trace === 'true' });
    res.json({ data: { tenant: publicTenant(tenant), plan_code: tenant?.plan_code || null, features } });
  } catch (error) { next(error); }
});

app.get('/features/:featureKey', optionalAuth, async (req, res, next) => {
  try {
    const tenant = await resolveRequestTenant(req);
    const decision = await evaluateFeature(pool, { featureKey: req.params.featureKey, tenant, user: req.user || null });
    res.json({ data: publicFeatureDecision(decision) });
  } catch (error) { next(error); }
});


app.get('/auth/sso/providers', async (req, res, next) => {
  try {
    const tenant = await resolveTenant(pool, req, null);
    if (!(await featureEnabledForTenant('sso', tenant))) return res.json({ data: [] });
    const providers = await listPublicSsoProviders(pool, {
      email: req.query.email,
      tenant_id: req.query.tenant_id,
      tenant_slug: req.query.tenant_slug,
    });
    res.json({ data: providers });
  } catch (error) { next(error); }
});

app.get('/auth/sso/:providerId/start', async (req, res, next) => {
  try {
    const provider = await getIdentityProvider(pool, req.params.providerId);
    if (!provider || provider.status !== 'active') return res.status(404).json({ error: 'SSO provider not found' });
    const providerTenant = await getTenantById(pool, provider.tenant_id);
    try { await assertFeatureEnabled(pool, { featureKey: 'sso', tenant: providerTenant }); } catch (error) { if (error.feature) return sendFeatureDisabled(res, error.feature, { publicNotFound: true }); throw error; }
    const start = await createSsoStart(pool, provider, req, req.query.redirect_to || '/');
    await auditEnterpriseAuth(pool, { tenant_id: provider.tenant_id, event_type: 'sso.start', target_type: 'identity_provider', target_id: provider.id, ip_address: req.ip, metadata: { type: provider.type } });
    if (req.query.format === 'json') return res.json({ data: { redirect_url: start.redirect_url } });
    return res.redirect(start.redirect_url);
  } catch (error) { next(error); }
});

app.get('/auth/sso/callback', async (req, res, next) => {
  try {
    if (req.query.error) return res.redirect(appRedirectWithSession('/auth', { error: String(req.query.error_description || req.query.error) }));
    const stateRow = await consumeSsoState(pool, req.query.state);
    if (!stateRow) return res.status(401).json({ error: 'Invalid or expired SSO state' });
    const provider = await getIdentityProvider(pool, stateRow.provider_id, stateRow.tenant_id);
    if (!provider || provider.status !== 'active') return res.status(404).json({ error: 'SSO provider not found' });
    const providerTenant = await getTenantById(pool, provider.tenant_id);
    try { await assertFeatureEnabled(pool, { featureKey: 'sso', tenant: providerTenant }); } catch (error) { if (error.feature) return sendFeatureDisabled(res, error.feature, { publicNotFound: true }); throw error; }
    const rawProfile = await exchangeOAuthCode(provider, stateRow, req.query.code, req);
    const normalizedProfile = normalizeSsoProfile(provider, rawProfile);
    const provisioned = await upsertEnterpriseUser(pool, { tenantId: provider.tenant_id, provider, normalizedProfile, source: 'sso' });
    const user = await getUserById(provisioned.user_id);
    const tenant = await getTenantById(pool, provider.tenant_id);
    const tenants = await listUserTenants(pool, user.id);
    const mfaFeature = await evaluateFeature(pool, { featureKey: 'mfa', tenant, user });
    const mfa = mfaFeature.enabled ? await shouldRequireMfa(pool, tenant.id, user.id) : { required: false, methods: [] };
    if (mfa.required && !String(provider.metadata?.sso_satisfies_mfa || '').toLowerCase().match(/^(true|1|yes)$/)) {
      const factorType = mfa.methods.includes('totp') ? 'totp' : 'email_otp';
      const challenge = await createMfaChallenge(pool, { tenantId: tenant.id, userId: user.id, factorType, purpose: 'login', metadata: { method: 'sso', provider_id: provider.id } });
      if (challenge.otp) await sendMfaCodeEmail(user.email, challenge.otp).catch(() => undefined);
      const payload = { mfa_required: true, challenge_id: challenge.id, methods: mfa.methods, tenant: publicTenant(tenant), user: publicUser(user) };
      return res.redirect(appRedirectWithSession('/auth', payload));
    }
    const session = await signEnterpriseSession(user, tenant, tenants, { method: provider.type, amr: [provider.type], mfaVerified: Boolean(provider.metadata?.sso_satisfies_mfa) });
    await auditEnterpriseAuth(pool, { tenant_id: tenant.id, actor_user_id: user.id, event_type: 'sso.login', target_type: 'identity_provider', target_id: provider.id, ip_address: req.ip, metadata: { groups: normalizedProfile.groups, matched_roles: provisioned.mapped_roles } });
    setAuthCookie(res, session.access_token);
    return res.redirect(appRedirectWithSession(stateRow.redirect_to || '/', session));
  } catch (error) { next(error); }
});

app.post('/auth/sso/saml/acs', async (req, res, next) => {
  try {
    const stateRow = await consumeSsoState(pool, req.body.RelayState || req.query.RelayState || req.query.state);
    if (!stateRow) return res.status(401).json({ error: 'Invalid or expired SAML relay state' });
    const provider = await getIdentityProvider(pool, req.query.provider_id || stateRow.provider_id, stateRow.tenant_id);
    if (!provider || provider.type !== 'saml' || provider.status !== 'active') return res.status(404).json({ error: 'SAML provider not found' });
    const providerTenant = await getTenantById(pool, provider.tenant_id);
    try { await assertFeatureEnabled(pool, { featureKey: 'sso', tenant: providerTenant }); } catch (error) { if (error.feature) return sendFeatureDisabled(res, error.feature, { publicNotFound: true }); throw error; }
    const settings = await getTenantEnterpriseSettings(pool, provider.tenant_id);
    const verifiedHeaderName = String(provider.metadata?.verified_header || process.env.SAML_VERIFIED_HEADER || '').toLowerCase();
    const proxyVerified = verifiedHeaderName && String(req.headers[verifiedHeaderName] || '').toLowerCase() === 'true';
    if (settings.saml_requires_verified_proxy && !proxyVerified && process.env.NODE_ENV === 'production') {
      return res.status(403).json({ error: 'SAML assertion signature must be verified by a trusted SAML gateway/proxy' });
    }
    const xml = Buffer.from(String(req.body.SAMLResponse || ''), 'base64').toString('utf8');
    const rawProfile = parseSamlAttributes(xml);
    const normalizedProfile = normalizeSsoProfile(provider, rawProfile);
    const provisioned = await upsertEnterpriseUser(pool, { tenantId: provider.tenant_id, provider, normalizedProfile, source: 'sso' });
    const user = await getUserById(provisioned.user_id);
    const tenant = await getTenantById(pool, provider.tenant_id);
    const tenants = await listUserTenants(pool, user.id);
    const session = await signEnterpriseSession(user, tenant, tenants, { method: 'saml', amr: ['saml'], mfaVerified: Boolean(provider.metadata?.sso_satisfies_mfa) });
    await auditEnterpriseAuth(pool, { tenant_id: tenant.id, actor_user_id: user.id, event_type: 'saml.login', target_type: 'identity_provider', target_id: provider.id, ip_address: req.ip, metadata: { groups: normalizedProfile.groups, matched_roles: provisioned.mapped_roles } });
    setAuthCookie(res, session.access_token);
    return res.redirect(appRedirectWithSession(stateRow.redirect_to || '/', session));
  } catch (error) { next(error); }
});

app.post('/auth/mfa/verify', async (req, res, next) => {
  try {
    const result = await verifyMfaChallenge(pool, req.body.challenge_id || req.body.challengeId, req.body.code);
    const user = await getUserById(result.user_id);
    const tenant = await getTenantById(pool, result.tenant_id);
    const tenants = await listUserTenants(pool, user.id);
    const session = await signEnterpriseSession(user, tenant, tenants, { method: result.factor_type, amr: ['pwd', 'mfa'], mfaVerified: true });
    await auditEnterpriseAuth(pool, { tenant_id: tenant.id, actor_user_id: user.id, event_type: 'mfa.verify', target_type: 'mfa_challenge', target_id: req.body.challenge_id || req.body.challengeId, ip_address: req.ip, metadata: { factor_type: result.factor_type } });
    setAuthCookie(res, session.access_token);
    res.json({ session, user: publicUser(user) });
  } catch (error) { next(error); }
});

app.get('/auth/mfa/factors', requireAuth, requireFeatureEnabled('mfa'), async (req, res, next) => {
  try { res.json({ data: await listMfaFactors(pool, req.tenant.id, req.user.id) }); } catch (error) { next(error); }
});

app.post('/auth/mfa/totp/setup', requireAuth, requireFeatureEnabled('mfa'), async (req, res, next) => {
  try {
    const setup = await createTotpSetup(pool, { tenantId: req.tenant.id, userId: req.user.id, label: req.body.label, issuer: req.body.issuer || 'Ibtekar', accountName: req.user.email });
    await auditEnterpriseAuth(pool, { tenant_id: req.tenant.id, actor_user_id: req.user.id, event_type: 'mfa.totp.setup', target_type: 'mfa_factor', target_id: setup.id, ip_address: req.ip });
    res.status(201).json({ data: setup });
  } catch (error) { next(error); }
});

app.post('/auth/mfa/totp/confirm', requireAuth, requireFeatureEnabled('mfa'), async (req, res, next) => {
  try {
    const factor = await confirmTotpSetup(pool, { tenantId: req.tenant.id, userId: req.user.id, factorId: req.body.factor_id || req.body.factorId, code: req.body.code });
    await auditEnterpriseAuth(pool, { tenant_id: req.tenant.id, actor_user_id: req.user.id, event_type: 'mfa.totp.confirm', target_type: 'mfa_factor', target_id: factor.id, ip_address: req.ip });
    res.json({ data: factor });
  } catch (error) { next(error); }
});

app.delete('/auth/mfa/factors/:factorId', requireAuth, requireFeatureEnabled('mfa'), async (req, res, next) => {
  try {
    await disableMfaFactor(pool, { tenantId: req.tenant.id, userId: req.user.id, factorId: req.params.factorId });
    await auditEnterpriseAuth(pool, { tenant_id: req.tenant.id, actor_user_id: req.user.id, event_type: 'mfa.factor.disable', target_type: 'mfa_factor', target_id: req.params.factorId, ip_address: req.ip });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.get('/auth/permissions', requireAuth, async (req, res, next) => {
  try { res.json({ data: await getEffectivePermissions(pool, req.tenant.id, req.user.id) }); } catch (error) { next(error); }
});

app.get('/enterprise/auth/config', requireAuth, enterpriseAdminOnly, async (req, res, next) => {
  try {
    const [tokens] = await pool.execute('SELECT * FROM enterprise_scim_tokens WHERE tenant_id = :tenantId ORDER BY created_at DESC', { tenantId: req.tenant.id });
    res.json({ data: {
      policy: await getTenantEnterpriseSettings(pool, req.tenant.id),
      identity_providers: await listIdentityProviders(pool, req.tenant.id),
      mfa_factors: await listMfaFactors(pool, req.tenant.id, req.user.id),
      role_bindings: await listRoleBindings(pool, req.tenant.id),
      scim_tokens: tokens.map((token) => ({ id: token.id, name: token.name, scopes: safeJson(token.scopes, []), expires_at: token.expires_at, revoked_at: token.revoked_at, last_used_at: token.last_used_at, created_at: token.created_at })),
    } });
  } catch (error) { next(error); }
});

app.get('/enterprise/features', requireAuth, enterpriseAdminOnly, async (req, res, next) => {
  try {
    const [plans] = await pool.execute('SELECT code, name, monthly_price_cents, max_members, max_records FROM saas_plans ORDER BY monthly_price_cents ASC');
    res.json({ data: {
      tenant: publicTenant(req.tenant),
      catalog: await listFeatureCatalog(pool),
      effective: await evaluateFeatureSet(pool, { tenant: req.tenant, user: req.user, includeTrace: true }),
      tenant_overrides: await listTenantFeatureOverrides(pool, req.tenant.id),
      current_plan_entitlements: await listPlanFeatureEntitlements(pool, req.tenant.plan_code),
      plans,
    } });
  } catch (error) { next(error); }
});

app.put('/enterprise/features/overrides/:featureKey', requireAuth, enterpriseAdminOnly, async (req, res, next) => {
  try {
    const override = await upsertTenantFeatureOverride(pool, {
      tenantId: req.tenant.id,
      featureKey: req.params.featureKey,
      enabled: req.body.enabled,
      config: req.body.config,
      limits: req.body.limits,
      rollout: req.body.rollout,
      reason: req.body.reason || 'tenant_admin_override',
      expiresAt: req.body.expires_at || req.body.expiresAt,
      actorUserId: req.user.id,
    });
    const decision = await evaluateFeature(pool, { featureKey: req.params.featureKey, tenant: req.tenant, user: req.user });
    await auditEnterpriseAuth(pool, { tenant_id: req.tenant.id, actor_user_id: req.user.id, event_type: 'feature.tenant_override.upsert', target_type: 'feature', target_id: req.params.featureKey, ip_address: req.ip, metadata: { override, decision: publicFeatureDecision(decision) } });
    res.json({ data: { override, effective: publicFeatureDecision(decision) } });
  } catch (error) { next(error); }
});

app.delete('/enterprise/features/overrides/:featureKey', requireAuth, enterpriseAdminOnly, async (req, res, next) => {
  try {
    const result = await deleteTenantFeatureOverride(pool, req.tenant.id, req.params.featureKey);
    const decision = await evaluateFeature(pool, { featureKey: req.params.featureKey, tenant: req.tenant, user: req.user });
    await auditEnterpriseAuth(pool, { tenant_id: req.tenant.id, actor_user_id: req.user.id, event_type: 'feature.tenant_override.delete', target_type: 'feature', target_id: req.params.featureKey, ip_address: req.ip, metadata: { decision: publicFeatureDecision(decision) } });
    res.json({ data: { ...result, effective: publicFeatureDecision(decision) } });
  } catch (error) { next(error); }
});

app.get('/admin/features/plan-entitlements', requireAuth, platformAdminOnly, async (_req, res, next) => {
  try {
    const [plans] = await pool.execute('SELECT code, name, monthly_price_cents, max_members, max_records FROM saas_plans ORDER BY monthly_price_cents ASC');
    res.json({ data: { plans, catalog: await listFeatureCatalog(pool), entitlements: await listPlanFeatureEntitlements(pool) } });
  } catch (error) { next(error); }
});

app.put('/admin/features/plan-entitlements/:planCode/:featureKey', requireAuth, platformAdminOnly, async (req, res, next) => {
  try {
    const planCode = String(req.params.planCode || '').trim().toLowerCase();
    const [plans] = await pool.execute('SELECT code FROM saas_plans WHERE code = :planCode LIMIT 1', { planCode });
    if (!plans[0]) return res.status(404).json({ error: 'Plan not found' });
    const entitlement = await upsertPlanFeatureEntitlement(pool, {
      planCode,
      featureKey: req.params.featureKey,
      enabled: req.body.enabled,
      config: req.body.config,
      limits: req.body.limits,
    });
    await auditEnterpriseAuth(pool, { tenant_id: req.tenant.id, actor_user_id: req.user.id, event_type: 'feature.plan_entitlement.upsert', target_type: 'feature', target_id: req.params.featureKey, ip_address: req.ip, metadata: { plan_code: planCode, entitlement } });
    res.json({ data: entitlement });
  } catch (error) { next(error); }
});

app.patch('/enterprise/auth/policy', requireAuth, enterpriseAdminOnly, async (req, res, next) => {
  try {
    const policy = await updateTenantEnterpriseSettings(pool, req.tenant.id, req.body || {});
    await auditEnterpriseAuth(pool, { tenant_id: req.tenant.id, actor_user_id: req.user.id, event_type: 'enterprise.policy.update', target_type: 'tenant', target_id: req.tenant.id, ip_address: req.ip, metadata: policy });
    res.json({ data: policy });
  } catch (error) { next(error); }
});

app.get('/enterprise/idps', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('sso'), async (req, res, next) => {
  try { res.json({ data: await listIdentityProviders(pool, req.tenant.id) }); } catch (error) { next(error); }
});

app.post('/enterprise/idps', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('sso'), async (req, res, next) => {
  try {
    const provider = await createIdentityProvider(pool, req.tenant.id, req.body || {}, req.user.id);
    await auditEnterpriseAuth(pool, { tenant_id: req.tenant.id, actor_user_id: req.user.id, event_type: 'idp.create', target_type: 'identity_provider', target_id: provider.id, ip_address: req.ip, metadata: { type: provider.type } });
    res.status(201).json({ data: provider });
  } catch (error) { next(error); }
});

app.patch('/enterprise/idps/:providerId', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('sso'), async (req, res, next) => {
  try {
    const provider = await updateIdentityProvider(pool, req.tenant.id, req.params.providerId, req.body || {});
    if (!provider) return res.status(404).json({ error: 'Identity provider not found' });
    await auditEnterpriseAuth(pool, { tenant_id: req.tenant.id, actor_user_id: req.user.id, event_type: 'idp.update', target_type: 'identity_provider', target_id: provider.id, ip_address: req.ip });
    res.json({ data: provider });
  } catch (error) { next(error); }
});

app.delete('/enterprise/idps/:providerId', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('sso'), async (req, res, next) => {
  try {
    await deleteIdentityProvider(pool, req.tenant.id, req.params.providerId);
    await auditEnterpriseAuth(pool, { tenant_id: req.tenant.id, actor_user_id: req.user.id, event_type: 'idp.disable', target_type: 'identity_provider', target_id: req.params.providerId, ip_address: req.ip });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.get('/enterprise/scim/tokens', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('scim'), async (req, res, next) => {
  try {
    const [tokens] = await pool.execute('SELECT * FROM enterprise_scim_tokens WHERE tenant_id = :tenantId ORDER BY created_at DESC', { tenantId: req.tenant.id });
    res.json({ data: tokens.map((token) => ({ id: token.id, name: token.name, scopes: safeJson(token.scopes, []), expires_at: token.expires_at, revoked_at: token.revoked_at, last_used_at: token.last_used_at, created_at: token.created_at })) });
  } catch (error) { next(error); }
});

app.post('/enterprise/scim/tokens', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('scim'), async (req, res, next) => {
  try {
    const result = await createScimToken(pool, { tenantId: req.tenant.id, name: req.body.name, scopes: req.body.scopes, expiresInDays: req.body.expires_in_days ?? 365, createdBy: req.user.id });
    await auditEnterpriseAuth(pool, { tenant_id: req.tenant.id, actor_user_id: req.user.id, event_type: 'scim.token.create', target_type: 'scim_token', target_id: result.data.id, ip_address: req.ip });
    res.status(201).json(result);
  } catch (error) { next(error); }
});

app.delete('/enterprise/scim/tokens/:tokenId', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('scim'), async (req, res, next) => {
  try {
    await pool.execute('UPDATE enterprise_scim_tokens SET revoked_at = CURRENT_TIMESTAMP WHERE id = :tokenId AND tenant_id = :tenantId', { tokenId: req.params.tokenId, tenantId: req.tenant.id });
    await auditEnterpriseAuth(pool, { tenant_id: req.tenant.id, actor_user_id: req.user.id, event_type: 'scim.token.revoke', target_type: 'scim_token', target_id: req.params.tokenId, ip_address: req.ip });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.get('/enterprise/rbac/role-bindings', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('advanced_rbac'), async (req, res, next) => {
  try { res.json({ data: await listRoleBindings(pool, req.tenant.id) }); } catch (error) { next(error); }
});

app.post('/enterprise/rbac/role-bindings', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('advanced_rbac'), async (req, res, next) => {
  try {
    const binding = await upsertRoleBinding(pool, req.tenant.id, req.body || {});
    await auditEnterpriseAuth(pool, { tenant_id: req.tenant.id, actor_user_id: req.user.id, event_type: 'rbac.binding.upsert', target_type: 'role_binding', target_id: binding.id, ip_address: req.ip, metadata: binding });
    res.status(201).json({ data: binding });
  } catch (error) { next(error); }
});

app.delete('/enterprise/rbac/role-bindings/:bindingId', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('advanced_rbac'), async (req, res, next) => {
  try {
    await pool.execute('DELETE FROM enterprise_role_bindings WHERE id = :bindingId AND tenant_id = :tenantId', { bindingId: req.params.bindingId, tenantId: req.tenant.id });
    await auditEnterpriseAuth(pool, { tenant_id: req.tenant.id, actor_user_id: req.user.id, event_type: 'rbac.binding.delete', target_type: 'role_binding', target_id: req.params.bindingId, ip_address: req.ip });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

async function requireScimAuth(req, res, next) {
  try {
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    const auth = await authenticateScimToken(pool, token);
    if (!auth) return res.status(401).json({ schemas: ['urn:ietf:params:scim:api:messages:2.0:Error'], status: '401', detail: 'Invalid SCIM bearer token' });
    const decision = await evaluateFeature(pool, { featureKey: 'scim', tenant: auth.tenant });
    if (!decision.enabled) return sendScimError(res, 403, 'SCIM feature is disabled for this tenant', 'forbidden');
    req.scim = auth;
    req.tenant = auth.tenant;
    req.features = { ...(req.features || {}), scim: decision };
    return next();
  } catch (error) { return next(error); }
}

function sendScimError(res, status, detail, scimType = 'invalidValue') {
  return res.status(status).json({ schemas: ['urn:ietf:params:scim:api:messages:2.0:Error'], scimType, detail, status: String(status) });
}

app.get('/scim/v2/ServiceProviderConfig', requireScimAuth, (_req, res) => {
  res.json({ schemas: ['urn:ietf:params:scim:schemas:core:2.0:ServiceProviderConfig'], patch: { supported: true }, bulk: { supported: false, maxOperations: 0, maxPayloadSize: 0 }, filter: { supported: true, maxResults: 200 }, changePassword: { supported: false }, sort: { supported: false }, etag: { supported: false }, authenticationSchemes: [{ type: 'oauthbearertoken', name: 'Bearer Token', primary: true }] });
});

app.get('/scim/v2/Schemas', requireScimAuth, (_req, res) => {
  res.json({ schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'], totalResults: 1, Resources: [{ id: 'urn:ietf:params:scim:schemas:core:2.0:User', name: 'User' }] });
});

app.get('/scim/v2/ResourceTypes', requireScimAuth, (_req, res) => {
  res.json({ schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'], totalResults: 1, Resources: [{ id: 'User', name: 'User', endpoint: '/Users', schema: 'urn:ietf:params:scim:schemas:core:2.0:User' }] });
});

app.get('/scim/v2/Users', requireScimAuth, async (req, res, next) => {
  try { res.json(await listScimUsers(pool, req.scim.tenant_id, { filter: req.query.filter, startIndex: req.query.startIndex, count: req.query.count, baseUrl: apiOriginFromRequest(req) })); } catch (error) { next(error); }
});

app.post('/scim/v2/Users', requireScimAuth, async (req, res, next) => {
  try {
    const userId = await upsertScimUser(pool, req.scim.tenant_id, req.body || {}, { user_id: null });
    const resource = await getScimUser(pool, req.scim.tenant_id, userId, apiOriginFromRequest(req));
    res.status(201).json(resource);
  } catch (error) { if (error.status) return sendScimError(res, error.status, error.message, error.scimType); next(error); }
});

app.get('/scim/v2/Users/:userId', requireScimAuth, async (req, res, next) => {
  try {
    const resource = await getScimUser(pool, req.scim.tenant_id, req.params.userId, apiOriginFromRequest(req));
    if (!resource) return sendScimError(res, 404, 'User not found', 'notFound');
    res.json(resource);
  } catch (error) { next(error); }
});

app.put('/scim/v2/Users/:userId', requireScimAuth, async (req, res, next) => {
  try {
    const userId = await upsertScimUser(pool, req.scim.tenant_id, { ...req.body, id: req.params.userId }, { user_id: null });
    const resource = await getScimUser(pool, req.scim.tenant_id, userId, apiOriginFromRequest(req));
    res.json(resource);
  } catch (error) { if (error.status) return sendScimError(res, error.status, error.message, error.scimType); next(error); }
});

app.patch('/scim/v2/Users/:userId', requireScimAuth, async (req, res, next) => {
  try {
    const operations = Array.isArray(req.body.Operations) ? req.body.Operations : [];
    const patch = { id: req.params.userId };
    for (const op of operations) {
      const path = String(op.path || '').toLowerCase();
      if (!op.path && typeof op.value === 'object') Object.assign(patch, op.value);
      if (path === 'active') patch.active = op.value;
      if (path === 'displayname') patch.displayName = op.value;
      if (path === 'username') patch.userName = op.value;
      if (path === 'roles') patch.roles = op.value;
    }
    if (!patch.userName && !patch.emails) {
      const current = await getScimUser(pool, req.scim.tenant_id, req.params.userId, apiOriginFromRequest(req));
      if (!current) return sendScimError(res, 404, 'User not found', 'notFound');
      patch.userName = current.userName;
      patch.displayName = patch.displayName || current.displayName;
    }
    const userId = await upsertScimUser(pool, req.scim.tenant_id, patch, { user_id: null });
    const resource = await getScimUser(pool, req.scim.tenant_id, userId, apiOriginFromRequest(req));
    res.json(resource);
  } catch (error) { if (error.status) return sendScimError(res, error.status, error.message, error.scimType); next(error); }
});

app.delete('/scim/v2/Users/:userId', requireScimAuth, async (req, res, next) => {
  try { await deactivateScimUser(pool, req.scim.tenant_id, req.params.userId, { user_id: null }); res.status(204).send(); } catch (error) { next(error); }
});

app.get('/auth/session', requireAuth, async (req, res) => {
  const tenants = await listUserTenants(pool, req.user.id);
  const session = await signEnterpriseSession(req.user, req.tenant, tenants, {
    method: req.authClaims?.method || 'cookie',
    amr: req.authClaims?.amr || ['cookie'],
    mfaVerified: Boolean(req.authClaims?.mfa),
  });
  setAuthCookie(res, session.access_token);
  return res.json({ session, user: publicUser(req.user) });
});

app.post('/auth/logout', (_req, res) => {
  clearAuthCookie(res);
  return res.status(204).send();
});

app.post('/auth/signup', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const displayName = String(req.body.display_name || email).slice(0, 120);
  if (!email || password.length < 8) return res.status(400).json({ error: 'Valid email and password with at least 8 characters are required' });
  const password_hash = await bcrypt.hash(password, 12);
  const id = randomUUID();
  try {
    await pool.execute('INSERT INTO auth_users (id, email, password_hash, user_metadata) VALUES (:id, :email, :password_hash, CAST(:meta AS JSON))', { id, email, password_hash, meta: JSON.stringify({ display_name: displayName }) });
    const user = await getUserById(id);
    const tenant = await createTenantForUser(pool, user, { displayName: `${displayName} Workspace`, slug: req.body.tenant_slug || displayName });
    req.user = user;
    req.tenant = tenant;
    const profile = { id: randomUUID(), tenant_id: tenant.id, user_id: id, display_name: displayName, avatar_url: null, specialty: null, bio: null, points: 0, created_at: new Date().toISOString() };
    await persistRow('profiles', profile, req);
    const roles = [
      { id: randomUUID(), tenant_id: tenant.id, user_id: id, role: 'admin', created_at: new Date().toISOString() },
      { id: randomUUID(), tenant_id: tenant.id, user_id: id, role: 'innovator', created_at: new Date().toISOString() }
    ];
    for (const role of roles) await persistRow('user_roles', role, req);
    await ensureReferralCode(pool, tenant.id, id).catch(() => undefined);
    const referralCode = String(req.body.referral_code || req.body.ref || req.query?.ref || '').trim();
    if (referralCode) {
      await acceptReferralCode(pool, {
        tenant_id: tenant.id,
        referred_user_id: id,
        referral_code: referralCode,
        metadata: { accepted_during_signup: true }
      }).catch(() => undefined);
    }
    const tenants = await listUserTenants(pool, id);
    const session = await signEnterpriseSession(user, tenant, tenants, { method: 'pwd', amr: ['pwd'] });
    setAuthCookie(res, session.access_token);
    return res.json({ session, user: publicUser(user) });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email already registered' });
    throw error;
  }
});

app.post('/auth/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const [rows] = await pool.execute('SELECT * FROM auth_users WHERE email = :email AND disabled_at IS NULL LIMIT 1', { email });
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) return res.status(401).json({ error: 'Invalid email or password' });
  await pool.execute('UPDATE auth_users SET last_login_at = CURRENT_TIMESTAMP WHERE id = :id', { id: user.id });
  const normalizedUser = { ...user, user_metadata: safeJson(user.user_metadata, {}) };
  const tenant = await getPreferredTenant(pool, normalizedUser.id, req.headers['x-tenant-id'] || req.body.tenant_id, req.headers['x-tenant-slug'] || req.body.tenant_slug);
  const tenants = await listUserTenants(pool, normalizedUser.id);
  const enterprisePolicy = await getTenantEnterpriseSettings(pool, tenant.id);
  const ssoFeature = await evaluateFeature(pool, { featureKey: 'sso', tenant, user: normalizedUser });
  const emailDomain = String(normalizedUser.email || '').split('@').pop()?.toLowerCase() || '';
  const domainRequiresSso = ssoFeature.enabled && enterprisePolicy.sso_required && (!enterprisePolicy.sso_required_domains.length || enterprisePolicy.sso_required_domains.map((domain) => String(domain).toLowerCase()).includes(emailDomain));
  if (domainRequiresSso) {
    return res.status(403).json({
      error: 'SSO is required for this tenant',
      sso_required: true,
      providers: await listPublicSsoProviders(pool, { tenant_id: tenant.id, email: normalizedUser.email }).catch(() => []),
    });
  }
  const mfaFeature = await evaluateFeature(pool, { featureKey: 'mfa', tenant, user: normalizedUser });
  const mfa = mfaFeature.enabled ? await shouldRequireMfa(pool, tenant.id, normalizedUser.id) : { required: false, methods: [] };
  if (mfa.required) {
    const factorType = mfa.methods.includes('totp') ? 'totp' : 'email_otp';
    const challenge = await createMfaChallenge(pool, { tenantId: tenant.id, userId: normalizedUser.id, factorType, purpose: 'login', metadata: { method: 'pwd' } });
    if (challenge.otp) await sendMfaCodeEmail(normalizedUser.email, challenge.otp).catch(() => undefined);
    await auditEnterpriseAuth(pool, { tenant_id: tenant.id, actor_user_id: normalizedUser.id, event_type: 'mfa.challenge.created', target_type: 'mfa_challenge', target_id: challenge.id, ip_address: req.ip, metadata: { factor_type: factorType, policy_required: mfa.policy_required } });
    return res.status(202).json({ mfa_required: true, challenge_id: challenge.id, methods: mfa.methods, tenant: publicTenant(tenant), user: publicUser(normalizedUser) });
  }
  const session = await signEnterpriseSession(normalizedUser, tenant, tenants, { method: 'pwd', amr: ['pwd'] });
  setAuthCookie(res, session.access_token);
  return res.json({ session, user: publicUser(normalizedUser) });
});

app.post('/auth/reset-password', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email) return res.status(400).json({ error: 'Email is required' });
  const [rows] = await pool.execute('SELECT id, email FROM auth_users WHERE email = :email AND disabled_at IS NULL LIMIT 1', { email });
  const user = rows[0];
  if (user) {
    const { raw, hash } = createResetToken();
    await pool.execute('DELETE FROM password_reset_tokens WHERE user_id = :user_id OR expires_at < CURRENT_TIMESTAMP', { user_id: user.id });
    await pool.execute(
      'INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at) VALUES (:id, :user_id, :token_hash, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL :ttl MINUTE))',
      { id: randomUUID(), user_id: user.id, token_hash: hash, ttl: Number(process.env.PASSWORD_RESET_TTL_MINUTES || 60) }
    );
    await sendPasswordResetEmail(user.email, getResetUrl(raw));
  }
  res.status(202).json({ ok: true, message: 'If this email exists, a password reset link has been sent.' });
});

app.post('/auth/confirm-reset-password', async (req, res) => {
  const token = String(req.body.token || '');
  const password = String(req.body.password || '');
  if (!token || password.length < 8) return res.status(400).json({ error: 'Valid token and password with at least 8 characters are required' });
  const token_hash = createHash('sha256').update(token).digest('hex');
  const [tokens] = await pool.execute(
    'SELECT * FROM password_reset_tokens WHERE token_hash = :token_hash AND used_at IS NULL AND expires_at > CURRENT_TIMESTAMP LIMIT 1',
    { token_hash }
  );
  const reset = tokens[0];
  if (!reset) return res.status(400).json({ error: 'Invalid or expired reset token' });
  const password_hash = await bcrypt.hash(password, 12);
  await pool.execute('UPDATE auth_users SET password_hash = :password_hash WHERE id = :id', { password_hash, id: reset.user_id });
  await pool.execute('UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE id = :id', { id: reset.id });
  const user = await getUserById(reset.user_id);
  const tenant = await ensureUserTenant(pool, user);
  const tenants = await listUserTenants(pool, user.id);
  const session = await signEnterpriseSession(user, tenant, tenants, { method: 'password_reset', amr: ['pwd'] });
  setAuthCookie(res, session.access_token);
  res.json({ session, user: publicUser(user) });
});

app.patch('/auth/user', requireAuth, async (req, res) => {
  const updates = [];
  const params = { id: req.user.id };
  if (req.body.password) { updates.push('password_hash = :password_hash'); params.password_hash = await bcrypt.hash(String(req.body.password), 12); }
  if (req.body.data) { updates.push('user_metadata = CAST(:meta AS JSON)'); params.meta = JSON.stringify(req.body.data); }
  if (updates.length) await pool.execute(`UPDATE auth_users SET ${updates.join(', ')} WHERE id = :id`, params);
  const user = await getUserById(req.user.id);
  const tenants = await listUserTenants(pool, user.id);
  const session = await signEnterpriseSession(user, req.tenant, tenants, { method: 'pwd', amr: ['pwd'] });
  setAuthCookie(res, session.access_token);
  return res.json({ session, user: publicUser(user) });
});


app.get('/saas/plans', optionalAuth, async (_req, res) => {
  const [plans] = await pool.execute('SELECT code, name, monthly_price_cents, max_members, max_records, features FROM saas_plans ORDER BY monthly_price_cents ASC');
  const entitlementMap = await planFeaturesAsMap(pool);
  res.json({ data: plans.map((plan) => ({ ...plan, features: { ...safeJson(plan.features, {}), ...(entitlementMap[plan.code] || {}) } })) });
});

app.get('/saas/tenants', requireAuth, async (req, res) => {
  res.json({ data: await listUserTenants(pool, req.user.id) });
});

app.get('/saas/current', requireAuth, async (req, res) => {
  const tenants = await listUserTenants(pool, req.user.id);
  const features = await evaluateFeatureSet(pool, { tenant: req.tenant, user: req.user });
  res.json({ data: { tenant: publicTenant(req.tenant), membership: req.membership, tenants, features, can_manage: await canManageTenant(pool, req.user, req.tenant?.id) } });
});

app.post('/saas/tenants', requireAuth, async (req, res) => {
  const name = String(req.body.name || req.body.workspace_name || 'Workspace').slice(0, 160);
  const tenant = await createTenantForUser(pool, req.user, { name, displayName: name, slug: slugifyTenant(req.body.slug || name), plan: req.body.plan_code || 'free' });
  const tenants = await listUserTenants(pool, req.user.id);
  const session = await signEnterpriseSession(req.user, tenant, tenants, { method: 'tenant_switch', amr: req.authClaims?.amr || ['pwd'], mfaVerified: Boolean(req.authClaims?.mfa) });
  setAuthCookie(res, session.access_token);
  res.status(201).json({ data: tenant, session });
});

app.patch('/saas/current', requireAuth, tenantManagerOnly, async (req, res) => {
  const name = req.body.name ? String(req.body.name).slice(0, 160) : req.tenant.name;
  const settings = req.body.settings ? JSON.stringify(req.body.settings) : null;
  if (settings) {
    await pool.execute('UPDATE saas_tenants SET name = :name, settings = CAST(:settings AS JSON) WHERE id = :id', { id: req.tenant.id, name, settings });
  } else {
    await pool.execute('UPDATE saas_tenants SET name = :name WHERE id = :id', { id: req.tenant.id, name });
  }
  const tenant = await getTenantById(pool, req.tenant.id);
  res.json({ data: tenant });
});

app.get('/saas/members', requireAuth, async (req, res) => {
  if (!req.membership) return res.status(403).json({ error: 'Tenant membership required' });
  const [members] = await pool.execute(`SELECT m.id, m.user_id, u.email, u.user_metadata, m.role, m.status, m.created_at
    FROM saas_tenant_memberships m
    JOIN auth_users u ON u.id = m.user_id
    WHERE m.tenant_id = :tenant_id
    ORDER BY m.created_at ASC`, { tenant_id: req.tenant.id });
  res.json({ data: members.map((member) => ({ ...member, user_metadata: safeJson(member.user_metadata, {}) })) });
});

app.post('/saas/members', requireAuth, tenantManagerOnly, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const role = ['admin', 'security_admin', 'manager', 'member', 'viewer', 'billing'].includes(req.body.role) ? req.body.role : 'member';
  if (!email) return res.status(400).json({ error: 'Email is required' });
  const [users] = await pool.execute('SELECT id, email FROM auth_users WHERE email = :email AND disabled_at IS NULL LIMIT 1', { email });
  if (!users[0]) return res.status(404).json({ error: 'User must sign up before being added to a tenant' });
  await pool.execute(`INSERT INTO saas_tenant_memberships (id, tenant_id, user_id, role, status)
    VALUES (:id, :tenant_id, :user_id, :role, 'active')
    ON DUPLICATE KEY UPDATE role = VALUES(role), status = 'active'`, { id: randomUUID(), tenant_id: req.tenant.id, user_id: users[0].id, role });
  res.status(201).json({ data: { tenant_id: req.tenant.id, user_id: users[0].id, email, role, status: 'active' } });
});

app.delete('/saas/members/:userId', requireAuth, tenantManagerOnly, async (req, res) => {
  if (req.params.userId === req.user.id) return res.status(400).json({ error: 'Tenant owners cannot remove themselves from the active tenant' });
  await pool.execute('UPDATE saas_tenant_memberships SET status = \'disabled\' WHERE tenant_id = :tenant_id AND user_id = :user_id', { tenant_id: req.tenant.id, user_id: req.params.userId });
  res.json({ ok: true });
});

app.get('/saas/subscription', requireAuth, async (req, res) => {
  if (!req.membership) return res.status(403).json({ error: 'Tenant membership required' });
  const [rows] = await pool.execute('SELECT * FROM saas_subscriptions WHERE tenant_id = :tenant_id ORDER BY created_at DESC LIMIT 1', { tenant_id: req.tenant.id });
  res.json({ data: rows[0] ? { ...rows[0], metadata: safeJson(rows[0].metadata, {}) } : null });
});

app.patch('/saas/subscription', requireAuth, tenantManagerOnly, async (req, res) => {
  const plan = String(req.body.plan_code || 'free');
  const [plans] = await pool.execute('SELECT code FROM saas_plans WHERE code = :plan LIMIT 1', { plan });
  if (!plans[0]) return res.status(400).json({ error: 'Unknown plan' });
  await pool.execute('UPDATE saas_tenants SET plan_code = :plan WHERE id = :tenant_id', { plan, tenant_id: req.tenant.id });
  await pool.execute(`INSERT INTO saas_subscriptions (id, tenant_id, plan_code, status, metadata)
    VALUES (:id, :tenant_id, :plan, 'active', CAST(:metadata AS JSON))
    ON DUPLICATE KEY UPDATE plan_code = VALUES(plan_code), status = VALUES(status), metadata = VALUES(metadata)`, {
      id: randomUUID(), tenant_id: req.tenant.id, plan, metadata: JSON.stringify({ changed_by: req.user.id, changed_at: new Date().toISOString() })
    });
  res.json({ data: { tenant_id: req.tenant.id, plan_code: plan, status: 'active' } });
});

app.get('/realtime', requireAuth, async (req, res) => {
  const table = req.query.table ? assertIdentifier(String(req.query.table)) : '';
  if (table) assertKnownTable(table);
  const id = randomUUID();
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('event: connected\ndata: {"ok":true}\n\n');
  realtimeClients.set(id, {
    res,
    user: req.user,
    tenant: req.tenant,
    table,
    event: String(req.query.event || '*').toUpperCase(),
    filter: req.query.filter ? String(req.query.filter) : '',
  });
  const heartbeat = setInterval(() => res.write('event: heartbeat\ndata: {}\n\n'), 25000);
  req.on('close', () => {
    clearInterval(heartbeat);
    realtimeClients.delete(id);
  });
});

app.post('/db/:table/query', optionalAuth, async (req, res) => {
  const table = assertIdentifier(req.params.table);
  assertKnownTable(table);
  const requiredFeature = featureForTable(table);
  if (requiredFeature) {
    try { await requireRequestFeature(req, requiredFeature); } catch (error) { if (error.feature) return sendFeatureDisabled(res, error.feature); throw error; }
  }
  const action = req.body.action || 'select';

  if (action === 'select') {
    let rows = await listRows(pool, table, req.tenant);
    const allowedRows = [];
    for (const row of rows) if (await canSelect(pool, req.user, table, row, req.tenant)) allowedRows.push(maskSensitiveRow(table, row));
    rows = applyFilters(allowedRows, req.body.filters || []);
    for (const order of req.body.order || []) {
      rows.sort((a, b) => {
        const av = a[order.column] ?? '';
        const bv = b[order.column] ?? '';
        return (order.ascending === false ? -1 : 1) * String(av).localeCompare(String(bv), 'en', { numeric: true });
      });
    }
    const count = rows.length;
    if (typeof req.body.offset === 'number') rows = rows.slice(req.body.offset);
    if (typeof req.body.limit === 'number') rows = rows.slice(0, req.body.limit);
    rows = applySelect(rows, req.body.columns);
    if (req.body.head) return res.json({ data: null, count });
    if (req.body.single === 'single') return rows[0] ? res.json({ data: rows[0], count }) : res.status(404).json({ error: 'No row found' });
    if (req.body.single === 'maybeSingle') return res.json({ data: rows[0] || null, count });
    return res.json({ data: rows, count });
  }

  if (action === 'insert') {
    const payloads = Array.isArray(req.body.payload) ? req.body.payload : [req.body.payload];
    const inserted = [];
    for (const raw of payloads) {
      const row = normalizeRecord(table, raw, req.user, req.tenant);
      await assertActionAllowed(pool, req.user, table, 'insert', null, row, req.tenant);
      await persistRow(table, row, req);
      await broadcastRealtime(table, 'INSERT', row, null);
      await audit(req, table, 'insert', row.id, 'allowed');
      await safeRecordMutationReward(pool, req, table, 'insert', row, null);
      inserted.push(maskSensitiveRow(table, row));
    }
    return res.json({ data: req.body.single === 'single' ? inserted[0] : inserted, count: inserted.length });
  }

  let rows = await listRows(pool, table, req.tenant);
  rows = applyFilters(rows, req.body.filters || []);

  if (action === 'update') {
    const updated = [];
    for (const row of rows) {
      const next = { ...row, ...(req.body.payload || {}), id: row.id, updated_at: new Date().toISOString() };
      await assertActionAllowed(pool, req.user, table, 'update', row, next, req.tenant);
      await persistRow(table, next, req);
      await broadcastRealtime(table, 'UPDATE', next, row);
      await audit(req, table, 'update', row.id, 'allowed');
      await safeRecordMutationReward(pool, req, table, 'update', next, row);
      updated.push(maskSensitiveRow(table, next));
    }
    return res.json({ data: req.body.single === 'single' ? updated[0] || null : updated, count: updated.length });
  }

  if (action === 'delete') {
    for (const row of rows) {
      await assertActionAllowed(pool, req.user, table, 'delete', row, null, req.tenant);
      await pool.execute('DELETE FROM app_records WHERE id = :id AND table_name = :table AND tenant_id = :tenant_id', { id: row.id, table, tenant_id: req.tenant?.id || row.tenant_id });
      await broadcastRealtime(table, 'DELETE', null, row);
      await audit(req, table, 'delete', row.id, 'allowed');
    }
    return res.json({ data: rows.map((row) => maskSensitiveRow(table, row)), count: rows.length });
  }

  return res.status(400).json({ error: 'Unsupported action' });
});

app.post('/rpc/:name', requireAuth, async (req, res) => {
  const name = assertIdentifier(req.params.name);
  if (name === 'increment_campaign_amount') {
    try { await requireRequestFeature(req, 'crowdfunding'); } catch (error) { if (error.feature) return sendFeatureDisabled(res, error.feature); throw error; }
    const id = req.body.campaign_id || req.body.p_campaign_id;
    const amount = Number(req.body.amount || req.body.p_amount || 0);
    const campaign = await findRow(pool, 'crowdfunding_campaigns', id, req.tenant);
    if (!campaign) return res.status(404).json({ error: 'Campaign not found' });
    const pledge = {
      id: randomUUID(),
      campaign_id: id,
      backer_id: req.user.id,
      amount,
      created_at: new Date().toISOString()
    };
    pledge.tenant_id = req.tenant?.id;
    await assertActionAllowed(pool, req.user, 'crowdfunding_pledges', 'insert', null, pledge, req.tenant);
    await persistRow('crowdfunding_pledges', pledge, req);
    campaign.current_amount = Number(campaign.current_amount || 0) + amount;
    await persistRow('crowdfunding_campaigns', campaign, req);
    await broadcastRealtime('crowdfunding_pledges', 'INSERT', pledge, null);
    await broadcastRealtime('crowdfunding_campaigns', 'UPDATE', campaign, campaign);
    return res.json({ data: true });
  }
  if (name === 'get_user_conversations') {
    const participations = await listRows(pool, 'conversation_participants', req.tenant);
    const own = participations.filter((row) => row.user_id === req.user.id).map((row) => row.conversation_id);
    const conversations = [];
    for (const id of own) {
      const conversation = await findRow(pool, 'conversations', id, req.tenant);
      if (conversation && await canSelect(pool, req.user, 'conversations', conversation, req.tenant)) conversations.push(conversation);
    }
    return res.json({ data: conversations });
  }
  if (name === 'get_lab_reputation') {
    // Fetch an aggregated reputation profile for the Startup Lab. Bundles points, badges and recent events.
    try {
      await requireRequestFeature(req, 'startup_lab');
    } catch (error) {
      if (error.feature) return sendFeatureDisabled(res, error.feature);
      throw error;
    }
    const userId = req.body.p_user_id || req.body.user_id || req.user.id;
    // Retrieve the points record for the user
    const allPoints = await listRows(pool, 'user_points', req.tenant);
    const userPoints = allPoints.find((row) => row.user_id === userId);
    // Return null if no points record exists yet
    if (!userPoints) {
      return res.json({ data: null });
    }
    // Enforce row-level read access
    if (!(await canSelect(pool, req.user, 'user_points', userPoints, req.tenant))) {
      return res.status(403).json({ error: 'Access denied' });
    }
    const reputation = {
      user_id:        userPoints.user_id,
      points_ideas:   Number(userPoints.points_ideas   ?? 0),
      points_votes:   Number(userPoints.points_votes   ?? 0),
      points_projects:Number(userPoints.points_projects?? 0),
      points_teams:   Number(userPoints.points_teams   ?? 0),
      points_badges:  Number(userPoints.points_badges  ?? 0),
      total_points:   Number(userPoints.total_points   ?? 0),
      rank:           userPoints.rank ?? null,
      badges:         [],
      recent_events:  [],
    };
    // Gather badge definitions and earned badges
    const allUserBadges = await listRows(pool, 'user_lab_badges', req.tenant);
    const userBadgeRows = allUserBadges.filter((row) => row.user_id === userId);
    const allBadgeDefs   = await listRows(pool, 'lab_badges', req.tenant);
    const badges = [];
    for (const earned of userBadgeRows) {
      if (!(await canSelect(pool, req.user, 'user_lab_badges', earned, req.tenant))) continue;
      let def = null;
      if (earned.badge_id) def = allBadgeDefs.find((b) => b.id === earned.badge_id);
      if (!def && earned.badge_key) def = allBadgeDefs.find((b) => b.key === earned.badge_key);
      if (!def) continue;
      badges.push({
        badge_id:   def.id,
        key:        def.key,
        name:       def.name,
        description:def.description,
        icon:       def.icon,
        color_class:def.color_class,
        earned_at:  earned.earned_at,
      });
    }
    reputation.badges = badges;
    // Compile recent point events
    const allEvents = await listRows(pool, 'lab_point_events', req.tenant);
    const userEvents = [];
    for (const evt of allEvents) {
      if (evt.user_id !== userId) continue;
      if (!(await canSelect(pool, req.user, 'lab_point_events', evt, req.tenant))) continue;
      userEvents.push(evt);
    }
    userEvents.sort((a, b) => {
      const ta = new Date(a.created_at).getTime();
      const tb = new Date(b.created_at).getTime();
      return tb - ta;
    });
    const recent = userEvents.slice(0, 20).map((evt) => ({
      event_type:  evt.event_type,
      points:      Number(evt.points ?? 0),
      description: evt.description ?? null,
      created_at:  evt.created_at,
    }));
    reputation.recent_events = recent;
    return res.json({ data: reputation });
  }
  if (name === 'admin_delete_project') {
    try { await requireRequestFeature(req, 'projects'); } catch (error) { if (error.feature) return sendFeatureDisabled(res, error.feature); throw error; }
    if (!(await hasRole(pool, req.user.id, 'admin', req.tenant))) return res.status(403).json({ error: 'Admin role required' });
    const id = req.body.project_id || req.body.p_project_id;
    await pool.execute("DELETE FROM app_records WHERE table_name = 'projects' AND id = :id AND tenant_id = :tenant_id", { id, tenant_id: req.tenant?.id });
    return res.json({ data: true });
  }
  return res.status(404).json({ error: 'RPC not implemented' });
});

app.post('/admin/roles', requireAuth, async (req, res) => {
  if (!(await isAdmin(pool, req.user, req.tenant))) return res.status(403).json({ error: 'Admin role required' });
  const row = { id: randomUUID(), tenant_id: req.tenant?.id, user_id: req.body.user_id, role: req.body.role, created_at: new Date().toISOString() };
  await persistRow('user_roles', row, req);
  res.json({ data: row });
});

registerGrowthRoutes(app, { pool, requireAuth, optionalAuth, requireFeatureEnabled, isAdmin });

registerSocialAuthRoutes(app, {
  pool,
  signSession: signEnterpriseSession,
  setAuthCookie,
  appRedirectWithSession,
  getUserById,
  ensureUserTenant,
  listUserTenants,
  persistProfile: async (poolRef, user, tenant, displayName) => {
    if (!user || !tenant) return;
    try {
      const id = randomUUID();
      const profile = {
        id,
        tenant_id: tenant.id,
        user_id: user.id,
        display_name: displayName || user.user_metadata?.display_name || user.email,
        avatar_url: null,
        specialty: null,
        bio: null,
        points: 0,
        created_at: new Date().toISOString(),
      };
      await poolRef.execute(
        `INSERT INTO app_records (id, tenant_id, table_name, owner_id, data, created_at, updated_at)
         VALUES (:id, :tenant_id, 'profiles', :owner_id, CAST(:data AS JSON), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
         ON DUPLICATE KEY UPDATE data = VALUES(data), updated_at = CURRENT_TIMESTAMP`,
        { id, tenant_id: tenant.id, owner_id: user.id, data: JSON.stringify(profile) }
      );
    } catch {
      // Profile creation is best-effort; the social user is already provisioned.
    }
  },
});

app.use('/rewards', (req, res, next) => {
  if (req.path === '/health') return next();
  return optionalAuth(req, res, () => requireFeatureEnabled('rewards')(req, res, next));
});
registerRewardsRoutes(app, { pool, requireAuth, optionalAuth, isAdmin });

app.post('/functions/notify-activity', requireAuth, (req, res) => notifyActivity(pool, req, res));
app.post('/functions/create-conversation', requireAuth, (req, res) => createConversation(pool, req, res));
app.post('/functions/ai-assistant', requireAuth, requireFeatureEnabled('ai_assistant'), (req, res) => aiAssistant(pool, req, res));
app.use('/functions/public-api', optionalAuth, requireFeatureEnabled('api'));
registerPublicApi(app, pool, optionalAuth);

app.post('/storage/:bucket/upload', requireAuth, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const bucket = assertAllowedBucket(req.params.bucket);
  assertAllowedMimeType(req.file);
  const safePath = sanitizeStoragePath(req.body.path || req.file.originalname);
  assertUserOwnsAvatarPath(bucket, safePath, req.user.id);
  const bucketRoot = path.resolve(uploadRoot, bucket);
  const target = path.resolve(bucketRoot, safePath);
  if (!target.startsWith(`${bucketRoot}${path.sep}`) && target !== bucketRoot) return res.status(400).json({ error: 'Invalid path' });
  fs.mkdirSync(path.dirname(target), { recursive: true });
  if (fs.existsSync(target) && req.body.upsert !== 'true') return res.status(409).json({ error: 'File already exists' });
  fs.writeFileSync(target, req.file.buffer);
  return res.json({ path: safePath, fullPath: `${bucket}/${safePath}` });
});

app.get('/storage/:bucket/public/:encodedPath', (req, res) => {
  const bucket = assertAllowedBucket(req.params.bucket);
  const safePath = sanitizeStoragePath(decodeURIComponent(req.params.encodedPath));
  const bucketRoot = path.resolve(uploadRoot, bucket);
  const target = path.resolve(bucketRoot, safePath);
  if (!target.startsWith(`${bucketRoot}${path.sep}`) && target !== bucketRoot) return res.status(400).json({ error: 'Invalid path' });
  res.sendFile(target);
});

app.use((error, req, res, _next) => {
  const status = error.status || 500;
  if (req?.params?.table) void audit(req, req.params.table, req.body?.action || 'unknown', null, 'denied');
  if (status >= 500) console.error(error);
  res.status(status).json({ error: status >= 500 ? 'Internal server error' : error.message });
});

app.listen(PORT, () => console.log(`Ibtekar MySQL API listening on :${PORT} with platform policy engine enabled`));
