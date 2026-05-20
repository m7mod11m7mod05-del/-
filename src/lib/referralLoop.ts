import { publicFeatureFlags } from "@/config/publicFeatures";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");
const SESSION_KEY = "ibtekar_mysql_session";
const REFERRAL_CODE_KEY = "ibtekar_referral_code";
const REFERRAL_LINK_KEY = "ibtekar_referral_link_code";
const VISITOR_ID_KEY = "ibtekar_referral_visitor_id";

export type ReferralTrackingParams = {
  ref?: string | null;
  rl?: string | null;
  visitorId?: string | null;
  projectId?: string | null;
  source?: string;
  path?: string;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_content?: string | null;
  utm_term?: string | null;
};

export type ReferralLinkOptions = {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
  linkCode?: string | null;
};

const getSessionToken = () => {
  if (typeof window === "undefined") return "";
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    return session?.access_token || "";
  } catch {
    return "";
  }
};

const referralFetch = async (path: string, init: RequestInit = {}) => {
  const headers = new Headers(init.headers || {});
  if (!(init.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const token = getSessionToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers, credentials: "include" });
  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json") ? await response.json().catch(() => ({})) : await response.text();
  if (!response.ok) throw new Error(typeof payload === "object" && payload?.error ? payload.error : "Referral request failed");
  return payload;
};

const safeUuid = () => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `visitor_${Date.now()}_${Math.random().toString(36).slice(2)}`;
};

const getCurrentParams = () => (typeof window === "undefined" ? new URLSearchParams() : new URLSearchParams(window.location.search));

const pickTrackingParams = (params = getCurrentParams()) => ({
  utm_source: params.get("utm_source"),
  utm_medium: params.get("utm_medium"),
  utm_campaign: params.get("utm_campaign"),
  utm_content: params.get("utm_content"),
  utm_term: params.get("utm_term"),
});

export const getReferralVisitorId = () => {
  if (typeof window === "undefined") return "";
  let visitorId = localStorage.getItem(VISITOR_ID_KEY);
  if (!visitorId) {
    visitorId = safeUuid();
    localStorage.setItem(VISITOR_ID_KEY, visitorId);
  }
  return visitorId;
};

export const getStoredReferralCode = () => (typeof window === "undefined" ? "" : localStorage.getItem(REFERRAL_CODE_KEY) || "");
export const getStoredReferralLinkCode = () => (typeof window === "undefined" ? "" : localStorage.getItem(REFERRAL_LINK_KEY) || "");

export const storeReferralCode = (code?: string | null) => {
  const value = String(code || "").trim();
  if (typeof window === "undefined" || !value) return "";
  localStorage.setItem(REFERRAL_CODE_KEY, value);
  return value;
};

export const storeReferralLinkCode = (code?: string | null) => {
  const value = String(code || "").trim();
  if (typeof window === "undefined" || !value) return "";
  localStorage.setItem(REFERRAL_LINK_KEY, value);
  return value;
};

export const captureReferralParams = () => {
  if (typeof window === "undefined") return { ref: "", rl: "", ...pickTrackingParams() };
  const params = getCurrentParams();
  const ref = storeReferralCode(params.get("ref")) || getStoredReferralCode();
  const rl = storeReferralLinkCode(params.get("rl")) || getStoredReferralLinkCode();
  return { ref, rl, ...pickTrackingParams(params) };
};

export const appendReferralParam = (url: string, code?: string | null, options: ReferralLinkOptions = {}) => {
  const value = String(code || "").trim();
  if (!url || !value) return url;
  const parsed = new URL(url, typeof window !== "undefined" ? window.location.origin : "https://example.com");
  parsed.searchParams.set("ref", value);
  if (options.linkCode) parsed.searchParams.set("rl", String(options.linkCode));
  parsed.searchParams.set("utm_source", options.source || "referral");
  parsed.searchParams.set("utm_medium", options.medium || "member_share");
  parsed.searchParams.set("utm_campaign", options.campaign || "member_referral");
  if (options.content) parsed.searchParams.set("utm_content", options.content);
  if (options.term) parsed.searchParams.set("utm_term", options.term);
  return parsed.toString();
};

