// Public social login providers (Google, Facebook, Reddit, LinkedIn, TikTok).
//
// This module is intentionally separate from the enterprise SSO infrastructure
// in `enterprise-auth.js`. Enterprise SSO requires a tenant administrator to
// register an identity provider in the database; the providers here are
// configured globally via environment variables and are available to every
// visitor who chooses to log in.

import bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { apiOriginFromRequest, hashSecret, normalizeRedirect } from './enterprise-auth.js';

const DEFAULT_USER_AGENT = process.env.SOCIAL_USER_AGENT || 'IbtekarPlatform/1.0 (+https://ibtekar.example)';

const PROVIDER_CATALOG = {
  google: {
    key: 'google',
    name: 'Google',
    authorization_url: 'https://accounts.google.com/o/oauth2/v2/auth',
    token_url: 'https://oauth2.googleapis.com/token',
    userinfo_url: 'https://openidconnect.googleapis.com/v1/userinfo',
    default_scopes: 'openid email profile',
    use_pkce: true,
    extra_auth_params: { access_type: 'online', prompt: 'select_account' },
  },
  facebook: {
    key: 'facebook',
    name: 'Facebook',
    authorization_url: 'https://www.facebook.com/v18.0/dialog/oauth',
    token_url: 'https://graph.facebook.com/v18.0/oauth/access_token',
    userinfo_url: 'https://graph.facebook.com/me?fields=id,name,email,picture',
    default_scopes: 'email,public_profile',
    use_pkce: false,
  },
  reddit: {
    key: 'reddit',
    name: 'Reddit',
    authorization_url: 'https://www.reddit.com/api/v1/authorize',
    token_url: 'https://www.reddit.com/api/v1/access_token',
    userinfo_url: 'https://oauth.reddit.com/api/v1/me',
    default_scopes: 'identity',
    use_pkce: false,
    use_basic_auth: true,
    extra_auth_params: { duration: 'temporary' },
    user_agent_required: true,
  },
  linkedin: {
    key: 'linkedin',
    name: 'LinkedIn',
    authorization_url: 'https://www.linkedin.com/oauth/v2/authorization',
    token_url: 'https://www.linkedin.com/oauth/v2/accessToken',
    userinfo_url: 'https://api.linkedin.com/v2/userinfo',
    default_scopes: 'openid profile email',
    use_pkce: false,
  },
  tiktok: {
    key: 'tiktok',
    name: 'TikTok',
    authorization_url: 'https://www.tiktok.com/v2/auth/authorize/',
    token_url: 'https://open.tiktokapis.com/v2/oauth/token/',
    userinfo_url:
      'https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,avatar_url,display_name,username',
    default_scopes: 'user.info.basic',
    use_pkce: true,
    client_param_name: 'client_key',
  },
};

export const SUPPORTED_SOCIAL_PROVIDERS = Object.keys(PROVIDER_CATALOG);

export function getSocialProviderConfig(key) {
  const definition = PROVIDER_CATALOG[String(key || '').toLowerCase()];
  if (!definition) return null;
  const upper = definition.key.toUpperCase();
  const client_id = String(process.env[`SOCIAL_${upper}_CLIENT_ID`] || '').trim();
  const client_secret = String(process.env[`SOCIAL_${upper}_CLIENT_SECRET`] || '').trim();
  const scopes = String(process.env[`SOCIAL_${upper}_SCOPES`] || definition.default_scopes).trim();
  return { ...definition, client_id, client_secret, scopes };
}

export function listAvailableSocialProviders({ includeUnconfigured = false } = {}) {
  return SUPPORTED_SOCIAL_PROVIDERS
    .map((key) => {
      const cfg = getSocialProviderConfig(key);
      const configured = Boolean(cfg.client_id && cfg.client_secret);
      return { id: cfg.key, name: cfg.name, configured };
    })
    .filter((entry) => includeUnconfigured || entry.configured);
}

