import { timingSafeEqual } from 'crypto';
import {
  acceptReferralCode,
  createShareCard,
  ensureReferralCode,
  ensureRewardsSchema,
  getRewardAccountDetails,
  getRewardLeaderboard,
  listRewardEvents,
  recordRewardEvent,
  recordShareCardClick,
  rewardRulesSnapshot,
} from './reward-engine.js';

export function safeTokenEqual(left, right) {
  const a = Buffer.from(String(left || ''));
  const b = Buffer.from(String(right || ''));
  if (!a.length || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function configuredRewardsServiceKeys() {
  return [
    process.env.REWARDS_SERVICE_API_KEY_CURRENT,
    process.env.REWARDS_SERVICE_API_KEY_NEXT,
    process.env.REWARDS_SERVICE_API_KEY,
  ].filter((key) => typeof key === 'string' && key.length >= 32);
}

export function hasRewardsServiceKey(req) {
  const header = req.headers['x-rewards-api-key'] || req.headers['x-internal-api-key'];
  if (!header) return false;
  return configuredRewardsServiceKeys().some((expected) => safeTokenEqual(header, expected));
}

function safeJson(value, fallback = {}) {
  if (value == null) return fallback;
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); }
  catch { return fallback; }
}

export function registerRewardsRoutes(app, { pool, requireAuth, optionalAuth, isAdmin }) {
  app.get('/rewards/health', async (_req, res) => {
    await ensureRewardsSchema(pool);
    res.json({ ok: true, service: 'ibtekar-rewards', mode: 'integrated', enabled: process.env.REWARDS_ENABLED !== 'false' });
  });

  app.get('/rewards/rules', optionalAuth, async (_req, res) => {
    await ensureRewardsSchema(pool);
    const [rules] = await pool.execute('SELECT event_type, points, daily_user_limit, daily_tenant_limit, cooldown_seconds, enabled, metadata FROM reward_rules ORDER BY event_type ASC');
    res.json({ data: rules.map((rule) => ({ ...rule, metadata: safeJson(rule.metadata, {}) })), snapshot: rewardRulesSnapshot() });
  });

  app.get('/rewards/badges', optionalAuth, async (_req, res) => {
    await ensureRewardsSchema(pool);
    const [badges] = await pool.execute('SELECT code, name_ar, name_en, name_fr, description_ar, icon, min_points FROM reward_badges WHERE enabled = TRUE ORDER BY min_points ASC');
    res.json({ data: badges });
  });

  app.get('/rewards/me', requireAuth, async (req, res) => {
    const data = await getRewardAccountDetails(pool, req.tenant.id, req.user.id);
    res.json({ data });
  });

  app.get('/rewards/referral-code', requireAuth, async (req, res) => {
    const referral_code = await ensureReferralCode(pool, req.tenant.id, req.user.id);
    res.json({ data: { tenant_id: req.tenant.id, user_id: req.user.id, referral_code } });
  });

  app.get('/rewards/users/:userId', requireAuth, async (req, res) => {
    if (req.params.userId !== req.user.id && !(await isAdmin(pool, req.user, req.tenant))) return res.status(403).json({ error: 'Forbidden' });
    const data = await getRewardAccountDetails(pool, req.tenant.id, req.params.userId);
    res.json({ data });
  });

  app.get('/rewards/users/:userId/events', requireAuth, async (req, res) => {
    if (req.params.userId !== req.user.id && !(await isAdmin(pool, req.user, req.tenant))) return res.status(403).json({ error: 'Forbidden' });
    const data = await listRewardEvents(pool, req.tenant.id, req.params.userId, req.query.limit || 50);
    res.json({ data });
  });

  app.get('/rewards/leaderboard', optionalAuth, async (req, res) => {
    const tenantId = req.tenant?.id;
    if (!tenantId) return res.status(400).json({ error: 'Tenant context required' });
    const data = await getRewardLeaderboard(pool, tenantId, req.query.limit || 20);
    res.json({ data });
  });

  app.post('/rewards/events', requireAuth, async (req, res) => {
    const serviceKey = hasRewardsServiceKey(req);
    const admin = await isAdmin(pool, req.user, req.tenant);
    if (!serviceKey && !admin) return res.status(403).json({ error: 'Rewards service key or admin role required' });
    if (!serviceKey && req.body.tenant_id && req.body.tenant_id !== req.tenant.id) {
      return res.status(403).json({ error: 'Cannot emit rewards events for another tenant' });
    }
    const targetTenantId = serviceKey ? (req.body.tenant_id || req.tenant.id) : req.tenant.id;
    const result = await recordRewardEvent(pool, {
      tenant_id: targetTenantId,
      user_id: req.body.user_id,
      event_type: req.body.event_type,
      source_id: req.body.source_id,
      idempotency_key: req.body.idempotency_key,
      metadata: { ...(req.body.metadata || {}), emitted_by: req.user.id, manual: true },
    });
    res.status(result.accepted ? 201 : 202).json(result);
  });

  app.post('/rewards/referrals/accept', requireAuth, async (req, res) => {
    const result = await acceptReferralCode(pool, {
      tenant_id: req.tenant.id,
      referred_user_id: req.user.id,
      referral_code: req.body.referral_code,
      metadata: { accepted_by_route: true },
    });
    res.status(result.accepted ? 201 : 202).json(result);
  });

  app.post('/rewards/share-cards', requireAuth, async (req, res) => {
    const card = await createShareCard(pool, {
      tenant_id: req.tenant.id,
      user_id: req.user.id,
      card_type: req.body.card_type || 'level_up',
      title: req.body.title,
      body: req.body.body,
      metadata: req.body.metadata || {},
    });
    res.status(201).json({ data: card });
  });

  app.get('/rewards/share-cards/:shortCode', optionalAuth, async (req, res) => {
    const card = await recordShareCardClick(pool, String(req.params.shortCode || '').toUpperCase(), {
      tenant_id: req.tenant?.id,
      user_id: req.user?.id || null,
      ip: req.ip,
      user_agent: req.headers['user-agent'] || '',
      fingerprint: req.headers['x-device-fingerprint'] || req.headers['x-client-fingerprint'] || '',
    });
    if (!card) return res.status(404).json({ error: 'Share card not found' });
    res.json({ data: card });
  });
}
