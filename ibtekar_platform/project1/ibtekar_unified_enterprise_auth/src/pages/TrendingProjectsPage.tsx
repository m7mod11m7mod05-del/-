import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Activity, ArrowRight, BarChart3, CalendarDays, Eye, Flame, Handshake, Layers, Share2, Sparkles, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { buildProjectSharePath, getProjectLocalizedTitle, type ShareLang } from "@/lib/projectShare";
import { emptyTrendingProjectsPayload, fetchTrendingProjects, type SectorTrendingGroup, type TrendingProject, type TrendingProjectsPayload } from "@/lib/trendingProjects";

const langFromPath = (pathname: string): ShareLang => {
  if (pathname.startsWith("/en/")) return "en";
  if (pathname.startsWith("/fr/")) return "fr";
  return "ar";
};

const localizedText = {
  ar: {
    title: "المشاريع الرائجة",
    eyebrow: "صفحات عامة متجددة للنمو والانتشار",
    description: "اكتشف المشاريع الأكثر مشاهدة ومشاركة، المشاريع التي تبحث عن مستثمر، أحدث المشاريع، والمشاريع الرائجة حسب القطاع.",
    cta: "أضف مشروعك أنت أيضًا",
    viewProject: "عرض المشروع",
    score: "نقاط الظهور",
    viewsWeek: "مشاهدات هذا الأسبوع",
    shares: "مشاركات وتحويلات",
    mostViewedWeek: "أكثر المشاريع مشاهدة هذا الأسبوع",
    mostViewedWeekDesc: "مشاريع حصلت على زيارات حقيقية خلال آخر 7 أيام.",
    mostShared: "أكثر المشاريع مشاركة",
    mostSharedDesc: "مشاريع جلبت تسجيلات أو مشاريع جديدة عبر المشاركة والإحالات.",
    seekingInvestment: "مشاريع تبحث عن مستثمر",
    seekingInvestmentDesc: "فرص مفتوحة للتواصل والتمويل والشراكات.",
    newest: "مشاريع جديدة",
    newestDesc: "أحدث المشاريع المنشورة على المنصة.",
    bySector: "مشاريع حسب القطاع",
    bySectorDesc: "تجميع متجدد يساعد محركات البحث والمستخدمين على اكتشاف فرص في كل قطاع.",
    empty: "لا توجد مشاريع كافية لعرض هذا القسم الآن.",
    noDescription: "صفحة مشروع عامة قابلة للمشاركة والاكتشاف عبر محركات البحث.",
    siteName: "منصة ابتكار",
    active: "مشروع نشط",
    mostViewed: "الأكثر مشاهدة",
    mostSharedBadge: "الأكثر مشاركة",
  },
  en: {
    title: "Trending Projects",
    eyebrow: "Fresh public pages for discovery and growth",
    description: "Discover the most viewed and shared projects, investment-seeking opportunities, new projects, and sector-based project trends.",
    cta: "Add your project too",
    viewProject: "View project",
    score: "Visibility score",
    viewsWeek: "Views this week",
    shares: "Shares & conversions",
    mostViewedWeek: "Most viewed projects this week",
    mostViewedWeekDesc: "Projects receiving real visits during the last 7 days.",
    mostShared: "Most shared projects",
    mostSharedDesc: "Projects that generated signups or new projects through sharing and referrals.",
    seekingInvestment: "Projects looking for investors",
    seekingInvestmentDesc: "Open opportunities for funding, partnerships, and investor outreach.",
    newest: "New projects",
    newestDesc: "The newest projects published on the platform.",
    bySector: "Projects by sector",
    bySectorDesc: "Fresh sector clusters that help users and search engines discover relevant opportunities.",
    empty: "There are not enough projects for this section yet.",
    noDescription: "A public project page ready for sharing and search discovery.",
    siteName: "Ibtekar Platform",
    active: "Active project",
    mostViewed: "Most viewed",
    mostSharedBadge: "Most shared",
  },
  fr: {
    title: "Projets tendance",
    eyebrow: "Pages publiques dynamiques pour la découverte et la croissance",
    description: "Découvrez les projets les plus vus et partagés, les projets à la recherche d'investisseurs, les nouveautés et les tendances par secteur.",
    cta: "Ajoutez aussi votre projet",
    viewProject: "Voir le projet",
    score: "Score de visibilité",
    viewsWeek: "Vues cette semaine",
    shares: "Partages et conversions",
    mostViewedWeek: "Projets les plus vus cette semaine",
    mostViewedWeekDesc: "Projets ayant reçu de vraies visites durant les 7 derniers jours.",
    mostShared: "Projets les plus partagés",
    mostSharedDesc: "Projets ayant généré des inscriptions ou de nouveaux projets via le partage et les parrainages.",
    seekingInvestment: "Projets à la recherche d'investisseurs",
    seekingInvestmentDesc: "Opportunités ouvertes au financement, aux partenariats et aux investisseurs.",
    newest: "Nouveaux projets",
    newestDesc: "Les projets les plus récents publiés sur la plateforme.",
    bySector: "Projets par secteur",
    bySectorDesc: "Groupes sectoriels dynamiques pour aider les utilisateurs et les moteurs de recherche à découvrir des opportunités.",
    empty: "Il n'y a pas encore assez de projets pour cette section.",
    noDescription: "Une page publique de projet prête pour le partage et la découverte SEO.",
    siteName: "Plateforme Ibtekar",
    active: "Projet actif",
    mostViewed: "Le plus vu",
    mostSharedBadge: "Le plus partagé",
  },
} as const;

