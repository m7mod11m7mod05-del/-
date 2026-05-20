import { useEffect, useMemo, useState } from "react";
import { BarChart3, Eye, Share2, MousePointerClick, UserPlus, FolderPlus, TrendingUp, Globe2 } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import PageLoader from "@/components/PageLoader";
import { fetchPublicProjectAnalytics, type MetricItem, type PublicProjectAnalyticsPayload } from "@/lib/publicProjectAnalytics";

const numberFormat = new Intl.NumberFormat("ar-EG");

function StatCard({ title, value, icon: Icon }: { title: string; value: number; icon: typeof Eye }) {
  return (
    <Card className="rounded-3xl border-border/70 bg-card/95 shadow-sm">
      <CardContent className="flex items-center justify-between gap-4 p-5">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="mt-2 text-3xl font-bold text-foreground">{numberFormat.format(value)}</p>
        </div>
        <div className="rounded-2xl bg-primary/10 p-3 text-primary">
          <Icon className="h-6 w-6" />
        </div>
      </CardContent>
    </Card>
  );
}

function SmallRanking({ title, items, valueLabel = "" }: { title: string; items: MetricItem[]; valueLabel?: string }) {
  return (
    <Card className="rounded-3xl border-border/70 bg-card/95 shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد بيانات كافية بعد.</p> : items.slice(0, 8).map((item, index) => (
          <div key={`${item.key}-${index}`} className="flex items-center justify-between gap-4 rounded-2xl border border-border/70 bg-background px-4 py-3">
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">{item.label || item.key}</p>
              <p className="text-xs text-muted-foreground">#{index + 1}</p>
            </div>
            <Badge variant="secondary" className="shrink-0">
              {numberFormat.format(Number(item.value || 0))}{valueLabel ? ` ${valueLabel}` : ""}
            </Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function ChartCard({ title, items }: { title: string; items: MetricItem[] }) {
  const chartData = items.slice(0, 8).map((item) => ({ name: item.label || item.key, value: Number(item.value || 0) }));
  return (
    <Card className="rounded-3xl border-border/70 bg-card/95 shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {chartData.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد بيانات كافية بعد.</p> : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ left: 16, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" allowDecimals={false} />
                <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(value) => numberFormat.format(Number(value || 0))} />
                <Bar dataKey="value" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function PublicProjectAnalyticsPage() {
  const [data, setData] = useState<PublicProjectAnalyticsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetchPublicProjectAnalytics()
      .then((payload) => { if (alive) setData(payload); })
      .catch((err) => { if (alive) setError(err instanceof Error ? err.message : "تعذر تحميل لوحة القياس"); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const topProjectChart = useMemo(() => (data?.top_projects || []).slice(0, 8).map((project) => ({
    key: project.id,
    label: project.title,
    value: project.viral_score,
  })), [data]);

  if (loading) return <PageLoader label="جاري تحميل مؤشرات الانتشار…" />;

  if (error || !data) {
    return (
      <main className="min-h-screen bg-background px-4 py-10" dir="rtl">
        <div className="mx-auto max-w-4xl">
          <Alert variant="destructive">
            <AlertTitle>تعذر تحميل لوحة القياس</AlertTitle>
            <AlertDescription>{error || "حدث خطأ غير متوقع."}</AlertDescription>
          </Alert>
        </div>
      </main>
    );
  }

  const viral = data.viral_coefficient;

  return (
    <main className="min-h-screen bg-gradient-to-b from-background via-background to-muted/40 px-4 py-10" dir="rtl">
      <div className="mx-auto max-w-7xl space-y-8">
        <section className="rounded-[2rem] border border-border/70 bg-card/95 p-6 shadow-sm md:p-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <Badge className="mb-4 gap-2"><BarChart3 className="h-4 w-4" /> لوحة نمو المشاريع العامة</Badge>
              <h1 className="text-3xl font-bold tracking-tight md:text-5xl">مؤشرات الانتشار والتحويل</h1>
              <p className="mt-4 max-w-3xl text-muted-foreground">
                تقيس هذه اللوحة عدد المشاهدات والمشاركات ومصادر الزيارات والنقرات على التواصل والتسجيلات والمشاريع الجديدة الناتجة عن الإحالات.
              </p>
            </div>
            <div className="rounded-3xl border border-border bg-background p-5 text-center">
              <p className="text-sm text-muted-foreground">Viral coefficient</p>
              <p className="mt-2 text-4xl font-black text-primary">{viral.coefficient.toFixed(2)}</p>
              <Badge variant={viral.status === "viral" ? "default" : "secondary"} className="mt-3">
                {viral.status === "viral" ? "نمو فيروسي" : viral.status === "promising" ? "واعد" : "محدود"}
              </Badge>
            </div>
          </div>
          <Alert className="mt-6">
            <TrendingUp className="h-4 w-4" />
            <AlertTitle>معادلة النمو</AlertTitle>
            <AlertDescription>{viral.explanation}</AlertDescription>
          </Alert>
        </section>

        <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StatCard title="مشاهدات المشاريع" value={data.totals.views_count} icon={Eye} />
          <StatCard title="المشاركات" value={data.totals.shares_count} icon={Share2} />
          <StatCard title="نقرات التواصل" value={data.totals.contact_clicks_count} icon={MousePointerClick} />
          <StatCard title="التسجيلات من المشاريع" value={data.totals.signups_count} icon={UserPlus} />
          <StatCard title="المشاريع الناتجة عن الإحالات" value={data.totals.referred_projects_count} icon={FolderPlus} />
          <StatCard title="الـ Leads" value={data.totals.leads_count} icon={Globe2} />
          <StatCard title="عدد المشاريع المقاسة" value={data.totals.projects_count} icon={BarChart3} />
          <StatCard title="المستخدمون الجدد لكل مُحيل" value={viral.referred_users_count} icon={UserPlus} />
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <ChartCard title="أفضل المشاريع حسب مؤشر الانتشار" items={topProjectChart} />
          <ChartCard title="مصادر الزيارات" items={data.traffic_sources} />
          <SmallRanking title="أفضل منصات مشاركة" items={data.sharing_platforms} valueLabel="مشاركة" />
          <SmallRanking title="أفضل القطاعات جذبًا للزوار" items={data.sectors} valueLabel="زيارة" />
          <SmallRanking title="أفضل الدول" items={data.countries} valueLabel="زيارة" />
          <Card className="rounded-3xl border-border/70 bg-card/95 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">أعلى المشاريع أداءً</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.top_projects.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد مشاريع مقاسة بعد.</p> : data.top_projects.slice(0, 8).map((project, index) => (
                <div key={project.id} className="rounded-2xl border border-border/70 bg-background p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">#{index + 1} {project.title}</p>
                      <p className="text-xs text-muted-foreground">{project.sector || "قطاع غير محدد"} · {project.country || "دولة غير محددة"}</p>
                    </div>
                    <Badge>{numberFormat.format(project.viral_score)} نقطة</Badge>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-muted-foreground">
                    <span>{numberFormat.format(project.views_count)} مشاهدة</span>
                    <span>{numberFormat.format(project.shares_count)} مشاركة</span>
                    <span>{numberFormat.format(project.leads_count)} Lead</span>
                    <span>{numberFormat.format(project.contact_clicks_count)} تواصل</span>
                    <span>{numberFormat.format(project.signup_count)} تسجيل</span>
                    <span>{numberFormat.format(project.referred_project_count)} مشروع جديد</span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  );
}
