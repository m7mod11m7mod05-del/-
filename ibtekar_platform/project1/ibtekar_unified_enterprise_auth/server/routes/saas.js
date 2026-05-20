import { randomUUID } from 'crypto';
import { canManageTenant, createTenantForUser, listUserTenants, publicTenant, slugifyTenant } from '../security/tenant.js';
import { planFeaturesAsMap } from '../security/feature-control.js';
import { safeJson } from '../security/policy-engine.js';

export function registerSaasRoutes(app, context) {
  const { pool, requireAuth, optionalAuth, tenantManagerOnly } = context;

  app.get('/saas/plans', optionalAuth, async (_req, res, next) => {
    try {
      const [plans] = await pool.execute('SELECT code, name, monthly_price_cents, max_members, max_records, features FROM saas_plans ORDER BY monthly_price_cents ASC');
      const entitlementMap = await planFeaturesAsMap(pool).catch(() => ({}));
      return res.json({ data: plans.map((plan) => ({ ...plan, features: { ...safeJson(plan.features, {}), ...(entitlementMap[plan.code] || {}) } })) });
    } catch (error) { return next(error); }
  });

  app.get('/saas/tenants', requireAuth, async (req, res, next) => {
    try { return res.json({ data: (await listUserTenants(pool, req.user.id)).map(publicTenant) }); } catch (error) { return next(error); }
  });

  app.get('/saas/current', requireAuth, async (req, res) => res.json({ data: publicTenant(req.tenant) }));

  app.post('/saas/tenants', requireAuth, async (req, res, next) => {
    try {
      const tenant = await createTenantForUser(pool, req.user, {
        displayName: req.body.name || req.body.display_name || `${req.user.email} Workspace`,
        slug: req.body.slug || slugifyTenant(req.body.name || req.user.email),
        planCode: req.body.plan_code || 'free',
      });
      return res.status(201).json({ data: publicTenant(tenant) });
    } catch (error) { return next(error); }
  });

  app.patch('/saas/current', requireAuth, tenantManagerOnly, async (req, res, next) => {
    try {
      const allowed = await canManageTenant(pool, req.user, req.tenant?.id);
      if (!allowed) return res.status(403).json({ error: 'Tenant manager role required' });
      const updates = [];
      const params = { id: req.tenant.id };
      if (req.body.name) { updates.push('name = :name'); params.name = String(req.body.name).slice(0, 160); }
      if (req.body.slug) { updates.push('slug = :slug'); params.slug = slugifyTenant(req.body.slug); }
      if (!updates.length) return res.json({ data: publicTenant(req.tenant) });
      await pool.execute(`UPDATE saas_tenants SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = :id`, params);
      return res.json({ data: { ...publicTenant(req.tenant), ...params } });
    } catch (error) { return next(error); }
  });

  app.get('/saas/members', requireAuth, async (req, res, next) => {
    try {
      const [members] = await pool.execute(
        `SELECT tm.user_id, tm.role, tm.created_at, au.email, au.user_metadata
         FROM tenant_memberships tm
         JOIN auth_users au ON au.id = tm.user_id
         WHERE tm.tenant_id = :tenant_id
         ORDER BY tm.created_at ASC`,
        { tenant_id: req.tenant.id }
      );
      return res.json({ data: members.map((row) => ({ ...row, user_metadata: safeJson(row.user_metadata, {}) })) });
    } catch (error) { return next(error); }
  });

  app.post('/saas/members', requireAuth, tenantManagerOnly, async (req, res, next) => {
    try {
      const userId = String(req.body.user_id || '');
      const role = String(req.body.role || 'member');
      if (!userId) return res.status(400).json({ error: 'user_id is required' });
      await pool.execute(
        `INSERT INTO tenant_memberships (id, tenant_id, user_id, role)
         VALUES (:id, :tenant_id, :user_id, :role)
         ON DUPLICATE KEY UPDATE role = VALUES(role), updated_at = CURRENT_TIMESTAMP`,
        { id: randomUUID(), tenant_id: req.tenant.id, user_id: userId, role }
      );
      return res.status(201).json({ data: { tenant_id: req.tenant.id, user_id: userId, role } });
    } catch (error) { return next(error); }
  });

  app.delete('/saas/members/:userId', requireAuth, tenantManagerOnly, async (req, res, next) => {
    try {
      await pool.execute('DELETE FROM tenant_memberships WHERE tenant_id = :tenant_id AND user_id = :user_id', { tenant_id: req.tenant.id, user_id: req.params.userId });
      return res.status(204).send();
    } catch (error) { return next(error); }
  });

  app.get('/saas/subscription', requireAuth, async (req, res, next) => {
    try {
      const [rows] = await pool.execute('SELECT * FROM tenant_subscriptions WHERE tenant_id = :tenant_id ORDER BY created_at DESC LIMIT 1', { tenant_id: req.tenant.id });
      return res.json({ data: rows[0] || { tenant_id: req.tenant.id, plan_code: req.tenant.plan_code || 'free', status: 'active' } });
    } catch (error) { return next(error); }
  });

  app.patch('/saas/subscription', requireAuth, tenantManagerOnly, async (req, res, next) => {
    try {
      const plan = String(req.body.plan_code || req.body.plan || 'free');
      await pool.execute(
        `INSERT INTO tenant_subscriptions (id, tenant_id, plan_code, status, metadata)
         VALUES (:id, :tenant_id, :plan_code, 'active', CAST(:metadata AS JSON))
         ON DUPLICATE KEY UPDATE plan_code = VALUES(plan_code), status = VALUES(status), metadata = VALUES(metadata)`,
        { id: randomUUID(), tenant_id: req.tenant.id, plan_code: plan, metadata: JSON.stringify({ changed_by: req.user.id, changed_at: new Date().toISOString() }) }
      );
      return res.json({ data: { tenant_id: req.tenant.id, plan_code: plan, status: 'active' } });
    } catch (error) { return next(error); }
  });
}
