import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID, createHash } from 'crypto';
import nodemailer from 'nodemailer';
import { clearAuthCookie, setAuthCookie } from '../middleware/auth-cookies.js';
import { acceptReferralCode, ensureReferralCode } from '../rewards/reward-engine.js';
import { createMfaChallenge, getTenantEnterpriseSettings, listPublicSsoProviders, shouldRequireMfa, verifyMfaChallenge } from '../security/enterprise-auth.js';
import { createTenantForUser, ensureUserTenant, getPreferredTenant, listUserTenants, publicTenant } from '../security/tenant.js';
import { evaluateFeature } from '../security/feature-control.js';
import { safeJson } from '../security/policy-engine.js';

function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    user_metadata: safeJson(user.user_metadata, {}),
    created_at: user.created_at,
    last_login_at: user.last_login_at,
  };
}

function createResetToken() {
  const raw = randomUUID() + randomUUID();
  const hash = createHash('sha256').update(raw).digest('hex');
  return { raw, hash };
}

function getResetUrl(appOrigin, rawToken) {
  const base = process.env.PASSWORD_RESET_URL || `${appOrigin.split(',')[0].replace(/\/$/, '')}/reset-password`;
  const joiner = base.includes('?') ? '&' : '?';
  return `${base}${joiner}token=${encodeURIComponent(rawToken)}`;
}

async function sendPasswordResetEmail(email, resetUrl) {
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASSWORD;
  const from = process.env.SMTP_FROM || smtpUser;
  if (!smtpHost || !from) return { delivered: false, reason: 'SMTP is not configured' };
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
  if (!smtpHost || !from) return { delivered: false, reason: 'SMTP is not configured' };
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
    text: `رمز التحقق الخاص بك هو: ${code}`,
    html: `<p>رمز التحقق الخاص بك هو:</p><h2 style="letter-spacing:4px">${code}</h2>`,
  });
  return { delivered: true };
}

async function defaultPersistProfile(pool, user, tenant, displayName) {
  const profile = {
    id: randomUUID(),
    tenant_id: tenant.id,
    user_id: user.id,
    display_name: displayName,
    avatar_url: null,
    specialty: null,
    bio: null,
    points: 0,
    created_at: new Date().toISOString(),
  };
  await pool.execute(
    `INSERT INTO app_records (id, tenant_id, table_name, owner_id, data, created_at, updated_at)
     VALUES (:id, :tenant_id, 'profiles', :owner_id, CAST(:data AS JSON), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
     ON DUPLICATE KEY UPDATE data = VALUES(data), updated_at = CURRENT_TIMESTAMP`,
    { id: profile.id, tenant_id: tenant.id, owner_id: user.id, data: JSON.stringify(profile) }
  );
}

