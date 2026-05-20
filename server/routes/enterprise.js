import {
  createIdentityProvider,
  createScimToken,
  deleteIdentityProvider,
  getEffectivePermissions,
  getTenantEnterpriseSettings,
  listIdentityProviders,
  listMfaFactors,
  listPublicSsoProviders,
  listRoleBindings,
  listScimUsers,
  updateIdentityProvider,
  updateTenantEnterpriseSettings,
  upsertRoleBinding,
} from '../security/enterprise-auth.js';
import { listPlanFeatureEntitlements, listTenantFeatureOverrides, upsertPlanFeatureEntitlement, upsertTenantFeatureOverride, deleteTenantFeatureOverride } from '../security/feature-control.js';

function tenantId(req) {
  return req.tenant?.id || req.body.tenant_id || req.query.tenant_id;
}

export function registerEnterpriseRoutes(app, context) {
  const { pool, requireAuth, platformAdminOnly, enterpriseAdminOnly = platformAdminOnly, requireFeatureEnabled } = context;

  app.get('/auth/sso/providers', async (req, res, next) => {
    try { return res.json({ data: await listPublicSsoProviders(pool, { tenant_id: req.query.tenant_id, email: req.query.email }) }); } catch (error) { return next(error); }
  });

  app.get('/auth/mfa/factors', requireAuth, requireFeatureEnabled('mfa'), async (req, res, next) => {
    try { return res.json({ data: await listMfaFactors(pool, tenantId(req), req.user.id) }); } catch (error) { return next(error); }
  });

  app.get('/auth/permissions', requireAuth, async (req, res, next) => {
    try { return res.json({ data: await getEffectivePermissions(pool, tenantId(req), req.user.id) }); } catch (error) { return next(error); }
  });

  app.get('/enterprise/auth/config', requireAuth, enterpriseAdminOnly, async (req, res, next) => {
    try { return res.json({ data: await getTenantEnterpriseSettings(pool, tenantId(req)) }); } catch (error) { return next(error); }
  });

  app.patch('/enterprise/auth/policy', requireAuth, enterpriseAdminOnly, async (req, res, next) => {
    try { return res.json({ data: await updateTenantEnterpriseSettings(pool, tenantId(req), req.body || {}) }); } catch (error) { return next(error); }
  });

  app.get('/enterprise/features', requireAuth, enterpriseAdminOnly, async (req, res, next) => {
    try { return res.json({ data: await listTenantFeatureOverrides(pool, tenantId(req)) }); } catch (error) { return next(error); }
  });

  app.put('/enterprise/features/overrides/:featureKey', requireAuth, enterpriseAdminOnly, async (req, res, next) => {
    try { return res.json({ data: await upsertTenantFeatureOverride(pool, { ...req.body, tenantId: tenantId(req), featureKey: req.params.featureKey, actorUserId: req.user.id }) }); } catch (error) { return next(error); }
  });

  app.delete('/enterprise/features/overrides/:featureKey', requireAuth, enterpriseAdminOnly, async (req, res, next) => {
    try { await deleteTenantFeatureOverride(pool, tenantId(req), req.params.featureKey); return res.status(204).send(); } catch (error) { return next(error); }
  });

  app.get('/admin/features/plan-entitlements', requireAuth, platformAdminOnly, async (_req, res, next) => {
    try { return res.json({ data: await listPlanFeatureEntitlements(pool) }); } catch (error) { return next(error); }
  });

  app.put('/admin/features/plan-entitlements/:planCode/:featureKey', requireAuth, platformAdminOnly, async (req, res, next) => {
    try { return res.json({ data: await upsertPlanFeatureEntitlement(pool, { ...req.body, planCode: req.params.planCode, featureKey: req.params.featureKey }) }); } catch (error) { return next(error); }
  });

  app.get('/enterprise/idps', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('sso'), async (req, res, next) => {
    try { return res.json({ data: await listIdentityProviders(pool, tenantId(req)) }); } catch (error) { return next(error); }
  });

  app.post('/enterprise/idps', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('sso'), async (req, res, next) => {
    try { return res.status(201).json({ data: await createIdentityProvider(pool, tenantId(req), req.body) }); } catch (error) { return next(error); }
  });

  app.patch('/enterprise/idps/:providerId', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('sso'), async (req, res, next) => {
    try { return res.json({ data: await updateIdentityProvider(pool, tenantId(req), req.params.providerId, req.body) }); } catch (error) { return next(error); }
  });

  app.delete('/enterprise/idps/:providerId', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('sso'), async (req, res, next) => {
    try { await deleteIdentityProvider(pool, tenantId(req), req.params.providerId); return res.status(204).send(); } catch (error) { return next(error); }
  });

  app.get('/enterprise/scim/tokens', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('scim'), async (req, res, next) => {
    try {
      const [rows] = await pool.execute('SELECT id, tenant_id, name, scopes, expires_at, created_at, revoked_at FROM enterprise_scim_tokens WHERE tenant_id = :tenantId ORDER BY created_at DESC', { tenantId: tenantId(req) });
      return res.json({ data: rows });
    } catch (error) { return next(error); }
  });

  app.post('/enterprise/scim/tokens', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('scim'), async (req, res, next) => {
    try { return res.status(201).json({ data: await createScimToken(pool, { tenantId: tenantId(req), name: req.body?.name, scopes: req.body?.scopes, expiresInDays: req.body?.expires_in_days, createdBy: req.user.id }) }); } catch (error) { return next(error); }
  });

  app.delete('/enterprise/scim/tokens/:tokenId', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('scim'), async (req, res, next) => {
    try { await pool.execute('UPDATE enterprise_scim_tokens SET revoked_at = CURRENT_TIMESTAMP WHERE tenant_id = :tenantId AND id = :tokenId', { tenantId: tenantId(req), tokenId: req.params.tokenId }); return res.status(204).send(); } catch (error) { return next(error); }
  });

  app.get('/enterprise/rbac/role-bindings', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('advanced_rbac'), async (req, res, next) => {
    try { return res.json({ data: await listRoleBindings(pool, tenantId(req)) }); } catch (error) { return next(error); }
  });

  app.post('/enterprise/rbac/role-bindings', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('advanced_rbac'), async (req, res, next) => {
    try { return res.status(201).json({ data: await upsertRoleBinding(pool, tenantId(req), req.body) }); } catch (error) { return next(error); }
  });

  app.get('/scim/v2/Users', requireAuth, enterpriseAdminOnly, requireFeatureEnabled('scim'), async (req, res, next) => {
    try { return res.json({ Resources: await listScimUsers(pool, tenantId(req)), totalResults: 0, schemas: ['urn:ietf:params:scim:api:messages:2.0:ListResponse'] }); } catch (error) { return next(error); }
  });
}