export async function ensureSocialAuthSchema(pool) {
  await pool.execute(`CREATE TABLE IF NOT EXISTS social_oauth_states (
    state_hash CHAR(64) PRIMARY KEY,
    provider VARCHAR(64) NOT NULL,
    redirect_to VARCHAR(1000) NOT NULL DEFAULT '/',
    code_verifier VARCHAR(160) NULL,
    nonce VARCHAR(64) NULL,
    expires_at TIMESTAMP NOT NULL,
    consumed_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_social_state_provider (provider, expires_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await pool.execute(`CREATE TABLE IF NOT EXISTS social_oauth_identities (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    provider VARCHAR(64) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    email VARCHAR(255) NULL,
    profile JSON NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_social_identity (provider, subject),
    INDEX idx_social_identity_user (user_id),
    CONSTRAINT fk_social_identity_user FOREIGN KEY (user_id) REFERENCES auth_users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
}

export async function pruneExpiredSocialState(pool) {
  try {
    await pool.execute(
      'DELETE FROM social_oauth_states WHERE expires_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 1 HOUR)'
    );
  } catch {
    // best-effort cleanup; ignore failures
  }
}

function buildRedirectUri(req) {
  return `${apiOriginFromRequest(req)}/auth/social/callback`;
}

export async function createSocialOAuthStart(pool, providerKey, req, redirectTo = '/') {
  const provider = getSocialProviderConfig(providerKey);
  if (!provider) {
    throw Object.assign(new Error('Unknown social provider'), { status: 404 });
  }
  if (!provider.client_id || !provider.client_secret) {
    throw Object.assign(new Error(`${provider.name} login is not configured on the server`), {
      status: 503,
    });
  }

  const state = randomBytes(32).toString('base64url');
  const nonce = randomBytes(24).toString('base64url');
  const codeVerifier = provider.use_pkce ? randomBytes(48).toString('base64url') : null;
  const codeChallenge = codeVerifier
    ? createHash('sha256').update(codeVerifier).digest('base64url')
    : null;

  await pool.execute(
    `INSERT INTO social_oauth_states (state_hash, provider, redirect_to, code_verifier, nonce, expires_at)
     VALUES (:state_hash, :provider, :redirect_to, :code_verifier, :nonce, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 10 MINUTE))`,
    {
      state_hash: hashSecret(state),
      provider: provider.key,
      redirect_to: normalizeRedirect(redirectTo),
      code_verifier: codeVerifier,
      nonce,
    }
  );

  const redirectUri = buildRedirectUri(req);
  const url = new URL(provider.authorization_url);
  const clientParam = provider.client_param_name || 'client_id';
  url.searchParams.set(clientParam, provider.client_id);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', provider.scopes);
  url.searchParams.set('state', state);

  if (provider.key === 'google' || provider.key === 'linkedin') {
    url.searchParams.set('nonce', nonce);
  }
  if (codeChallenge) {
    url.searchParams.set('code_challenge_method', 'S256');
    url.searchParams.set('code_challenge', codeChallenge);
  }
  if (provider.extra_auth_params) {
    for (const [k, v] of Object.entries(provider.extra_auth_params)) {
      url.searchParams.set(k, String(v));
    }
  }

  return { redirect_url: url.toString(), state, redirect_uri: redirectUri };
}

export async function consumeSocialOAuthState(pool, state) {
  if (!state) return null;
  const stateHash = hashSecret(state);
  const [rows] = await pool.execute(
    `SELECT * FROM social_oauth_states
     WHERE state_hash = :stateHash
       AND consumed_at IS NULL
       AND expires_at > CURRENT_TIMESTAMP
     LIMIT 1`,
    { stateHash }
  );
  const row = rows[0];
  if (!row) return null;
  await pool.execute(
    'UPDATE social_oauth_states SET consumed_at = CURRENT_TIMESTAMP WHERE state_hash = :stateHash',
    { stateHash }
  );
  return row;
}

export async function exchangeSocialOAuthCode(providerKey, stateRow, code, req) {
  const provider = getSocialProviderConfig(providerKey);
  if (!provider) throw Object.assign(new Error('Unknown social provider'), { status: 400 });
  if (!provider.client_id) throw Object.assign(new Error('Social provider not configured'), { status: 503 });
  if (!code) throw Object.assign(new Error('Missing authorization code'), { status: 400 });

  const redirectUri = buildRedirectUri(req);
  const body = new URLSearchParams();
  body.set('grant_type', 'authorization_code');
  body.set('code', String(code));
  body.set('redirect_uri', redirectUri);
  if (stateRow?.code_verifier) body.set('code_verifier', stateRow.code_verifier);

  const headers = {
    'Content-Type': 'application/x-www-form-urlencoded',
    Accept: 'application/json',
  };

  const clientParam = provider.client_param_name || 'client_id';
  if (provider.use_basic_auth) {
    headers.Authorization =
      'Basic ' +
      Buffer.from(`${provider.client_id}:${provider.client_secret}`).toString('base64');
  } else {
    body.set(clientParam, provider.client_id);
    if (provider.client_secret) {
      const secretParam = provider.client_param_name === 'client_key' ? 'client_secret' : 'client_secret';
      body.set(secretParam, provider.client_secret);
    }
  }
  if (provider.user_agent_required) {
    headers['User-Agent'] = DEFAULT_USER_AGENT;
  }

  const tokenResponse = await fetch(provider.token_url, {
    method: 'POST',
    headers,
    body: body.toString(),
  });
  const rawText = await tokenResponse.text();
  let tokenPayload = {};
  try {
    tokenPayload = rawText ? JSON.parse(rawText) : {};
  } catch {
    tokenPayload = {};
  }
  if (!tokenResponse.ok) {
    const message =
      tokenPayload?.error_description ||
      tokenPayload?.error_msg ||
      tokenPayload?.error ||
      tokenPayload?.message ||
      `Social token exchange failed (${tokenResponse.status})`;
    throw Object.assign(new Error(String(message)), { status: 401 });
  }

  // TikTok wraps token in { data: { access_token } }
  const accessToken =
    tokenPayload.access_token ||
    tokenPayload?.data?.access_token ||
    null;
  if (!accessToken) {
    throw Object.assign(new Error('Social provider did not return an access token'), { status: 401 });
  }

  let userInfo = {};
  if (provider.userinfo_url) {
    const infoHeaders = {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    };
    if (provider.user_agent_required) infoHeaders['User-Agent'] = DEFAULT_USER_AGENT;
    const infoResponse = await fetch(provider.userinfo_url, { headers: infoHeaders });
    if (infoResponse.ok) {
      try {
        userInfo = await infoResponse.json();
      } catch {
        userInfo = {};
      }
    }
  }

  return {
    token: tokenPayload,
    user: userInfo,
    id_token: tokenPayload.id_token || null,
  };
}

function safeName(value) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, 120);
}