type TrendingLabels = (typeof localizedText)[ShareLang];

const absoluteUrl = (path: string) => `${window.location.origin}${path}`;

const setMeta = (selector: string, attr: "content" | "href", value: string) => {
  if (typeof document === "undefined") return;
  let element = document.head.querySelector(selector) as HTMLMetaElement | HTMLLinkElement | null;
  if (!element) {
    element = selector.startsWith("link") ? document.createElement("link") : document.createElement("meta");
    const propertyMatch = selector.match(/property="([^"]+)"/);
    const nameMatch = selector.match(/name="([^"]+)"/);
    const relMatch = selector.match(/rel="([^"]+)"/);
    const hreflangMatch = selector.match(/hreflang="([^"]+)"/);
    if (propertyMatch) element.setAttribute("property", propertyMatch[1]);
    if (nameMatch) element.setAttribute("name", nameMatch[1]);
    if (relMatch) element.setAttribute("rel", relMatch[1]);
    if (hreflangMatch) element.setAttribute("hreflang", hreflangMatch[1]);
    document.head.appendChild(element);
  }
  element.setAttribute(attr, value);
};

const removeJsonLd = (id: string) => document.getElementById(id)?.remove();

const upsertJsonLd = (id: string, data: Record<string, any>) => {
  if (typeof document === "undefined") return;
  removeJsonLd(id);
  const script = document.createElement("script");
  script.id = id;
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(data);
  document.head.appendChild(script);
};

const getDescription = (project: TrendingProject, lang: ShareLang, fallback: string) =>
  project[`description_${lang}`] || project.meta_description || project.description || project.short_description || project.summary || fallback;

const metricValue = (project: TrendingProject, kind: "views" | "shares" | "score") => {
  if (kind === "views") return Number(project.weekly_visit_count || project.visibility_score?.visit_count || 0);
  if (kind === "shares") return Number(project.visibility_score?.signup_count || 0) + Number(project.visibility_score?.referred_project_count || 0);
  return Number(project.visibility_score?.total_score || 0);
};

