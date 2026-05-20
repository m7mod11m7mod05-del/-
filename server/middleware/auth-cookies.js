const DEFAULT_COOKIE_NAME = 'ibtekar_session';
const DEFAULT_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

function isProduction() {
  return process.env.NODE_ENV === 'production';
}

function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

function cookieName() {
  return process.env.AUTH_COOKIE_NAME || DEFAULT_COOKIE_NAME;
}

function cookieDomain() {
  return process.env.AUTH_COOKIE_DOMAIN || undefined;
}

function cookieSameSite() {
  const value = String(process.env.AUTH_COOKIE_SAME_SITE || 'lax').toLowerCase();
  return ['strict', 'lax', 'none'].includes(value) ? value : 'lax';
}

function cookieSecure() {
  const sameSite = cookieSameSite();
  if (sameSite === 'none') return true;
  return parseBoolean(process.env.AUTH_COOKIE_SECURE, isProduction());
}

function cookieMaxAgeSeconds() {
  const value = Number(process.env.AUTH_COOKIE_MAX_AGE_SECONDS || process.env.JWT_TTL_SECONDS || DEFAULT_MAX_AGE_SECONDS);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : DEFAULT_MAX_AGE_SECONDS;
}

function baseCookieOptions(overrides = {}) {
  return {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: cookieSameSite(),
    path: '/',
    domain: cookieDomain(),
    maxAge: cookieMaxAgeSeconds() * 1000,
    ...overrides,
  };
}

function decodeCookieValue(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parseCookies(cookieHeader = '') {
  return String(cookieHeader)
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .reduce((cookies, part) => {
      const separatorIndex = part.indexOf('=');
      if (separatorIndex === -1) return cookies;
      const key = part.slice(0, separatorIndex).trim();
      const value = part.slice(separatorIndex + 1).trim();
      if (!key) return cookies;
      cookies[key] = decodeCookieValue(value);
      return cookies;
    }, {});
}

export function getAuthTokenFromRequest(req, options = {}) {
  const header = req?.headers?.authorization || '';
  if (String(header).startsWith('Bearer ')) return String(header).slice(7).trim();

  const name = options.name || cookieName();
  const cookies = req?.cookies || parseCookies(req?.headers?.cookie || '');
  return cookies[name] || '';
}

export function setAuthCookie(res, token, options = {}) {
  if (!res || typeof res.cookie !== 'function') return;
  res.cookie(options.name || cookieName(), token, baseCookieOptions(options.cookieOptions || {}));
}

export function clearAuthCookie(res, options = {}) {
  if (!res || typeof res.clearCookie !== 'function') return;
  const clearOptions = baseCookieOptions({ ...options.cookieOptions, maxAge: 0 });
  delete clearOptions.maxAge;
  res.clearCookie(options.name || cookieName(), clearOptions);
}

export function authCookieToBearer(options = {}) {
  return (req, _res, next) => {
    if (!req.headers.authorization) {
      const token = getAuthTokenFromRequest(req, options);
      if (token) req.headers.authorization = `Bearer ${token}`;
    }
    return next();
  };
}

export function authCookieConfig() {
  return {
    name: cookieName(),
    options: baseCookieOptions(),
  };
}
