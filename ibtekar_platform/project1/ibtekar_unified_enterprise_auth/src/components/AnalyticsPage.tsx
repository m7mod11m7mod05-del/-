import { useState, useEffect, useRef } from "react";
import { BarChart3, PieChart, TrendingUp, Activity } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart as RechartsPie, Pie, Cell, Legend,
  AreaChart, Area, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from "recharts";
import { mysql } from "@/integrations/mysql/client";
import { useI18n } from "@/contexts/I18nContext";
import InteractiveMap from "./InteractiveMap";
import ExportReports from "./ExportReports";

const useAnimatedCounter = (end: number, duration = 2000) => {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const animated = useRef(false);
  useEffect(() => {
    animated.current = false;
    setCount(0);
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !animated.current) {
        animated.current = true;
        const startTime = performance.now();
        const animate = (now: number) => {
          const progress = Math.min((now - startTime) / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3);
          setCount(Math.floor(end * eased));
          if (progress < 1) requestAnimationFrame(animate);
        };
        requestAnimationFrame(animate);
      }
    }, { threshold: 0.3 });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [end, duration]);
  return { count, ref };
};

const AnalyticsPage = () => {
  const { t, lang } = useI18n();
  const [activeTab, setActiveTab] = useState<"overview" | "sectors" | "geo">("overview");
  const [stats, setStats] = useState({ projects: 0, ideas: 0, users: 0, growth: 24 });
  const [sectorData, setSectorData] = useState<any[]>([]);
  const [economyData, setEconomyData] = useState<any[]>([]);
  const [statusData, setStatusData] = useState<any[]>([]);
  const [geoData, setGeoData] = useState<any[]>([]);

  useEffect(() => {
    const fetchAll = async () => {
      const [{ count: pc }, { count: cc }, { count: uc }] = await Promise.all([
        mysql.from("projects").select("*", { count: "exact", head: true }),
        mysql.from("comments").select("*", { count: "exact", head: true }),
        mysql.from("profiles").select("*", { count: "exact", head: true }),
      ]);
      setStats({ projects: pc || 0, ideas: cc || 0, users: uc || 0, growth: 24 });

      const { data: projects } = await mysql.from("projects").select("sector, economy, status, region, country");
      if (!projects) return;

      // Sector breakdown
      const sectorMap: Record<string, number> = {};
      const economyMap: Record<string, number> = {};
      const statusMap: Record<string, number> = {};
      const regionMap: Record<string, number> = {};

      projects.forEach((p: any) => {
        sectorMap[p.sector] = (sectorMap[p.sector] || 0) + 1;
        economyMap[p.economy] = (economyMap[p.economy] || 0) + 1;
        statusMap[p.status] = (statusMap[p.status] || 0) + 1;
        if (p.region) regionMap[p.region] = (regionMap[p.region] || 0) + 1;
      });

      const sectorColors = ["hsl(217,91%,60%)", "hsl(142,71%,45%)", "hsl(48,96%,53%)", "hsl(262,83%,58%)", "hsl(31,100%,50%)", "hsl(0,84%,60%)", "hsl(180,70%,45%)", "hsl(300,60%,50%)", "hsl(200,80%,55%)"];
      setSectorData(Object.entries(sectorMap).map(([name, count], i) => ({
        name: t(`sector.${name}`) !== `sector.${name}` ? t(`sector.${name}`) : name,
        [lang === "ar" ? "مشاريع" : "projects"]: count,
      })));

      const economyColors = ["hsl(217,91%,60%)", "hsl(142,71%,45%)", "hsl(48,96%,53%)", "hsl(262,83%,58%)", "hsl(31,100%,50%)"];
      const ecoNameMap: Record<string, string> = { community: "economy.community", collaborative: "economy.collaborative", knowledge: "economy.knowledge", sustainable: "economy.sustainable", digital: "economy.digital" };
      setEconomyData(Object.entries(economyMap).map(([key, value], i) => ({
        name: t(ecoNameMap[key] || key),
        value,
        color: economyColors[i % economyColors.length],
      })));

      const statusColors: Record<string, string> = { completed: "hsl(142,71%,45%)", development: "hsl(217,91%,60%)", testing: "hsl(31,100%,50%)", planning: "hsl(262,83%,58%)", idea: "hsl(48,96%,53%)" };
      setStatusData(Object.entries(statusMap).map(([key, value]) => ({
        name: t(`status.${key}`) !== `status.${key}` ? t(`status.${key}`) : key,
        value,
        color: statusColors[key] || "hsl(200,50%,50%)",
      })));

      setGeoData(Object.entries(regionMap).map(([region, projects]) => ({ region, projects })).sort((a, b) => b.projects - a.projects));
    };
    fetchAll();
  }, [t, lang]);

  const overviewStats = [
    { icon: BarChart3, label: t("analytics.totalProjects"), value: stats.projects, change: "+12%", color: "text-stat-blue", bg: "bg-stat-blue/10" },
    { icon: PieChart, label: t("analytics.totalIdeas"), value: stats.ideas, change: "+8%", color: "text-stat-yellow", bg: "bg-stat-yellow/10" },
    { icon: TrendingUp, label: t("analytics.growthRate"), value: stats.growth, suffix: "%", change: "+5%", color: "text-stat-green", bg: "bg-stat-green/10" },
    { icon: Activity, label: t("analytics.activeUsers"), value: stats.users, change: "+15%", color: "text-stat-purple", bg: "bg-stat-purple/10" },
  ];

  const KPICard = ({ stat }: { stat: typeof overviewStats[0] }) => {
    const { count, ref } = useAnimatedCounter(stat.value);
    return (
      <div ref={ref} className="bg-card rounded-2xl shadow-md border border-border p-6 text-center hover:shadow-lg transition-shadow">
        <div className={`w-14 h-14 rounded-xl ${stat.bg} flex items-center justify-center mx-auto mb-3`}>
          <stat.icon className={`w-7 h-7 ${stat.color}`} />
        </div>
        <p className="text-3xl font-bold text-foreground">{count}{stat.suffix || ""}</p>
        <p className="text-sm text-muted-foreground mt-1">{stat.label}</p>
        <span className="inline-block mt-2 text-xs bg-stat-green/10 text-stat-green px-2 py-0.5 rounded-full font-medium">{stat.change}</span>
      </div>
    );
  };

  const tooltipStyle = { backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "12px", color: "hsl(var(--foreground))" };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">{t("analytics.title")}</h1>
        <p className="text-muted-foreground mb-4">{t("analytics.subtitle")}</p>
        <ExportReports />
      </div>

      <div className="flex justify-center gap-2 mb-8">
        {([
          { id: "overview" as const, label: t("analytics.overview") },
          { id: "sectors" as const, label: t("analytics.sectors") },
          { id: "geo" as const, label: t("analytics.geo") },
        ]).map((tab) => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`px-5 py-2.5 rounded-lg text-sm font-medium transition-all ${activeTab === tab.id ? "bg-primary text-primary-foreground shadow-md" : "bg-card text-muted-foreground hover:bg-accent border border-border"}`}>
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {overviewStats.map((stat, i) => <KPICard key={i} stat={stat} />)}
      </div>

      {activeTab === "overview" && (
        <div className="space-y-6 animate-fade-in">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-card rounded-2xl shadow-md border border-border p-6">
              <h3 className="text-lg font-bold text-foreground mb-4">{t("analytics.byEconomy")}</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPie>
                    <Pie data={economyData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={3} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                      {economyData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </RechartsPie>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="bg-card rounded-2xl shadow-md border border-border p-6">
              <h3 className="text-lg font-bold text-foreground mb-4">{t("analytics.byStatus")}</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPie>
                    <Pie data={statusData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={3} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                      {statusData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </RechartsPie>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "sectors" && (
        <div className="space-y-6 animate-fade-in">
          <div className="bg-card rounded-2xl shadow-md border border-border p-6">
            <h2 className="text-xl font-bold text-foreground mb-6">{t("analytics.bySector")}</h2>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sectorData} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend />
                  <Bar dataKey={lang === "ar" ? "مشاريع" : "projects"} fill="hsl(217, 91%, 60%)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {activeTab === "geo" && (
        <div className="space-y-6 animate-fade-in">
          <InteractiveMap />
          {geoData.length > 0 && (
            <div className="bg-card rounded-2xl shadow-md border border-border p-6">
              <h3 className="text-lg font-bold text-foreground mb-4">{t("analytics.regionDetails")}</h3>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-right py-3 px-4 text-sm font-semibold text-foreground">{t("analytics.region")}</th>
                      <th className="text-center py-3 px-4 text-sm font-semibold text-foreground">{t("analytics.projectsCount")}</th>
                      <th className="text-center py-3 px-4 text-sm font-semibold text-foreground">{t("analytics.percentage")}</th>
                      <th className="text-left py-3 px-4 text-sm font-semibold text-foreground">{t("analytics.distribution")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {geoData.map((city, i) => {
                      const total = geoData.reduce((s, c) => s + c.projects, 0);
                      const pct = ((city.projects / total) * 100).toFixed(1);
                      const maxP = Math.max(...geoData.map(g => g.projects));
                      return (
                        <tr key={i} className="border-b border-border/50 hover:bg-accent/50 transition-colors">
                          <td className="py-3 px-4 text-sm font-medium text-foreground">{city.region}</td>
                          <td className="py-3 px-4 text-sm text-center text-foreground">{city.projects}</td>
                          <td className="py-3 px-4 text-sm text-center text-muted-foreground">{pct}%</td>
                          <td className="py-3 px-4">
                            <div className="w-full bg-muted rounded-full h-2.5">
                              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(city.projects / maxP) * 100}%` }} />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AnalyticsPage;