import { createHash, timingSafeEqual } from 'crypto';
import { ensureReferralCode, recordRewardEvent } from '../rewards/reward-engine.js';
import { getTenantById } from '../security/tenant.js';
import {
  approveReferralConversionReview,
  buildReferralConversionIdempotencyKey,
  createAbmContact,
  createAbmTouchpoint,
  createPartnerSyncRun,
  createReferralLink,
  getAbmDashboard,
  getGrowthOverview,
  getReferralSummary,
  isPublicReferralAttributionEvent,
  isTrustedReferralConversionEvent,
  listPartnerCatalog,
  listPartnerIntegrations,
  listReferralCampaigns,
  listReferralConversionReviews,
  listReferralLinks,
  listReferralPolicies,
  markReferralConversionRewardResult,
  normalizeReferralEventType,
  PUBLIC_REFERRAL_ATTRIBUTION_EVENTS,
  REWARDABLE_REFERRAL_CONVERSION_EVENTS,
  recordReferralAttribution,
  recordTrustedReferralConversionRequest,
  rejectReferralConversionReview,
  upsertAbmAccount,
  upsertAbmDeal,
  upsertPartnerIntegration,
  upsertReferralCampaign,
  upsertReferralPolicy,
} from './growth-engine.js';

function originFromRequest(req) {
  const configured = String(process.env.APP_ORIGIN || '').split(',')[0]?.trim();
  if (configured) return configured.replace(/\/$/, '');
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0];
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost');
  return `${proto}://${host}`.replace(/\/$/, '');
}

function tenantGrowthManager(req) {
  const role = String(req.membership?.role || '').toLowerCase();
  return ['owner', 'admin', 'manager', 'security_admin'].includes(role);
}

function sha256(value) {
  return createHash('sha256').update(String(value || '')).digest('hex');
}