export const buildReferralShareLinks = (url: string, code: string, options: ReferralLinkOptions = {}) => {
  const link = appendReferralParam(url, code, options);
  const encoded = encodeURIComponent(link);
  const title = encodeURIComponent("انضم إلى منصة ابتكار عبر رابط دعوتي");
  return {
    link,
    whatsapp: `https://wa.me/?text=${title}%20${encoded}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encoded}`,
    x: `https://twitter.com/intent/tweet?text=${title}&url=${encoded}`,
    email: `mailto:?subject=${title}&body=${encoded}`,
  };
};

export const captureReferralVisit = async ({ projectId, source = "project_share" }: { projectId?: string | null; source?: string } = {}) => {
  if (!publicFeatureFlags.viralSharing || typeof window === "undefined") return null;
  const captured = captureReferralParams();
  const ref = captured.ref || getStoredReferralCode();
  const rl = captured.rl || getStoredReferralLinkCode();
  if (!ref && !rl) return null;
  const visitorId = getReferralVisitorId();
  return referralFetch("/referrals/visit", {
    method: "POST",
    body: JSON.stringify({
      ref,
      rl,
      visitor_id: visitorId,
      project_id: projectId || null,
      source,
      path: `${window.location.pathname}${window.location.search}`,
      ...pickTrackingParams(),
    }),
  }).catch(() => null);
};

const PUBLIC_REFERRAL_TRACKING_EVENTS = new Set(["impression", "click", "visit"]);

export const trackReferralEvent = async (eventType: string, payload: ReferralTrackingParams = {}) => {
  if (!publicFeatureFlags.viralSharing) return null;
  const safeEventType = String(eventType || "visit").trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_");
  if (!PUBLIC_REFERRAL_TRACKING_EVENTS.has(safeEventType)) return null;
  const captured = captureReferralParams();
  const ref = payload.ref || captured.ref || getStoredReferralCode();
  const rl = payload.rl || captured.rl || getStoredReferralLinkCode();
  if (!ref && !rl) return null;
  const body = {
    event_type: safeEventType,
    ref,
    rl,
    short_code: rl,
    visitor_id: payload.visitorId || getReferralVisitorId(),
    project_id: payload.projectId || null,
    source: payload.source || captured.utm_source || "referral",
    path: payload.path || (typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : ""),
    utm_source: payload.utm_source ?? captured.utm_source,
    utm_medium: payload.utm_medium ?? captured.utm_medium,
    utm_campaign: payload.utm_campaign ?? captured.utm_campaign,
    utm_content: payload.utm_content ?? captured.utm_content,
    utm_term: payload.utm_term ?? captured.utm_term,
  };
  return referralFetch("/growth/referrals/track", {
    method: "POST",
    body: JSON.stringify(body),
  }).catch(() => null);
};

export const fetchMyReferralCode = async () => {
  if (!publicFeatureFlags.viralSharing || !getSessionToken()) return "";
  const result = await referralFetch("/referrals/code").catch(() => null);
  return result?.data?.referral_code || result?.referral_code || "";
};

export const recordSignupReferralConversion = async () => {
  if (!publicFeatureFlags.viralSharing) return null;
  const ref = getStoredReferralCode();
  const rl = getStoredReferralLinkCode();
  if ((!ref && !rl) || !getSessionToken()) return null;
  return referralFetch("/referrals/convert/signup", {
    method: "POST",
    body: JSON.stringify({ ref, rl, visitor_id: getReferralVisitorId(), source: "signup", ...pickTrackingParams() }),
  }).catch(() => null);
};

export const recordProjectReferralConversion = async (projectId?: string | null) => {
  if (!publicFeatureFlags.viralSharing) return null;
  const ref = getStoredReferralCode();
  const rl = getStoredReferralLinkCode();
  if ((!ref && !rl) || !getSessionToken()) return null;
  return referralFetch("/referrals/convert/project", {
    method: "POST",
    body: JSON.stringify({ ref, rl, visitor_id: getReferralVisitorId(), project_id: projectId || null, source: "project_created", ...pickTrackingParams() }),
  }).catch(() => null);
};
