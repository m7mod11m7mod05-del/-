import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { createPool } from 'mysql2/promise';
import path from 'path';
import { fileURLToPath } from 'url';
import { createAuthMiddleware } from './middleware/auth.js';
import { assertRuntimeSchema, createSchemaCheckMiddleware } from './middleware/schema-check.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerSaasRoutes } from './routes/saas.js';
import { registerEnterpriseRoutes } from './routes/enterprise.js';
import { registerDatabaseRoutes } from './routes/database.js';
import { createUploadMiddleware, registerStorageRoutes } from './routes/storage.js';
import { registerGrowthRoutes } from './growth/routes.js';
import { registerRewardsRoutes } from './rewards/routes.js';
import { registerPublicApi } from './functions/public-api.js';
import { notifyActivity } from './functions/notify-activity.js';
import { createConversation } from './functions/create-conversation.js';
import { aiAssistant } from './functions/ai-assistant.js';
import { ensureRewardsSchema } from './rewards/reward-engine.js';
import { ensureGrowthRevenueSchema } from './growth/growth-engine.js';
import { assertFeatureEnabled, ensureFeatureControlSchema, listFeatureCatalog, publicFeatureDecision } from './security/feature-control.js';
import { ensureEnterpriseAuthSchema } from './security/enterprise-auth.js';
import { ensureSaasSchema } from './security/tenant.js';
import { isAdmin } from './security/policy-engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PORT = Number(process.env.PORT || 8080);
const DEFAULT_APP_ORIGIN = process.env.APP_ORIGIN || 'http://localhost:5173';

export function createPoolFromEnv() {
  return createPool({
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'ibtekar',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'ibtekar',
    waitForConnections: true,
    connectionLimit: Number(process.env.MYSQL_CONNECTION_LIMIT || 10),
    namedPlaceholders: true,
    timezone: 'Z',
  });
}

export async function ensureCoreSchemas(pool) {
  await ensureSaasSchema(pool);
  await ensureFeatureControlSchema(pool);
  await ensureEnterpriseAuthSchema(pool);
  await ensureRewardsSchema(pool);
  await ensureGrowthRevenueSchema(pool);
}

function createFeatureHelpers(pool) {
  async function resolveRequestTenant(req) {
    return req.tenant || null;
  }

  function sendFeatureDisabled(res, decision, options = {}) {
    const payload = { error: 'feature_disabled', feature: publicFeatureDecision(decision) };
    if (options.publicNotFound) return res.status(404).json(payload);
    const status = decision.source === 'plan_entitlement' || decision.source === 'catalog_default' ? 402 : 403;
    return res.status(status).json(payload);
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

  return { requireFeatureEnabled, requireRequestFeature, sendFeatureDisabled };
}

export async function createServer(options = {}) {
  const app = express();
  const pool = options.pool || createPoolFromEnv();
  const jwtSecret = options.jwtSecret || process.env.JWT_SECRET;
  const appOrigin = options.appOrigin || DEFAULT_APP_ORIGIN;
  if (!jwtSecret || jwtSecret.length < 32) throw new Error('JWT_SECRET must be set and at least 32 characters long.');

  if (options.ensureSchemas !== false) await ensureCoreSchemas(pool);
  if (options.checkSchema !== false) await assertRuntimeSchema(pool, { record: options.recordSchemaChecks !== false });

  const allowedOrigins = new Set(appOrigin.split(',').map((origin) => origin.trim()).filter(Boolean));
  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({
    origin(origin, cb) {
      if (!origin || allowedOrigins.has(origin)) return cb(null, true);
      return cb(new Error('Origin not allowed'));
    },
    credentials: true,
  }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(createSchemaCheckMiddleware({ pool, enabled: options.checkSchema !== false }));

  const auth = createAuthMiddleware({ pool, jwtSecret });
  app.use(auth.authCookieToBearer);
  app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: Number(process.env.RATE_LIMIT || 600), standardHeaders: true, legacyHeaders: false }));
  app.use('/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: Number(process.env.AUTH_RATE_LIMIT || 50), standardHeaders: true, legacyHeaders: false }));

  const features = createFeatureHelpers(pool);
  const uploadRoot = options.uploadRoot || process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads');
  const upload = createUploadMiddleware(uploadRoot);
  const context = { pool, jwtSecret, appOrigin, uploadRoot, upload, ...auth, ...features };

  app.get('/health', async (_req, res) => res.json({ ok: true, service: 'ibtekar-api', modular: true }));
  app.get('/features/catalog', auth.optionalAuth, async (_req, res, next) => {
    try { return res.json({ data: await listFeatureCatalog(pool) }); } catch (error) { return next(error); }
  });

  registerAuthRoutes(app, context);
  registerSaasRoutes(app, context);
  registerEnterpriseRoutes(app, { ...context, enterpriseAdminOnly: auth.tenantManagerOnly });
  registerDatabaseRoutes(app, context);
  registerStorageRoutes(app, context);

  registerGrowthRoutes(app, { pool, requireAuth: auth.requireAuth, optionalAuth: auth.optionalAuth, requireFeatureEnabled: features.requireFeatureEnabled, isAdmin });
  app.use('/rewards', (req, res, next) => {
    if (req.path === '/health') return next();
    return auth.optionalAuth(req, res, () => features.requireFeatureEnabled('rewards')(req, res, next));
  });
  registerRewardsRoutes(app, { pool, requireAuth: auth.requireAuth, optionalAuth: auth.optionalAuth, isAdmin });

  app.post('/functions/notify-activity', auth.requireAuth, (req, res) => notifyActivity(pool, req, res));
  app.post('/functions/create-conversation', auth.requireAuth, (req, res) => createConversation(pool, req, res));
  app.post('/functions/ai-assistant', auth.requireAuth, features.requireFeatureEnabled('ai_assistant'), (req, res) => aiAssistant(pool, req, res));
  app.use('/functions/public-api', auth.optionalAuth, features.requireFeatureEnabled('api'));
  registerPublicApi(app, pool, auth.optionalAuth);

  app.use((error, _req, res, _next) => {
    const status = error.status || 500;
    if (status >= 500) console.error(error);
    return res.status(status).json({ error: status >= 500 ? 'Internal server error' : error.message });
  });

  return { app, pool };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { app } = await createServer();
  app.listen(DEFAULT_PORT, () => console.log(`Ibtekar modular API listening on :${DEFAULT_PORT}`));
}
