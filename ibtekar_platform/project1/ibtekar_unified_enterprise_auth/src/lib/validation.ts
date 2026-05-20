const CONTROL_CHARACTERS_REGEX = /[\u0000-\u001F\u007F]/g;
const URL_REGEX = /^https?:\/\//i;
// Strictly HTTPS — blocks javascript:, data:, blob:, etc.
const HTTPS_ONLY_REGEX = /^https:\/\//i;
const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const sanitizeText = (value: string, maxLength = 1000) => {
  return value
    .replace(CONTROL_CHARACTERS_REGEX, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
};

export const sanitizeMultilineText = (value: string, maxLength = 2000) => {
  return value
    .replace(CONTROL_CHARACTERS_REGEX, " ")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, maxLength);
};

export const sanitizeOptionalText = (value: string, maxLength = 1000) => {
  const sanitized = sanitizeText(value, maxLength);
  return sanitized || null;
};

export const normalizeEmail = (value: string) => sanitizeText(value, 254).toLowerCase();

export const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

export const isValidUrl = (value: string) => URL_REGEX.test(sanitizeText(value, 500));

/** Only accepts HTTPS URLs — blocks javascript:, data:, blob:, etc. */
export const isValidHttpsUrl = (value: string) =>
  HTTPS_ONLY_REGEX.test(sanitizeText(value, 500));

/**
 * Returns the avatar URL only if it is a valid HTTPS URL.
 * Pass this result to <img src={...}> to prevent XSS via crafted URLs.
 */
export const safeAvatarUrl = (url: string | null | undefined): string | null => {
  if (!url) return null;
  const cleaned = sanitizeText(url, 500);
  return isValidHttpsUrl(cleaned) ? cleaned : null;
};

export const isValidEmail = (value: string) => SIMPLE_EMAIL_REGEX.test(normalizeEmail(value));

export const parsePositiveAmount = (value: string, { min = 0.01, max = 100000000 } = {}) => {
  const num = Number.parseFloat(value);
  if (!Number.isFinite(num)) return null;
  if (num < min || num > max) return null;
  return Math.round(num * 100) / 100;
};

export const isFutureDate = (value: string) => {
  if (!value) return false;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return date >= now;
};

export const sanitizeStringArray = (values: string[], maxItems = 10, maxLength = 50) => {
  return Array.from(
    new Set(
      values
        .map((value) => sanitizeText(value, maxLength))
        .filter(Boolean),
    ),
  ).slice(0, maxItems);
};