export function normalizeSocialProfile(providerKey, raw) {
  const profile = raw?.user || raw || {};
  switch (providerKey) {
    case 'google': {
      const subject = String(profile.sub || profile.id || '').trim();
      const email = String(profile.email || '').trim().toLowerCase();
      const name = safeName(profile.name || profile.given_name || email.split('@')[0]);
      return {
        provider: 'google',
        subject,
        email,
        name,
        avatar_url: profile.picture || null,
        email_verified: profile.email_verified !== false,
        raw: profile,
      };
    }
    case 'facebook': {
      const subject = String(profile.id || '').trim();
      const email = String(profile.email || '').trim().toLowerCase();
      const picture = profile?.picture?.data?.url || null;
      return {
        provider: 'facebook',
        subject,
        email,
        name: safeName(profile.name || (email ? email.split('@')[0] : '')),
        avatar_url: picture,
        // Facebook only returns email when the user grants the email permission
        // and the address has been confirmed.
        email_verified: Boolean(email),
        raw: profile,
      };
    }
    case 'reddit': {
      const subject = String(profile.id || profile.name || '').trim();
      return {
        provider: 'reddit',
        subject,
        email: '',
        name: safeName(profile.name || subject),
        avatar_url: profile.icon_img || profile.snoovatar_img || null,
        email_verified: false,
        raw: profile,
      };
    }
    case 'linkedin': {
      const subject = String(profile.sub || profile.id || '').trim();
      const email = String(profile.email || '').trim().toLowerCase();
      const composedName = `${profile.given_name || ''} ${profile.family_name || ''}`.trim();
      return {
        provider: 'linkedin',
        subject,
        email,
        name: safeName(profile.name || composedName || email.split('@')[0]),
        avatar_url: profile.picture || null,
        email_verified: profile.email_verified !== false,
        raw: profile,
      };
    }
    case 'tiktok': {
      const data = profile?.data?.user || profile?.user || profile || {};
      const subject = String(data.open_id || data.union_id || data.id || '').trim();
      return {
        provider: 'tiktok',
        subject,
        email: '',
        name: safeName(data.display_name || data.username || subject),
        avatar_url: data.avatar_url || null,
        email_verified: false,
        raw: data,
      };
    }
    default:
      return { provider: providerKey, subject: '', email: '', name: '', avatar_url: null, email_verified: false, raw: profile };
  }
}

