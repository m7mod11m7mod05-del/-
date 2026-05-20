// Public social-login routes (Google / Facebook / Reddit / LinkedIn / TikTok).
//
// These routes intentionally live outside the enterprise SSO flow so that
// regular visitors can sign in with a mainstream identity provider without a
// tenant administrator having to register an OIDC application in the admin UI.

import {
  consumeSocialOAuthState,
  createSocialOAuthStart,
  exchangeSocialOAuthCode,
  findOrCreateSocialUser,
  getSocialProviderConfig,
  listAvailableSocialProviders,
  normalizeSocialProfile,
  pruneExpiredSocialState,
} from '../security/social-auth.js';

/**
 * Register the social-auth routes on the given Express app.
 *
 * @param {import('express').Express} app
 * @param {object} context
 * @param {import('mysql2/promise').Pool} context.pool
 * @param {(user: any, tenant: any, tenants: any[], options?: any) => Promise<any>} context.signSession
 *        Same signSession helper used elsewhere – returns { access_token, ... }.
 * @param {(res: any, token: string) => void} context.setAuthCookie
 * @param {(redirectTo: string, session?: any) => string} context.appRedirectWithSession
 * @param {(id: string) => Promise<any>} context.getUserById
 * @param {(pool: any, user: any) => Promise<any>} context.ensureUserTenant
 * @param {(pool: any, userId: string) => Promise<any[]>} context.listUserTenants
 * @param {(pool: any, user: any, tenant: any, displayName: string) => Promise<void>} [context.persistProfile]
 */
export function registerSocialAuthRoutes(app, context) {
  const {
    pool,
    signSession,
    setAuthCookie,
    appRedirectWithSession,
    getUserById,
    ensureUserTenant,
    listUserTenants,
    persistProfile,
  } = context;

  if (!pool) throw new Error('registerSocialAuthRoutes requires a MySQL pool');

  app.get('/auth/social/providers', (_req, res) => {
    res.json({ data: listAvailableSocialProviders() });
  });

  app.get('/auth/social/:providerKey/start', async (req, res, next) => {
    try {
      const providerKey = String(req.params.providerKey || '').toLowerCase();
      const provider = getSocialProviderConfig(providerKey);
      if (!provider) return res.status(404).json({ error: 'Unknown social provider' });
      if (!provider.client_id || !provider.client_secret) {
        return res.status(503).json({
          error: `${provider.name} login is not configured on this server`,
          provider: providerKey,
        });
      }

      // Best-effort cleanup of expired states.
      void pruneExpiredSocialState(pool);

      const redirectTo = String(req.query.redirect_to || '/');
      const start = await createSocialOAuthStart(pool, providerKey, req, redirectTo);
      if (req.query.format === 'json') {
        return res.json({ data: { redirect_url: start.redirect_url, provider: providerKey } });
      }
      return res.redirect(start.redirect_url);
    } catch (error) {
      return next(error);
    }
  });

  app.get('/auth/social/callback', async (req, res, next) => {
    try {
      // Some providers send back a user-cancellation as `error=access_denied`.
      if (req.query.error) {
        const message = String(req.query.error_description || req.query.error);
        return res.redirect(appRedirectWithSession('/auth', { error: message }));
      }

      const stateRow = await consumeSocialOAuthState(pool, String(req.query.state || ''));
      if (!stateRow) return res.status(401).json({ error: 'Invalid or expired social state' });

      const providerKey = String(stateRow.provider).toLowerCase();
      const provider = getSocialProviderConfig(providerKey);
      if (!provider) return res.status(404).json({ error: 'Unknown social provider' });

      const exchange = await exchangeSocialOAuthCode(
        providerKey,
        stateRow,
        String(req.query.code || ''),
        req
      );
      const normalized = normalizeSocialProfile(providerKey, {
        user: exchange.user,
        token: exchange.token,
      });
      if (!normalized.subject) {
        return res.status(401).json({ error: 'Social provider did not return a stable subject' });
      }

      const { user_id, created } = await findOrCreateSocialUser(pool, normalized);
      const user = await getUserById(user_id);
      if (!user) return res.status(401).json({ error: 'Failed to load social user' });

      // Update last_login_at without overwriting other fields.
      await pool
        .execute('UPDATE auth_users SET last_login_at = CURRENT_TIMESTAMP WHERE id = :id', {
          id: user_id,
        })
        .catch(() => undefined);

      const tenant = await ensureUserTenant(pool, user);
      const tenants = await listUserTenants(pool, user.id);

      if (created && typeof persistProfile === 'function') {
        await persistProfile(pool, user, tenant, normalized.name).catch(() => undefined);
      }

      const session = await signSession(user, tenant, tenants, {
        method: `social_${providerKey}`,
        amr: [`social_${providerKey}`],
      });
      setAuthCookie(res, session.access_token);

      const redirectTarget = stateRow.redirect_to || '/';
      return res.redirect(appRedirectWithSession(redirectTarget, session));
    } catch (error) {
      return next(error);
    }
  });
}
