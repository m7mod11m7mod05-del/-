export type MetricItem = {
  key: string;
  label: string;
  value: number;
  extra?: Record<string, unknown>;
};

export type ProjectMetric = {
  id: string;
  title: string;
  sector?: string | null;
  country?: string | null;
  views_count: number;
  shares_count: number;
  leads_count: number;
  contact_clicks_count: number;
  signup_count: number;
  referred_project_count: number;
  viral_score: number;
};

export type ViralCoefficient = {
  referrers_count: number;
  referred_users_count: number;
  coefficient: number;
  status: "limited" | "promising" | "viral";
  explanation: string;
};

export type PublicProjectAnalyticsPayload = {
  totals: {
    projects_count: number;
    views_count: number;
    shares_count: number;
    leads_count: number;
    contact_clicks_count: number;
    signups_count: number;
    referred_projects_count: number;
  };
  viral_coefficient: ViralCoefficient;
  top_projects: ProjectMetric[];
  traffic_sources: MetricItem[];
  sharing_platforms: MetricItem[];
  sectors: MetricItem[];
  countries: MetricItem[];
  generated_at: string;
};

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

export async function fetchPublicProjectAnalytics(): Promise<PublicProjectAnalyticsPayload> {
  const response = await fetch(`${API_BASE_URL}/analytics/public-projects/growth`, {
    headers: { Accept: "application/json" },
    credentials: "include",
  });
  if (!response.ok) throw new Error("Unable to load public project analytics");
  const payload = await response.json();
  return payload.data as PublicProjectAnalyticsPayload;
}
