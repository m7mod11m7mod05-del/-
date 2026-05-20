import { publicFeatureFlags } from "@/config/publicFeatures";
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");
const SESSION_KEY = "ibtekar_mysql_session";

const REFERRAL_CODE_KEY = "ibtekar_referral_code";

const getStoredReferralCode = () => (typeof window === "undefined" ? "" : localStorage.getItem(REFERRAL_CODE_KEY) || "");

export type VisibilityBadges = {
  active_project?: boolean;
  most_shared?: boolean;
  most_viewed?: boolean;
};

export type ProjectVisibilityScore = {
  project_id: string;
  total_score: number;
  visit_points: number;
  signup_points: number;
  investor_interest_points: number;
  referred_project_points: number;
  visit_count: number;
  signup_count: number;
  investor_interest_count: number;
  referred_project_count: number;
  last_activity_at?: string | null;
  badges?: VisibilityBadges;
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

const visibilityFetch = async (path: string, init: RequestInit = {}) => {
  const headers = new Headers(init.headers || {});
  if (!(init.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const token = getSessionToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers, credentials: "include" });
  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json") ? await response.json().catch(() => ({})) : await response.text();
  if (!response.ok) throw new Error(typeof payload === "object" && payload?.error ? payload.error : "Visibility request failed");
  return payload;
};

const toScoreMap = (rows: ProjectVisibilityScore[] = []) =>
  rows.reduce<Record<string, ProjectVisibilityScore>>((acc, score) => {
    acc[String(score.project_id)] = {
      ...score,
      total_score: Number(score.total_score || 0),
      visit_count: Number(score.visit_count || 0),
      signup_count: Number(score.signup_count || 0),
      investor_interest_count: Number(score.investor_interest_count || 0),
      referred_project_count: Number(score.referred_project_count || 0),
    };
    return acc;
  }, {});

export const fetchProjectVisibilityScores = async () => {
  if (!publicFeatureFlags.publicProjectPages) return {};
  const result = await visibilityFetch("/visibility/projects/scores").catch(() => null);
  return toScoreMap((result?.data || []) as ProjectVisibilityScore[]);
};

export const fetchProjectVisibilityScore = async (projectId?: string | null) => {
  if (!publicFeatureFlags.publicProjectPages || !projectId) return null;
  const result = await visibilityFetch(`/visibility/project/${encodeURIComponent(projectId)}`).catch(() => null);
  return (result?.data || null) as ProjectVisibilityScore | null;
};

export const recordInvestorInterest = async ({ projectId, visitorId }: { projectId?: string | null; visitorId?: string | null }) => {
  if (!publicFeatureFlags.publicProjectPages || !projectId) return null;
  return visibilityFetch("/visibility/investor-interest", {
    method: "POST",
    body: JSON.stringify({ project_id: projectId, visitor_id: visitorId || null, source: "public_project_contact", ref: getStoredReferralCode() || null }),
  }).catch(() => null);
};


export const recordProjectPublicView = async ({ projectId, visitorId, source = "public_project" }: { projectId?: string | null; visitorId?: string | null; source?: string } = {}) => {
  if (!publicFeatureFlags.publicProjectPages || !projectId) return null;
  return visibilityFetch(`/projects/${encodeURIComponent(projectId)}/public-view`, {
    method: "POST",
    body: JSON.stringify({ visitor_id: visitorId || null, source, ref: getStoredReferralCode() || null }),
  }).catch(() => null);
};

export const recordProjectShare = async ({ projectId, platform }: { projectId?: string | null; platform?: string } = {}) => {
  if (!publicFeatureFlags.viralSharing || !projectId) return null;
  return visibilityFetch(`/projects/${encodeURIComponent(projectId)}/share`, {
    method: "POST",
    body: JSON.stringify({ platform: platform || "other", ref: getStoredReferralCode() || null }),
  }).catch(() => null);
};

export const submitProjectLead = async ({ projectId, visitorId, name, email, phone, message, leadType = "investor", source = "public_project_lead" }: { projectId?: string | null; visitorId?: string | null; name?: string; email?: string; phone?: string; message?: string; leadType?: string; source?: string } = {}) => {
  if (!publicFeatureFlags.publicProjectPages || !projectId) return null;
  return visibilityFetch(`/projects/${encodeURIComponent(projectId)}/leads`, {
    method: "POST",
    body: JSON.stringify({ visitor_id: visitorId || null, name, email, phone, message, lead_type: leadType, source, ref: getStoredReferralCode() || null }),
  }).catch(() => null);
};
