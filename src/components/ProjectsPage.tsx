import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Sprout, Leaf, Stethoscope, FlaskConical, Factory, Zap, Building2, Smartphone, X, Flame, Eye, Share2, Activity } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useI18n } from "@/contexts/I18nContext";
import AddProjectDialog from "./AddProjectDialog";
import { fetchProjectVisibilityScores, type ProjectVisibilityScore } from "@/lib/visibilityScore";

const sectorIcons: Record<string, any> = {
  education: BookOpen, agriculture: Sprout, environment: Leaf,
  medical: Stethoscope, science: FlaskConical, industry: Factory,
  energy: Zap, urban: Building2, applications: Smartphone,
};

const ProjectsPage = () => {
  const { t, lang } = useI18n();
  const [filters, setFilters] = useState({ economy: "", sector: "", status: "" });
  const [projects, setProjects] = useState<any[]>([]);
  const [visibilityScores, setVisibilityScores] = useState<Record<string, ProjectVisibilityScore>>({});
  const [loading, setLoading] = useState(true);

  const economyOptions = [
    { value: "", label: t("filter.allEconomies") },
    { value: "community", label: t("economy.community") },
    { value: "collaborative", label: t("economy.collaborative") },
    { value: "knowledge", label: t("economy.knowledge") },
    { value: "sustainable", label: t("economy.sustainable") },
    { value: "digital", label: t("economy.digital") },
  ];

  const sectorOptions = [
    { value: "", label: t("filter.allSectors") },
    { value: "education", label: t("sector.education") },
    { value: "agriculture", label: t("sector.agriculture") },
    { value: "environment", label: t("sector.environment") },
    { value: "medical", label: t("sector.medical") },
    { value: "science", label: t("sector.science") },
    { value: "industry", label: t("sector.industry") },
    { value: "energy", label: t("sector.energy") },
    { value: "urban", label: t("sector.urban") },
    { value: "applications", label: t("sector.applications") },
  ];

  const statusOptions = [
    { value: "", label: t("filter.allStatuses") },
    { value: "idea", label: t("status.idea") },
    { value: "planning", label: t("status.planning") },
    { value: "development", label: t("status.development") },
    { value: "testing", label: t("status.testing") },
    { value: "completed", label: t("status.completed") },
  ];

  const statusColors: Record<string, string> = {
    idea: "bg-stat-yellow/20 text-stat-yellow",
    planning: "bg-stat-purple/20 text-stat-purple",
    development: "bg-stat-blue/20 text-stat-blue",
    testing: "bg-primary/10 text-primary",
    completed: "bg-stat-green/20 text-stat-green",
  };

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    let query = mysql.from("projects").select("*").order("created_at", { ascending: false });
    if (filters.economy) query = query.eq("economy", filters.economy);
    if (filters.sector) query = query.eq("sector", filters.sector);
    if (filters.status) query = query.eq("status", filters.status);
    const [{ data }, scores] = await Promise.all([query, fetchProjectVisibilityScores()]);
    setVisibilityScores(scores);
    const sortedProjects = [...(data || [])].sort((a, b) => {
      const scoreDiff = Number(scores[b.id]?.total_score || 0) - Number(scores[a.id]?.total_score || 0);
      if (scoreDiff !== 0) return scoreDiff;
      return String(b.created_at || "").localeCompare(String(a.created_at || ""));
    });
    setProjects(sortedProjects);
    setLoading(false);
  }, [filters]);

  const trendingProjects = projects.filter((project) => Number(visibilityScores[project.id]?.total_score || 0) > 0).slice(0, 3);
  const labels = lang === "ar" ? { trending: "المشاريع الرائجة", score: "نقاط الظهور", active: "مشروع نشط", shared: "الأكثر مشاركة", viewed: "الأكثر مشاهدة" } : { trending: "Trending projects", score: "Visibility score", active: "Active project", shared: "Most shared", viewed: "Most viewed" };
  const badgeLabels = (score?: ProjectVisibilityScore) => [
    score?.badges?.active_project ? labels.active : "",
    score?.badges?.most_shared ? labels.shared : "",
    score?.badges?.most_viewed ? labels.viewed : "",
  ].filter(Boolean);

  useEffect(() => { fetchProjects(); }, [fetchProjects]);

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-foreground">{t("projects.title")}</h1>
        <div className="flex items-center gap-3">
          <span className="text-muted-foreground text-sm">{projects.length} {t("projects.project")}</span>
          <AddProjectDialog onProjectAdded={fetchProjects} />
        </div>
      </div>

      <div className="bg-card rounded-lg shadow-md p-6 mb-8">
        <h3 className="text-lg font-bold mb-4 text-foreground">{t("projects.filters")}</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <select value={filters.economy} onChange={(e) => setFilters({ ...filters, economy: e.target.value })} className="px-3 py-2 border border-border rounded-lg bg-background text-foreground">
            {economyOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select value={filters.sector} onChange={(e) => setFilters({ ...filters, sector: e.target.value })} className="px-3 py-2 border border-border rounded-lg bg-background text-foreground">
            {sectorOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} className="px-3 py-2 border border-border rounded-lg bg-background text-foreground">
            {statusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <button onClick={() => setFilters({ economy: "", sector: "", status: "" })} className="px-4 py-2 bg-muted text-muted-foreground rounded-lg hover:bg-accent transition">
            {t("projects.clearFilters")}
          </button>
        </div>
        {(filters.economy || filters.sector || filters.status) && (
          <div className="flex flex-wrap gap-2 mt-4">
            {filters.economy && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 text-primary rounded-full text-sm font-medium">
                {economyOptions.find((o) => o.value === filters.economy)?.label}
                <button onClick={() => setFilters({ ...filters, economy: "" })} className="hover:bg-primary/20 rounded-full p-0.5"><X className="w-3 h-3" /></button>
              </span>
            )}
            {filters.sector && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 text-primary rounded-full text-sm font-medium">
                {sectorOptions.find((o) => o.value === filters.sector)?.label}
                <button onClick={() => setFilters({ ...filters, sector: "" })} className="hover:bg-primary/20 rounded-full p-0.5"><X className="w-3 h-3" /></button>
              </span>
            )}
            {filters.status && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 text-primary rounded-full text-sm font-medium">
                {statusOptions.find((o) => o.value === filters.status)?.label}
                <button onClick={() => setFilters({ ...filters, status: "" })} className="hover:bg-primary/20 rounded-full p-0.5"><X className="w-3 h-3" /></button>
              </span>
            )}
          </div>
        )}
      </div>

      {!loading && trendingProjects.length > 0 && (
        <section className="mb-8 rounded-2xl border border-primary/20 bg-primary/5 p-6">
          <div className="mb-4 flex items-center gap-2">
            <Flame className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold text-foreground">{labels.trending}</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {trendingProjects.map((project) => {
              const score = visibilityScores[project.id];
              return (
                <Link key={project.id} to={`/project/${project.id}`} className="rounded-xl border border-border bg-background p-4 transition hover:border-primary/50 hover:bg-primary/5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-primary">{labels.score}</span>
                    <span className="font-bold text-primary">{score?.total_score || 0}</span>
                  </div>
                  <h3 className="line-clamp-2 font-semibold text-foreground">{project.title}</h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {badgeLabels(score).map((badge) => (
                      <span key={badge} className="rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">{badge}</span>
                    ))}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="bg-card rounded-lg shadow-md border border-border p-6 animate-pulse">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2"><div className="w-5 h-5 bg-muted rounded" /><div className="w-16 h-4 bg-muted rounded" /></div>
                <div className="w-14 h-5 bg-muted rounded-full" />
              </div>
              <div className="h-5 bg-muted rounded w-3/4 mb-2" />
              <div className="h-4 bg-muted rounded w-full mb-1" />
              <div className="h-4 bg-muted rounded w-2/3 mb-4" />
              <div className="flex justify-between"><div className="w-20 h-3 bg-muted rounded" /><div className="w-16 h-3 bg-muted rounded" /></div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((project, i) => {
            const SectorIcon = sectorIcons[project.sector] || BookOpen;
            return (
              <Link to={`/project/${project.id}`} key={project.id} className="bg-card rounded-lg shadow-md border border-border overflow-hidden hover:shadow-lg transition-all group opacity-0 animate-[fadeSlideUp_0.5s_ease-out_forwards]" style={{ animationDelay: `${i * 100}ms` }}>
                <div className="p-6">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <SectorIcon className="w-5 h-5 text-primary" />
                      <span className="text-sm text-muted-foreground">{t(`sector.${project.sector}`)}</span>
                    </div>
                    <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusColors[project.status]}`}>
                      {t(`status.${project.status}`)}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-foreground mb-2 leading-tight group-hover:text-primary transition-colors">{project.title}</h3>
                  <p className="text-muted-foreground text-sm mb-4 line-clamp-2">{project.description}</p>
                  {visibilityScores[project.id]?.total_score > 0 && (
                    <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 font-medium text-primary"><Activity className="h-3 w-3" />{labels.score}: {visibilityScores[project.id].total_score}</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-muted-foreground"><Eye className="h-3 w-3" />{visibilityScores[project.id].visit_count}</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-muted-foreground"><Share2 className="h-3 w-3" />{visibilityScores[project.id].signup_count + visibilityScores[project.id].referred_project_count}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{project.author_name || t("projects.unknown")}</span>
                    <span>{new Date(project.created_at).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US")}</span>
                  </div>
                  {project.region && (
                    <div className="mt-2 text-xs text-muted-foreground">📍 {project.region}</div>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {!loading && projects.length === 0 && (
        <div className="text-center py-12">
          <p className="text-muted-foreground text-lg">{t("projects.noResults")}</p>
        </div>
      )}
    </div>
  );
};

export default ProjectsPage;