export function safeTokenEqual(left, right) {
  const a = Buffer.from(String(left || ''), 'utf8');
  const b = Buffer.from(String(right || ''), 'utf8');
  if (!a.length || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function configuredGrowthServiceKeys() {
  return [
    process.env.GROWTH_INTERNAL_SERVICE_KEY,
    process.env.GROWTH_SERVICE_API_KEY_CURRENT,
    process.env.GROWTH_SERVICE_API_KEY_NEXT,
    process.env.GROWTH_SERVICE_API_KEY,
  ].filter((key) => typeof key === 'string' && key.length >= 32);
}

function configuredGrowthServiceKeyHashes() {
  return [
    process.env.GROWTH_INTERNAL_SERVICE_KEY_SHA256,
    process.env.GROWTH_SERVICE_API_KEY_SHA256,
  ]
    .map((key) => String(key || '').trim().toLowerCase())
    .filter((key) => /^[a-f0-9]{64}$/.test(key));
}

export function hasGrowthServiceKey(req) {
  const provided = String(req.headers['x-growth-service-key'] || req.headers['x-growth-api-key'] || req.headers['x-internal-api-key'] || '').trim();
  if (!provided) return false;
  const providedHash = sha256(provided);
  for (const expected of configuredGrowthServiceKeys()) {
    if (safeTokenEqual(providedHash, sha256(expected))) return true;
  }
  for (const expectedHash of configuredGrowthServiceKeyHashes()) {
    if (safeTokenEqual(providedHash, expectedHash)) return true;
  }
  return false;
}

function feature(middlewareFactory, featureKey) {
  return middlewareFactory(featureKey);
}

function parseQueryPayload(req) {
  return {
    ...(req.query || {}),
    ...(req.body?.query || {}),
  };
}

function idempotencyKeyFromRequest(req) {
  return String(req.headers['idempotency-key'] || req.headers['x-idempotency-key'] || req.body?.idempotency_key || req.body?.idempotencyKey || '').trim().slice(0, 220);
}

function publicTrackingError(eventType) {
  return {
    error: 'untrusted_referral_event',
    message: 'Public referral tracking accepts only impression, click, and visit. Trusted conversion milestones must use /growth/referrals/conversions and remain pending until approved.',
    event_type: eventType || null,
    allowed_events: Array.from(PUBLIC_REFERRAL_ATTRIBUTION_EVENTS),
  };
}

async function maybeRewardReferralConversion(pool, event, metadata = {}) {
  if (!event?.referrer_user_id || !event?.tenant_id) return null;
  const map = {
    qualified_lead: 'referral.qualified_lead',
    investor_interest: 'referral.qualified_lead',
    partner_interest: 'referral.partner_lead',
    deal_won: 'referral.deal_won',
  };
  const rewardType = map[event.event_type];
  if (!rewardType) return null;
  return recordRewardEvent(pool, {
    tenant_id: event.tenant_id,
    user_id: event.referrer_user_id,
    event_type: rewardType,
    source_id: event.id,
    idempotency_key: metadata.reward_idempotency_key || `${event.tenant_id}:growth_referral:${event.id}:${rewardType}`,
    metadata: { ...metadata, growth_referral_event_id: event.id, event_type: event.event_type },
    skip_referral_activation: true,
    skip_streak_update: true,
  }).catch(() => null);
}

export function registerGrowthRoutes(app, { pool, requireAuth, optionalAuth, requireFeatureEnabled, isAdmin }) {
  const viralFeature = feature(requireFeatureEnabled, 'viral_sharing');
  const rewardsFeature = feature(requireFeatureEnabled, 'rewards');
  const partnerFeature = feature(requireFeatureEnabled, 'partner_integrations');
  const abmFeature = feature(requireFeatureEnabled, 'abm_pipeline');
  const growthFeature = feature(requireFeatureEnabled, 'growth_crm');
  const managerOnly = async (req, res, next) => {
    if (tenantGrowthManager(req)) return next();
    if (isAdmin && await isAdmin(pool, req.user, req.tenant)) return next();
    return res.status(403).json({ error: 'Growth manager role required' });
  };

  const trustedConversionAuth = async (req, res, next) => {
    try {
      if (!hasGrowthServiceKey(req)) return requireAuth(req, res, next);
      const tenantId = String(req.headers['x-tenant-id'] || req.query?.tenant_id || req.body?.tenant_id || req.body?.tenantId || '').trim();
      if (!tenantId) return res.status(400).json({ error: 'tenant_id is required for growth service key requests' });
      const tenant = await getTenantById(pool, tenantId);
      if (!tenant) return res.status(404).json({ error: 'Tenant not found' });
      req.tenant = tenant;
      req.growthServiceKey = true;
      req.growthServiceActor = String(req.headers['x-growth-service-actor'] || 'growth-service').trim().slice(0, 128);
      return next();
    } catch (error) { return next(error); }
  };

  const managerOrGrowthService = async (req, res, next) => {
    if (req.growthServiceKey) return next();
    return managerOnly(req, res, next);
  };

  app.get('/growth/health', optionalAuth, async (_req, res) => {
    res.json({ ok: true, service: 'ibtekar-growth', modules: ['referrals', 'partner_integrations', 'abm'] });
  });

  app.get('/growth/overview', requireAuth, growthFeature, managerOnly, async (req, res, next) => {
    try {
      res.json({ data: await getGrowthOverview(pool, req.tenant.id, originFromRequest(req)) });
    } catch (error) { next(error); }
  });

  app.get('/growth/referrals/config', requireAuth, viralFeature, async (req, res, next) => {
    try {
      res.json({ data: { policies: await listReferralPolicies(pool, req.tenant.id), campaigns: await listReferralCampaigns(pool, req.tenant.id) } });
    } catch (error) { next(error); }
  });

  app.get('/growth/referrals/me', requireAuth, viralFeature, async (req, res, next) => {
    try {
      const referral_code = await ensureReferralCode(pool, req.tenant.id, req.user.id);
      const summary = await getReferralSummary(pool, req.tenant.id, req.user.id, originFromRequest(req));
      res.json({ data: { referral_code, ...summary } });
    } catch (error) { next(error); }
  });

  app.post('/growth/referrals/links', requireAuth, viralFeature, async (req, res, next) => {
    try {
      const referralCode = await ensureReferralCode(pool, req.tenant.id, req.user.id);
      const link = await createReferralLink(pool, {
        ...req.body,
        tenant_id: req.tenant.id,
        referrer_user_id: req.user.id,
        referral_code: referralCode,
      }, originFromRequest(req));
      res.status(201).json({ data: link });
    } catch (error) { next(error); }
  });

  app.post('/growth/referrals/track', optionalAuth, viralFeature, async (req, res, next) => {
    try {
      const eventType = normalizeReferralEventType(req.body?.event_type || req.body?.eventType || req.query?.event_type || 'visit', '');
      if (!isPublicReferralAttributionEvent(eventType)) return res.status(400).json(publicTrackingError(eventType));
      const event = await recordReferralAttribution(pool, {
        ...req.body,
        tenant_id: req.tenant?.id || req.body.tenant_id,
        user_id: req.user?.id || req.body.user_id,
        event_type: eventType,
        query: parseQueryPayload(req),
        ip: req.ip,
        user_agent: req.headers['user-agent'] || '',
        path: req.body.path || req.originalUrl,
        metadata: { ...(req.body?.metadata || {}), trust_level: 'public_low_trust', route: '/growth/referrals/track' },
      });
      res.status(201).json({ ok: true, data: event, reward: null });
    } catch (error) { next(error); }
  });

  app.post('/growth/referrals/conversions', trustedConversionAuth, viralFeature, rewardsFeature, managerOrGrowthService, async (req, res, next) => {
    try {
      const eventType = normalizeReferralEventType(req.body?.event_type || req.body?.eventType, '');
      if (!isTrustedReferralConversionEvent(eventType)) {
        return res.status(400).json({
          error: 'invalid_referral_conversion_event',
          message: 'Use this route only for trusted conversion milestones such as qualified_lead, partner_interest, and deal_won.',
          event_type: eventType || null,
        });
      }
      const idempotencyKey = idempotencyKeyFromRequest(req) || buildReferralConversionIdempotencyKey(req.body || {});
      if (!idempotencyKey) return res.status(400).json({ error: 'idempotency_key is required for trusted referral conversions' });
      const result = await recordTrustedReferralConversionRequest(pool, {
        ...req.body,
        tenant_id: req.tenant.id,
        event_type: eventType,
        idempotency_key: idempotencyKey,
        query: parseQueryPayload(req),
        ip: req.ip,
        user_agent: req.headers['user-agent'] || '',
        path: req.body.path || req.originalUrl,
        metadata: { ...(req.body?.metadata || {}), route: '/growth/referrals/conversions' },
      }, {
        requested_by_user_id: req.user?.id || null,
        service_actor: req.growthServiceKey ? req.growthServiceActor : null,
      });
      res.status(result.idempotent_replay ? 200 : 202).json({ ok: true, data: result.review, review_status: result.review?.status || 'pending_review', requires_approval: true });
    } catch (error) { next(error); }
  });

  app.get('/growth/referrals/conversions', requireAuth, viralFeature, managerOnly, async (req, res, next) => {
    try {
      res.json({ data: await listReferralConversionReviews(pool, req.tenant.id, { status: req.query?.status }) });
    } catch (error) { next(error); }
  });

  app.post('/growth/referrals/conversions/:conversionId/approve', requireAuth, viralFeature, rewardsFeature, managerOnly, async (req, res, next) => {
    try {
      const approved = await approveReferralConversionReview(pool, req.tenant.id, String(req.params.conversionId || ''), req.user.id, req.body?.metadata || {});
      const event = approved.attribution_event;
      const reward = event && REWARDABLE_REFERRAL_CONVERSION_EVENTS.has(event.event_type)
        ? await maybeRewardReferralConversion(pool, event, {
          route: '/growth/referrals/conversions/:conversionId/approve',
          conversion_review_id: approved.review.id,
          review_status: 'approved',
          reward_idempotency_key: `${req.tenant.id}:growth_referral:${event.id}:approved_reward`,
        })
        : null;
      const review = await markReferralConversionRewardResult(pool, req.tenant.id, approved.review.id, reward);
      res.status(reward?.accepted ? 201 : 200).json({ ok: true, data: { review, attribution_event: event, reward } });
    } catch (error) { next(error); }
  });

  app.post('/growth/referrals/conversions/:conversionId/reject', requireAuth, viralFeature, managerOnly, async (req, res, next) => {
    try {
      const review = await rejectReferralConversionReview(pool, req.tenant.id, String(req.params.conversionId || ''), req.user.id, req.body?.reason || req.body?.rejection_reason || '');
      res.json({ ok: true, data: review });
    } catch (error) { next(error); }
  });

  app.get('/growth/referrals/admin', requireAuth, viralFeature, managerOnly, async (req, res, next) => {
    try {
      res.json({ data: {
        policies: await listReferralPolicies(pool, req.tenant.id),
        campaigns: await listReferralCampaigns(pool, req.tenant.id),
        links: await listReferralLinks(pool, req.tenant.id, { origin: originFromRequest(req) }),
        pending_conversions: await listReferralConversionReviews(pool, req.tenant.id, { status: 'pending_review' }),
        summary: await getReferralSummary(pool, req.tenant.id, null, originFromRequest(req)),
      } });
    } catch (error) { next(error); }
  });

  app.put('/growth/referrals/policies/:eventType', requireAuth, rewardsFeature, managerOnly, async (req, res, next) => {
    try {
      const policy = await upsertReferralPolicy(pool, req.tenant.id, { ...req.body, event_type: req.params.eventType });
      res.json({ data: policy });
    } catch (error) { next(error); }
  });

  app.post('/growth/referrals/campaigns', requireAuth, viralFeature, managerOnly, async (req, res, next) => {
    try {
      const campaign = await upsertReferralCampaign(pool, req.tenant.id, req.body || {}, req.user.id);
      res.status(201).json({ data: campaign });
    } catch (error) { next(error); }
  });

  app.patch('/growth/referrals/campaigns/:campaignId', requireAuth, viralFeature, managerOnly, async (req, res, next) => {
    try {
      const campaign = await upsertReferralCampaign(pool, req.tenant.id, { ...req.body, id: req.params.campaignId }, req.user.id);
      res.json({ data: campaign });
    } catch (error) { next(error); }
  });

  app.get('/growth/partners/catalog', requireAuth, partnerFeature, async (_req, res, next) => {
    try { res.json({ data: await listPartnerCatalog(pool) }); } catch (error) { next(error); }
  });

  app.get('/growth/partners/integrations', requireAuth, partnerFeature, async (req, res, next) => {
    try { res.json({ data: await listPartnerIntegrations(pool, req.tenant.id) }); } catch (error) { next(error); }
  });

  app.post('/growth/partners/integrations', requireAuth, partnerFeature, managerOnly, async (req, res, next) => {
    try {
      const integration = await upsertPartnerIntegration(pool, req.tenant.id, req.body || {}, req.user.id);
      res.status(201).json({ data: integration });
    } catch (error) { next(error); }
  });

  app.patch('/growth/partners/integrations/:integrationId', requireAuth, partnerFeature, managerOnly, async (req, res, next) => {
    try {
      const integration = await upsertPartnerIntegration(pool, req.tenant.id, { ...req.body, id: req.params.integrationId }, req.user.id);
      res.json({ data: integration });
    } catch (error) { next(error); }
  });

  app.post('/growth/partners/integrations/:integrationId/sync-runs', requireAuth, partnerFeature, managerOnly, async (req, res, next) => {
    try {
      const run = await createPartnerSyncRun(pool, req.tenant.id, req.params.integrationId, req.body || {});
      res.status(201).json({ data: run });
    } catch (error) { next(error); }
  });

  app.get('/growth/abm/dashboard', requireAuth, abmFeature, async (req, res, next) => {
    try { res.json({ data: await getAbmDashboard(pool, req.tenant.id) }); } catch (error) { next(error); }
  });

  app.post('/growth/abm/accounts', requireAuth, abmFeature, managerOnly, async (req, res, next) => {
    try {
      const account = await upsertAbmAccount(pool, req.tenant.id, req.body || {}, req.user.id);
      res.status(201).json({ data: account });
    } catch (error) { next(error); }
  });

  app.patch('/growth/abm/accounts/:accountId', requireAuth, abmFeature, managerOnly, async (req, res, next) => {
    try {
      const account = await upsertAbmAccount(pool, req.tenant.id, { ...req.body, id: req.params.accountId }, req.user.id);
      res.json({ data: account });
    } catch (error) { next(error); }
  });

  app.post('/growth/abm/contacts', requireAuth, abmFeature, managerOnly, async (req, res, next) => {
    try {
      const contact = await createAbmContact(pool, req.tenant.id, req.body || {});
      res.status(201).json({ data: contact });
    } catch (error) { next(error); }
  });

  app.post('/growth/abm/touchpoints', requireAuth, abmFeature, managerOnly, async (req, res, next) => {
    try {
      const touchpoint = await createAbmTouchpoint(pool, req.tenant.id, req.body || {});
      res.status(201).json({ data: touchpoint });
    } catch (error) { next(error); }
  });

  app.post('/growth/abm/deals', requireAuth, abmFeature, managerOnly, async (req, res, next) => {
    try {
      const deal = await upsertAbmDeal(pool, req.tenant.id, req.body || {});
      let referralConversionReview = null;
      if (deal.stage === 'won' && req.body.referrer_user_id) {
        const idempotencyKey = idempotencyKeyFromRequest(req) || `${req.tenant.id}:abm_deal_won:${deal.id}`;
        const result = await recordTrustedReferralConversionRequest(pool, {
          tenant_id: req.tenant.id,
          event_type: 'deal_won',
          idempotency_key: idempotencyKey,
          referrer_user_id: req.body.referrer_user_id,
          campaign_id: req.body.campaign_id,
          external_source: 'abm_deal',
          external_source_id: deal.id,
          source: 'abm_deal',
          metadata: { route: '/growth/abm/deals', deal_id: deal.id, account_id: deal.account_id, amount_cents: deal.amount_cents },
        }, { requested_by_user_id: req.user.id });
        referralConversionReview = result.review;
      }
      res.status(201).json({ data: deal, referral_conversion_review: referralConversionReview });
    } catch (error) { next(error); }
  });
}
