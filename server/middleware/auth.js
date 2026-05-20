import jwt from 'jsonwebtoken';
import { authCookieToBearer } from './auth-cookies.js';
import { getPreferredTenant, publicTenant, requireTenantManager } from '../security/tenant.js';
import { isAdmin, safeJson } from '../security/policy-engine.js';

export function createAuthMiddleware({ pool, jwtSecret }) {
  if (!pool) throw new Error('createAuthMiddleware requires a MySQL pool');
  if (!jwtSecret || jwtSecret.length < 32) throw new Error('JWT secret must be at least 32 characters');

  async function getUserById(id) {
    const [rows] = await pool.execute('SELECT * FROM auth_users WHERE id = :id AND disabled_at IS NULL LIMIT 1', { id });
    const user = rows[0];
    return user ? { ...user, user_metadata: safeJson(user.user_metadata, {}) } : null;
  }

  async function attachUser(req, token) {
    const payload = jwt.verify(token, jwtSecret);
    const userId = payload.sub || payload.user_id;
    if (!userId) return null;
    const user = await getUserById(userId);
    if (!user) return null;
    const tenant = await getPreferredTenant(
      pool,
      user.id,
      req.headers['x-tenant-id'] || payload.tenant_id,
      req.headers['x-tenant-slug'] || payload.tenant_slug
    );
    req.user = user;
    req.tenant = tenant;
    req.authClaims = payload;
    return { user, tenant };
  }

  async function optionalAuth(req, _res, next) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : null;
    if (!token) return next();
    try {
      await attachUser(req, token);
      return next();
    } catch (_error) {
      return next();
    }
  }

  async function requireAuth(req, res, next) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : null;
    if (!token) return res.status(401).json({ error: 'Missing bearer token' });
    try {
      const result = await attachUser(req, token);
      if (!result) return res.status(401).json({ error: 'Invalid token' });
      return next();
    } catch (_error) {
      return res.status(401).json({ error: 'Invalid token' });
    }
  }

  async function tenantManagerOnly(req, res, next) {
    try {
      const allowed = await requireTenantManager(pool, req.user, req.tenant?.id);
      if (!allowed) return res.status(403).json({ error: 'Tenant manager role required' });
      return next();
    } catch (error) {
      return next(error);
    }
  }

  async function platformAdminOnly(req, res, next) {
    try {
      if (!(await isAdmin(pool, req.user, publicTenant(req.tenant)))) return res.status(403).json({ error: 'Platform admin role required' });
      return next();
    } catch (error) {
      return next(error);
    }
  }

  return {
    authCookieToBearer: authCookieToBearer(),
    attachUser,
    getUserById,
    optionalAuth,
    requireAuth,
    tenantManagerOnly,
    platformAdminOnly,
  };
}