function ProjectCard({ project, lang, metric, labels }: { project: TrendingProject; lang: ShareLang; metric: "views" | "shares" | "score"; labels: TrendingLabels }) {
  const title = getProjectLocalizedTitle(project, lang);
  const score = project.visibility_score;
  const badges = [
    score?.badges?.active_project ? labels.active : "",
    score?.badges?.most_viewed ? labels.mostViewed : "",
    score?.badges?.most_shared ? labels.mostSharedBadge : "",
  ].filter(Boolean);
  const metricLabel = metric === "views" ? labels.viewsWeek : metric === "shares" ? labels.shares : labels.score;

  return (
    <Card className="h-full overflow-hidden transition hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg">
      <CardHeader className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <Badge variant="secondary" className="rounded-full">
            {project.sector || "General"}
          </Badge>
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
            {metric === "views" ? <Eye className="h-3.5 w-3.5" /> : metric === "shares" ? <Share2 className="h-3.5 w-3.5" /> : <Activity className="h-3.5 w-3.5" />}
            {metricValue(project, metric)}
          </span>
        </div>
        <CardTitle className="line-clamp-2 text-xl leading-7">{title}</CardTitle>
        <CardDescription className="line-clamp-3 leading-6">{getDescription(project, lang, labels.noDescription)}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
          <span className="rounded-full bg-muted px-2.5 py-1">{metricLabel}</span>
          {project.country || project.city || project.region ? <span className="rounded-full bg-muted px-2.5 py-1">{[project.country, project.city || project.region].filter(Boolean).join(" / ")}</span> : null}
        </div>
        {badges.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {badges.map((badge) => <Badge key={badge} className="rounded-full bg-amber-500/10 text-amber-700 hover:bg-amber-500/10 dark:text-amber-300">{badge}</Badge>)}
          </div>
        )}
        <Button asChild variant="outline" className="w-full justify-between">
          <Link to={buildProjectSharePath(project, lang)}>
            {labels.viewProject}
            <ArrowRight className="h-4 w-4 rtl:rotate-180" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function ProjectSection({ icon: Icon, title, description, projects, lang, metric, labels }: { icon: typeof Flame; title: string; description: string; projects: TrendingProject[]; lang: ShareLang; metric: "views" | "shares" | "score"; labels: TrendingLabels }) {
  return (
    <section className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Icon className="h-5 w-5 text-primary" />
            <h2 className="text-2xl font-bold text-foreground">{title}</h2>
          </div>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
        </div>
      </div>
      {projects.length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => <ProjectCard key={`${title}-${project.id}`} project={project} lang={lang} metric={metric} labels={labels} />)}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">{labels.empty}</div>
      )}
    </section>
  );
}

function SectorSection({ group, lang, labels }: { group: SectorTrendingGroup; lang: ShareLang; labels: TrendingLabels }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-xl"><Layers className="h-5 w-5 text-primary" />{group.sector}</CardTitle>
          <Badge variant="secondary" className="rounded-full">{group.projects.length}</Badge>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {group.projects.map((project) => <ProjectCard key={`${group.sector}-${project.id}`} project={project} lang={lang} metric="score" labels={labels} />)}
      </CardContent>
    </Card>
  );
}