/**
 * Find an existing user that matches the social profile, or create a new one.
 * Returns the canonical auth_users.id.
 */
export async function findOrCreateSocialUser(pool, normalizedProfile) {
  const { provider, subject, email, name, email_verified } = normalizedProfile;
  if (!provider || !subject) {
    throw Object.assign(new Error('Social profile is missing provider or subject'), {
      status: 401,
    });
  }

  // 1. Existing identity link wins.
  const [identityRows] = await pool.execute(
    'SELECT user_id FROM social_oauth_identities WHERE provider = :provider AND subject = :subject LIMIT 1',
    { provider, subject }
  );
  if (identityRows[0]) {
    await pool.execute(
      `UPDATE social_oauth_identities
       SET email = :email, profile = CAST(:profile AS JSON), updated_at = CURRENT_TIMESTAMP
       WHERE provider = :provider AND subject = :subject`,
      {
        provider,
        subject,
        email: email || null,
        profile: JSON.stringify(normalizedProfile.raw || {}),
      }
    );
    return { user_id: identityRows[0].user_id, created: false };
  }

  // 2. Match by verified email if the provider gave us one.
  if (email && email_verified) {
    const [userRows] = await pool.execute(
      'SELECT id FROM auth_users WHERE email = :email AND disabled_at IS NULL LIMIT 1',
      { email }
    );
    if (userRows[0]) {
      const userId = userRows[0].id;
      await linkSocialIdentity(pool, { userId, provider, subject, email, profile: normalizedProfile.raw });
      return { user_id: userId, created: false };
    }
  }

  // 3. Otherwise create a fresh user.
  const userId = randomUUID();
  // password_hash is NOT NULL in auth_users; generate an unguessable random one
  // because passwords are never used for social-authenticated accounts.
  const passwordHash = await bcrypt.hash(randomUUID() + randomUUID(), 12);
  const finalEmail = email || syntheticEmail(provider, subject);
  const meta = {
    display_name: name || finalEmail,
    social_provider: provider,
    social_subject: subject,
  };

  await pool.execute(
    `INSERT INTO auth_users (id, email, password_hash, user_metadata, last_login_at)
     VALUES (:id, :email, :password_hash, CAST(:meta AS JSON), CURRENT_TIMESTAMP)`,
    { id: userId, email: finalEmail, password_hash: passwordHash, meta: JSON.stringify(meta) }
  );
  await linkSocialIdentity(pool, { userId, provider, subject, email, profile: normalizedProfile.raw });
  return { user_id: userId, created: true };
}

async function linkSocialIdentity(pool, { userId, provider, subject, email, profile }) {
  await pool.execute(
    `INSERT INTO social_oauth_identities (id, user_id, provider, subject, email, profile)
     VALUES (:id, :user_id, :provider, :subject, :email, CAST(:profile AS JSON))
     ON DUPLICATE KEY UPDATE
       user_id = VALUES(user_id),
       email = VALUES(email),
       profile = VALUES(profile),
       updated_at = CURRENT_TIMESTAMP`,
    {
      id: randomUUID(),
      user_id: userId,
      provider,
      subject,
      email: email || null,
      profile: JSON.stringify(profile || {}),
    }
  );
}

function syntheticEmail(provider, subject) {
  const safeSubject = String(subject).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || randomUUID().slice(0, 8);
  const domain = process.env.SOCIAL_SYNTHETIC_EMAIL_DOMAIN || 'social.ibtekar.local';
  return `${provider}_${safeSubject}@${domain}`;
}
