import type { ProjectVisibilityScore } from "@/lib/visibilityScore";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

export type TrendingLang = "ar" | "en" | "fr";

export type TrendingProject = Record<string, any> & {
  id: string;
  title?: string;
  description?: string;
  sector?: string;
  status?: string;
  country?: string;
  city?: string;
  region?: string;
  created_at?: string;
  visibility_score?: ProjectVisibilityScore;
  weekly_visit_count?: number;
  weekly_visit_points?: number;
};

export type SectorTrendingGroup = {
  sector: string;
  projects: TrendingProject[];
};

export type TrendingProjectsPayload = {
  most_viewed_week: TrendingProject[];
  most_shared: TrendingProject[];
  seeking_investment: TrendingProject[];
  newest: TrendingProject[];
  by_sector: SectorTrendingGroup[];
};

export const emptyTrendingProjectsPayload: TrendingProjectsPayload = {
  most_viewed_week: [],
  most_shared: [],
  seeking_investment: [],
  newest: [],
  by_sector: [],
};

export const fetchTrendingProjects = async (lang: TrendingLang = "ar") => {
  const response = await fetch(`${API_BASE_URL}/visibility/projects/trending?lang=${encodeURIComponent(lang)}`, {
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error("Unable to load trending projects");
  const payload = await response.json();
  return (payload?.data || emptyTrendingProjectsPayload) as TrendingProjectsPayload;
};