export default function TrendingProjectsPage() {
  const location = useLocation();
  const lang = langFromPath(location.pathname);
  const labels = localizedText[lang];
  const [data, setData] = useState<TrendingProjectsPayload>(emptyTrendingProjectsPayload);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchTrendingProjects(lang)
      .then((payload) => mounted && setData(payload))
      .catch(() => mounted && setData(emptyTrendingProjectsPayload))
      .finally(() => mounted && setLoading(false));
    return () => { mounted = false; };
  }, [lang]);

  const allProjects = useMemo(() => {
    const map = new Map<string, TrendingProject>();
    [...data.most_viewed_week, ...data.most_shared, ...data.seeking_investment, ...data.newest, ...data.by_sector.flatMap((group) => group.projects)].forEach((project) => map.set(project.id, project));
    return Array.from(map.values());
  }, [data]);

  useEffect(() => {
    const canonicalPath = lang === "en" ? "/en/trending-projects" : lang === "fr" ? "/fr/projets-tendance" : "/trending-projects";
    const title = `${labels.title} | ${labels.siteName}`;
    const canonical = absoluteUrl(canonicalPath);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.title = title;
    setMeta('meta[name="description"]', "content", labels.description);
    setMeta('link[rel="canonical"]', "href", canonical);
    setMeta('link[rel="alternate"][hreflang="ar"]', "href", absoluteUrl("/trending-projects"));
    setMeta('link[rel="alternate"][hreflang="en"]', "href", absoluteUrl("/en/trending-projects"));
    setMeta('link[rel="alternate"][hreflang="fr"]', "href", absoluteUrl("/fr/projets-tendance"));
    setMeta('link[rel="alternate"][hreflang="x-default"]', "href", absoluteUrl("/trending-projects"));
    setMeta('meta[property="og:type"]', "content", "website");
    setMeta('meta[property="og:title"]', "content", title);
    setMeta('meta[property="og:description"]', "content", labels.description);
    setMeta('meta[property="og:url"]', "content", canonical);
    setMeta('meta[property="og:site_name"]', "content", labels.siteName);
    setMeta('meta[name="twitter:card"]', "content", "summary_large_image");
    setMeta('meta[name="twitter:title"]', "content", title);
    setMeta('meta[name="twitter:description"]', "content", labels.description);
    upsertJsonLd("trending-projects-jsonld", {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "CollectionPage", "@id": `${canonical}#webpage`, url: canonical, name: labels.title, description: labels.description, inLanguage: lang, isPartOf: { "@type": "WebSite", name: labels.siteName, url: window.location.origin } },
        { "@type": "ItemList", "@id": `${canonical}#itemlist`, name: labels.title, itemListElement: allProjects.slice(0, 20).map((project, index) => ({ "@type": "ListItem", position: index + 1, url: absoluteUrl(buildProjectSharePath(project, lang)), name: getProjectLocalizedTitle(project, lang) })) },
        { "@type": "BreadcrumbList", "@id": `${canonical}#breadcrumb`, itemListElement: [{ "@type": "ListItem", position: 1, name: labels.siteName, item: window.location.origin }, { "@type": "ListItem", position: 2, name: labels.title, item: canonical }] },
      ],
    });
    return () => removeJsonLd("trending-projects-jsonld");
  }, [allProjects, labels, lang]);

  return (
    <main className="container mx-auto space-y-12 px-4 py-10">
      <section className="overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-background to-muted p-8 md:p-12">
        <div className="max-w-3xl space-y-5">
          <Badge className="rounded-full bg-primary/10 text-primary hover:bg-primary/10"><Sparkles className="me-1 h-3.5 w-3.5" />{labels.eyebrow}</Badge>
          <h1 className="text-4xl font-extrabold tracking-tight text-foreground md:text-6xl">{labels.title}</h1>
          <p className="text-lg leading-8 text-muted-foreground md:text-xl">{labels.description}</p>
          <Button asChild size="lg" className="rounded-full">
            <Link to="/projects">{labels.cta}</Link>
          </Button>
        </div>
      </section>

      {loading ? (
        <div className="grid gap-5 md:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((item) => <Skeleton key={item} className="h-64 rounded-2xl" />)}
        </div>
      ) : (
        <>
          <ProjectSection icon={Eye} title={labels.mostViewedWeek} description={labels.mostViewedWeekDesc} projects={data.most_viewed_week} lang={lang} metric="views" labels={labels} />
          <ProjectSection icon={Share2} title={labels.mostShared} description={labels.mostSharedDesc} projects={data.most_shared} lang={lang} metric="shares" labels={labels} />
          <ProjectSection icon={Handshake} title={labels.seekingInvestment} description={labels.seekingInvestmentDesc} projects={data.seeking_investment} lang={lang} metric="score" labels={labels} />
          <ProjectSection icon={CalendarDays} title={labels.newest} description={labels.newestDesc} projects={data.newest} lang={lang} metric="score" labels={labels} />
          <section className="space-y-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                <h2 className="text-2xl font-bold text-foreground">{labels.bySector}</h2>
              </div>
              <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{labels.bySectorDesc}</p>
            </div>
            {data.by_sector.length > 0 ? <div className="space-y-6">{data.by_sector.map((group) => <SectorSection key={group.sector} group={group} lang={lang} labels={labels} />)}</div> : <div className="rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">{labels.empty}</div>}
          </section>
        </>
      )}
    </main>
  );
}
