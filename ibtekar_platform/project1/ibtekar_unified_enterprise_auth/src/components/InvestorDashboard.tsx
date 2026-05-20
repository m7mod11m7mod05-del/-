import { useState, useEffect, useMemo } from "react";
import {
  TrendingUp,
  DollarSign,
  BarChart3,
  Target,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RechartsPie,
  Pie,
  Cell,
  AreaChart,
  Area,
} from "recharts";
import { mysql } from "@/integrations/mysql/client";
import { useI18n } from "@/contexts/I18nContext";

/**
 * InvestorDashboard provides a comprehensive overview of investment opportunities on the platform.
 * It displays KPIs, distribution charts, a timeline of newly created opportunities and a table of
 * top opportunities. All labels are translated via i18n and the component respects the enabled
 * languages. Timeline data is computed dynamically for the last six months based on project creation
 * dates. Chinese and Hindi translations exist but are not enabled.
 */
const InvestorDashboard = () => {
  const { t, lang } = useI18n();
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSector, setSelectedSector] = useState<string>("all");

  useEffect(() => {
    const fetchData = async () => {
      const { data } = await mysql
        .from("projects")
        .select("*")
        .order("created_at", { ascending: false });
      setProjects(data || []);
      setLoading(false);
    };
    fetchData();
  }, []);

  // Filter projects by sector
  const filtered = useMemo(() => {
    return selectedSector === "all"
      ? projects
      : projects.filter((p) => p.sector === selectedSector);
  }, [projects, selectedSector]);

  // Compute KPIs
  const totalProjects = filtered.length;
  const completedProjects = filtered.filter((p) => p.status === "completed").length;
  const activeProjects = filtered.filter((p) => p.status === "development" || p.status === "testing").length;
  const successRate = totalProjects > 0 ? Math.round((completedProjects / totalProjects) * 100) : 0;

  // Aggregations for sector and economy charts
  const sectorCounts = useMemo(() => {
    const acc: Record<string, number> = {};
    filtered.forEach((p) => {
      acc[p.sector] = (acc[p.sector] || 0) + 1;
    });
    return acc;
  }, [filtered]);

  const economyCounts = useMemo(() => {
    const acc: Record<string, number> = {};
    filtered.forEach((p) => {
      acc[p.economy] = (acc[p.economy] || 0) + 1;
    });
    return acc;
  }, [filtered]);

  // Pie data for sectors
  const sectorLabels: Record<string, string> = {
    education: t("sector.education"),
    agriculture: t("sector.agriculture"),
    environment: t("sector.environment"),
    medical: t("sector.medical"),
    science: t("sector.science"),
    industry: t("sector.industry"),
    energy: t("sector.energy"),
    urban: t("sector.urban"),
  };

  const pieColors = [
    "hsl(217, 91%, 60%)",
    "hsl(142, 71%, 45%)",
    "hsl(48, 96%, 53%)",
    "hsl(262, 83%, 58%)",
    "hsl(31, 100%, 50%)",
    "hsl(0, 84%, 60%)",
    "hsl(190, 95%, 39%)",
    "hsl(340, 82%, 52%)",
  ];
  const pieData = Object.entries(sectorCounts).map(([key, value]) => ({
    name: sectorLabels[key] || key,
    value,
  }));

  // Bar data for economies
  const economyLabels: Record<string, string> = {
    community: t("economy.community"),
    collaborative: t("economy.collaborative"),
    knowledge: t("economy.knowledge"),
    sustainable: t("economy.sustainable"),
    digital: t("economy.digital"),
  };
  const barData = Object.entries(economyCounts).map(([key, value]) => ({
    name: economyLabels[key] || key,
    count: value,
  }));

  // Timeline data: last six months
  const timelineData = useMemo(() => {
    const now = new Date();
    const months: { month: string; count: number }[] = [];
    // Build array of last 6 months (including current)
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthIndex = date.getMonth() + 1;
      const monthName = t(`month.${monthIndex}`);
      const count = filtered.filter((p) => {
        const created = new Date(p.created_at);
        return created.getFullYear() === date.getFullYear() && created.getMonth() === date.getMonth();
      }).length;
      months.push({ month: monthName, count });
    }
    return months;
  }, [filtered, t]);

  // KPIs configuration
  const kpis = [
    { icon: Target, label: t("investor.kpi.total"), value: totalProjects, color: "text-primary", bg: "bg-primary/10" },
    { icon: TrendingUp, label: t("investor.kpi.active"), value: activeProjects, color: "text-stat-green", bg: "bg-stat-green/10" },
    { icon: BarChart3, label: t("investor.kpi.completed"), value: completedProjects, color: "text-stat-blue", bg: "bg-stat-blue/10" },
    { icon: DollarSign, label: t("investor.kpi.successRate"), value: `${successRate}%`, color: "text-stat-yellow", bg: "bg-stat-yellow/10" },
  ];

  const sectors = [
    "all",
    "education",
    "agriculture",
    "environment",
    "medical",
    "science",
    "industry",
    "energy",
    "urban",
  ];

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 bg-stat-yellow/10 text-stat-yellow px-4 py-2 rounded-full text-sm font-medium mb-4">
          <DollarSign className="w-4 h-4" />
          {t("investor.badge")}
        </div>
        <h1 className="text-3xl font-bold text-foreground mb-2">{t("investor.title")}</h1>
        <p className="text-muted-foreground">{t("investor.subtitle")}</p>
      </div>

      {/* Sector filter */}
      <div className="flex flex-wrap justify-center gap-2 mb-8">
        {sectors.map((s) => (
          <button
            key={s}
            onClick={() => setSelectedSector(s)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              selectedSector === s
                ? "bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground border border-border hover:bg-accent"
            }`}
          >
            {s === "all" ? t("investor.filter.all") : sectorLabels[s]}
          </button>
        ))}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {kpis.map((kpi, i) => (
          <div key={i} className="bg-card rounded-2xl border border-border p-5 text-center">
            <div className={`w-12 h-12 rounded-xl ${kpi.bg} flex items-center justify-center mx-auto mb-3`}>
              <kpi.icon className={`w-6 h-6 ${kpi.color}`} />
            </div>
            <p className="text-2xl font-bold text-foreground">{kpi.value}</p>
            <p className="text-xs text-muted-foreground mt-1">{kpi.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {/* Sector Pie */}
        <div className="bg-card rounded-2xl border border-border p-6">
          <h3 className="text-lg font-bold text-foreground mb-4">{t("investor.sectorDistribution")}</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RechartsPie>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={90}
                  paddingAngle={3}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {pieData.map((_, i) => (
                    <Cell key={i} fill={pieColors[i % pieColors.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "12px",
                  }}
                />
              </RechartsPie>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Economy Bar */}
        <div className="bg-card rounded-2xl border border-border p-6">
          <h3 className="text-lg font-bold text-foreground mb-4">{t("investor.economyDistribution")}</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "12px",
                  }}
                />
                <Bar dataKey="count" fill="hsl(217, 91%, 60%)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Timeline */}
      <div className="bg-card rounded-2xl border border-border p-6 mb-8">
        <h3 className="text-lg font-bold text-foreground mb-4">{t("investor.trend")}</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={timelineData}>
              <defs>
                <linearGradient id="investGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(48, 96%, 53%)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(48, 96%, 53%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "12px",
                }}
              />
              <Area
                type="monotone"
                dataKey="count"
                stroke="hsl(48, 96%, 53%)"
                fill="url(#investGrad)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top opportunities table */}
      <div className="bg-card rounded-2xl border border-border p-6">
        <h3 className="text-lg font-bold text-foreground mb-4">{t("investor.topOpportunities")}</h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="text-right py-3 px-4 text-sm font-semibold text-foreground">{t("investor.table.project")}</th>
                <th className="text-center py-3 px-4 text-sm font-semibold text-foreground">{t("investor.table.sector")}</th>
                <th className="text-center py-3 px-4 text-sm font-semibold text-foreground">{t("investor.table.economy")}</th>
                <th className="text-center py-3 px-4 text-sm font-semibold text-foreground">{t("investor.table.status")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, 10).map((p) => (
                <tr key={p.id} className="border-b border-border/50 hover:bg-accent/50 transition-colors">
                  <td className="py-3 px-4 text-sm font-medium text-foreground text-right">{p.title}</td>
                  <td className="py-3 px-4 text-sm text-center text-muted-foreground">
                    {sectorLabels[p.sector] || p.sector}
                  </td>
                  <td className="py-3 px-4 text-sm text-center text-muted-foreground">
                    {economyLabels[p.economy] || p.economy}
                  </td>
                  <td className="py-3 px-4 text-sm text-center">
                    <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                      {t(`status.${p.status}`) || p.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default InvestorDashboard;