export function registerAuthRoutes(app, context) {
  const { pool, jwtSecret, appOrigin, requireAuth, getUserById, signSession, persistProfile = defaultPersistProfile } = context;

  function signEnterpriseSession(user, tenant = null, tenants = [], options = {}) {
    if (signSession) return signSession(user, tenant, tenants, options);
    const payload = {
      sub: user.id,
      email: user.email,
      tenant_id: tenant?.id || null,
      tenant_slug: tenant?.slug || null,
      method: options.method || 'pwd',
      amr: options.amr || ['pwd'],
      mfa: Boolean(options.mfaVerified),
    };
    const expiresIn = Number(process.env.JWT_TTL_SECONDS || 604800);
    const access_token = jwt.sign(payload, jwtSecret, { expiresIn });
    return {
      access_token,
      token_type: 'bearer',
      expires_in: expiresIn,
      user: publicUser(user),
      tenant: publicTenant(tenant),
      tenants: tenants.map(publicTenant),
    };
  }

  app.get('/auth/session', requireAuth, async (req, res, next) => {
    try {
      const tenants = await listUserTenants(pool, req.user.id);
      const session = await signEnterpriseSession(req.user, req.tenant, tenants, { method: req.authClaims?.method || 'cookie', amr: req.authClaims?.amr || ['cookie'], mfaVerified: Boolean(req.authClaims?.mfa) });
      setAuthCookie(res, session.access_token);
      return res.json({ session, user: publicUser(req.user) });
    } catch (error) { return next(error); }
  });

  app.post('/auth/logout', (_req, res) => {
    clearAuthCookie(res);
    return res.status(204).send();
  });

  app.post('/auth/signup', async (req, res, next) => {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      const password = String(req.body.password || '');
      const displayName = String(req.body.display_name || email).slice(0, 120);
      if (!email || password.length < 8) return res.status(400).json({ error: 'Valid email and password with at least 8 characters are required' });
      const id = randomUUID();
      const password_hash = await bcrypt.hash(password, 12);
      await pool.execute('INSERT INTO auth_users (id, email, password_hash, user_metadata) VALUES (:id, :email, :password_hash, CAST(:meta AS JSON))', { id, email, password_hash, meta: JSON.stringify({ display_name: displayName }) });
      const user = await getUserById(id);
      const tenant = await createTenantForUser(pool, user, { displayName: `${displayName} Workspace`, slug: req.body.tenant_slug || displayName });
      await persistProfile(pool, user, tenant, displayName, req);
      await ensureReferralCode(pool, tenant.id, id).catch(() => undefined);
      const referralCode = String(req.body.referral_code || req.body.ref || req.query?.ref || '').trim();
      if (referralCode) await acceptReferralCode(pool, { tenant_id: tenant.id, referred_user_id: id, referral_code: referralCode, metadata: { accepted_during_signup: true } }).catch(() => undefined);
      const tenants = await listUserTenants(pool, id);
      const session = await signEnterpriseSession(user, tenant, tenants, { method: 'pwd', amr: ['pwd'] });
      setAuthCookie(res, session.access_token);
      return res.json({ session, user: publicUser(user) });
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email already registered' });
      return next(error);
    }
  });

  app.post('/auth/login', async (req, res, next) => {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      const password = String(req.body.password || '');
      const [rows] = await pool.execute('SELECT * FROM auth_users WHERE email = :email AND disabled_at IS NULL LIMIT 1', { email });
      const user = rows[0];
      if (!user || !(await bcrypt.compare(password, user.password_hash))) return res.status(401).json({ error: 'Invalid email or password' });
      await pool.execute('UPDATE auth_users SET last_login_at = CURRENT_TIMESTAMP WHERE id = :id', { id: user.id });
      const normalizedUser = { ...user, user_metadata: safeJson(user.user_metadata, {}) };
      const tenant = await getPreferredTenant(pool, normalizedUser.id, req.headers['x-tenant-id'] || req.body.tenant_id, req.headers['x-tenant-slug'] || req.body.tenant_slug);
      const tenants = await listUserTenants(pool, normalizedUser.id);
      const enterprisePolicy = await getTenantEnterpriseSettings(pool, tenant.id).catch(() => ({ sso_required: false, sso_required_domains: [] }));
      const ssoFeature = await evaluateFeature(pool, { featureKey: 'sso', tenant, user: normalizedUser }).catch(() => ({ enabled: false }));
      const emailDomain = String(normalizedUser.email || '').split('@').pop()?.toLowerCase() || '';
      const domainRequiresSso = ssoFeature.enabled && enterprisePolicy.sso_required && (!enterprisePolicy.sso_required_domains?.length || enterprisePolicy.sso_required_domains.map((domain) => String(domain).toLowerCase()).includes(emailDomain));
      if (domainRequiresSso) return res.status(403).json({ error: 'SSO is required for this tenant', sso_required: true, providers: await listPublicSsoProviders(pool, { tenant_id: tenant.id, email: normalizedUser.email }).catch(() => []) });
      const mfaFeature = await evaluateFeature(pool, { featureKey: 'mfa', tenant, user: normalizedUser }).catch(() => ({ enabled: false }));
      const mfa = mfaFeature.enabled ? await shouldRequireMfa(pool, tenant.id, normalizedUser.id) : { required: false, methods: [] };
      if (mfa.required) {
        const factorType = mfa.methods.includes('totp') ? 'totp' : 'email_otp';
        const challenge = await createMfaChallenge(pool, { tenantId: tenant.id, userId: normalizedUser.id, factorType, purpose: 'login', metadata: { method: 'pwd' } });
        if (challenge.otp) await sendMfaCodeEmail(normalizedUser.email, challenge.otp).catch(() => undefined);
        return res.status(202).json({ mfa_required: true, challenge_id: challenge.id, methods: mfa.methods, tenant: publicTenant(tenant), user: publicUser(normalizedUser) });
      }
      const session = await signEnterpriseSession(normalizedUser, tenant, tenants, { method: 'pwd', amr: ['pwd'] });
      setAuthCookie(res, session.access_token);
      return res.json({ session, user: publicUser(normalizedUser) });
    } catch (error) { return next(error); }
  });

  app.post('/auth/mfa/verify', async (req, res, next) => {
    try {
      const result = await verifyMfaChallenge(pool, { challengeId: req.body.challenge_id, code: req.body.code });
      const user = await getUserById(result.user_id);
      const tenant = await ensureUserTenant(pool, user);
      const tenants = await listUserTenants(pool, user.id);
      const session = await signEnterpriseSession(user, tenant, tenants, { method: 'mfa', amr: ['pwd', 'mfa'], mfaVerified: true });
      setAuthCookie(res, session.access_token);
      return res.json({ session, user: publicUser(user) });
    } catch (error) { return next(error); }
  });

  app.post('/auth/reset-password', async (req, res, next) => {
    try {
      const email = String(req.body.email || '').trim().toLowerCase();
      if (!email) return res.status(400).json({ error: 'Email is required' });
      const [rows] = await pool.execute('SELECT id, email FROM auth_users WHERE email = :email AND disabled_at IS NULL LIMIT 1', { email });
      const user = rows[0];
      if (user) {
        const { raw, hash } = createResetToken();
        await pool.execute('DELETE FROM password_reset_tokens WHERE user_id = :user_id OR expires_at < CURRENT_TIMESTAMP', { user_id: user.id });
        await pool.execute('INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at) VALUES (:id, :user_id, :token_hash, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL :ttl MINUTE))', { id: randomUUID(), user_id: user.id, token_hash: hash, ttl: Number(process.env.PASSWORD_RESET_TTL_MINUTES || 60) });
        await sendPasswordResetEmail(user.email, getResetUrl(appOrigin, raw));
      }
      return res.status(202).json({ ok: true, message: 'If this email exists, a password reset link has been sent.' });
    } catch (error) { return next(error); }
  });

  app.post('/auth/confirm-reset-password', async (req, res, next) => {
    try {
      const token = String(req.body.token || '');
      const password = String(req.body.password || '');
      if (!token || password.length < 8) return res.status(400).json({ error: 'Valid token and password with at least 8 characters are required' });
      const token_hash = createHash('sha256').update(token).digest('hex');
      const [tokens] = await pool.execute('SELECT * FROM password_reset_tokens WHERE token_hash = :token_hash AND used_at IS NULL AND expires_at > CURRENT_TIMESTAMP LIMIT 1', { token_hash });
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
      return res.json({ session, user: publicUser(user) });
    } catch (error) { return next(error); }
  });

  app.patch('/auth/user', requireAuth, async (req, res, next) => {
    try {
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
    } catch (error) { return next(error); }
  });
}
