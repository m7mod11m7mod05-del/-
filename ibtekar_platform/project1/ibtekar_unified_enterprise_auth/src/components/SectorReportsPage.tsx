import { useState, useEffect } from "react";
import type { Database } from "@/integrations/mysql/types";
import { FileText, Sparkles, TrendingUp, Loader2, Calendar } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { useToast } from "@/hooks/use-toast";
import { extractAiContent } from "@/lib/aiResponse";
import { Button } from "@/components/ui/button";
import ReactMarkdown from "react-markdown";

const sectors = ["education", "agriculture", "environment", "medical", "science", "industry", "energy", "urban"];
const economies = ["community", "collaborative", "knowledge", "sustainable", "digital"];
const sectorLabels: Record<string, Record<string, string>> = {
  education: { ar: "التعليم", en: "Education" }, agriculture: { ar: "الزراعة", en: "Agriculture" },
  environment: { ar: "البيئة", en: "Environment" }, medical: { ar: "الطب", en: "Medicine" },
  science: { ar: "العلوم", en: "Science" }, industry: { ar: "الصناعة", en: "Industry" },
  energy: { ar: "الطاقة", en: "Energy" }, urban: { ar: "التطوير العمراني", en: "Urban Dev" },
};
const economyLabels: Record<string, Record<string, string>> = {
  community: { ar: "المجتمعي", en: "Community" }, collaborative: { ar: "التشاركي", en: "Collaborative" },
  knowledge: { ar: "المعرفي", en: "Knowledge" }, sustainable: { ar: "المستدام", en: "Sustainable" },
  digital: { ar: "الرقمي", en: "Digital" },
};

const SectorReportsPage = () => {
  const { user, session } = useAuth();
  const { lang } = useI18n();
  const { toast } = useToast();
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [selectedSector, setSelectedSector] = useState("all");
  const [expandedReport, setExpandedReport] = useState<string | null>(null);

  useEffect(() => { fetchReports(); }, []);

  const fetchReports = async () => {
    const { data } = await mysql.from("sector_reports").select("*").order("created_at", { ascending: false });
    setReports(data || []);
    setLoading(false);
  };

  const generateReport = async (sector: string, economy: string) => {
    if (!user) return;
    setGenerating(true);
    try {
      // Get projects data for this sector
      const { data: projects } = await mysql.from("projects").select("title, status, description").eq("sector", sector).eq("economy", economy).limit(50);
      const projectSummary = (projects || []).map(p => `- ${p.title} (${p.status})`).join("\n");
      
      const { data, error } = await mysql.functions.invoke("ai-assistant", {
        body: {
          messages: [{
            role: "user",
            content: `أنشئ تقريراً قطاعياً مفصلاً عن قطاع ${sectorLabels[sector]?.ar} في الاقتصاد ${economyLabels[economy]?.ar}.
المشاريع الحالية (${projects?.length || 0}):
${projectSummary || "لا توجد مشاريع بعد"}

أنشئ تقريراً يتضمن:
1. ملخص تنفيذي
2. تحليل الوضع الحالي
3. الاتجاهات والفرص
4. التحديات
5. التوصيات

استخدم markdown للتنسيق.`
          }]
        },
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
      });

      const content = extractAiContent(data);

      if (content) {
        await mysql.from("sector_reports").insert({
          sector, economy,
          title: `${lang === "ar" ? "تقرير" : "Report"}: ${sectorLabels[sector]?.[lang]} - ${economyLabels[economy]?.[lang]}`,
          content,
          summary: content.slice(0, 200),
          generated_by: user.id,
        });
        toast({ title: "تم", description: lang === "ar" ? "تم إنشاء التقرير" : "Report generated" });
        fetchReports();
      }
    } catch (e) {
      toast({ title: "خطأ", variant: "destructive" });
    }
    setGenerating(false);
  };

  const filtered = selectedSector === "all" ? reports : reports.filter((r: any) => r.sector === selectedSector);

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 bg-stat-blue/10 text-stat-blue px-4 py-2 rounded-full text-sm font-medium mb-4">
          <FileText className="w-4 h-4" />
          {lang === "ar" ? "تقارير قطاعية ذكية" : "AI Sector Reports"}
        </div>
        <h1 className="text-3xl font-bold text-foreground mb-2">{lang === "ar" ? "تقارير الاتجاهات القطاعية" : "Sector Trend Reports"}</h1>
        <p className="text-muted-foreground">{lang === "ar" ? "تقارير دورية مولّدة بالذكاء الاصطناعي عن كل قطاع" : "AI-generated periodic reports for each sector"}</p>
      </div>

      {/* Sector filter */}
      <div className="flex flex-wrap justify-center gap-2 mb-6">
        <button onClick={() => setSelectedSector("all")} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${selectedSector === "all" ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground border border-border hover:bg-accent"}`}>
          {lang === "ar" ? "الكل" : "All"}
        </button>
        {sectors.map(s => (
          <button key={s} onClick={() => setSelectedSector(s)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${selectedSector === s ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground border border-border hover:bg-accent"}`}>
            {sectorLabels[s]?.[lang]}
          </button>
        ))}
      </div>

      {/* Generate buttons */}
      {user && (
        <div className="bg-card rounded-2xl border border-border p-6 mb-8">
          <h3 className="font-bold text-foreground mb-3">{lang === "ar" ? "إنشاء تقرير جديد" : "Generate New Report"}</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {sectors.slice(0, 4).map(s => (
              <Button key={s} variant="outline" size="sm" disabled={generating} onClick={() => generateReport(s, "community")} className="gap-1 text-xs">
                {generating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                {sectorLabels[s]?.[lang]}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Reports list */}
      {loading ? (
        <div className="text-center py-12 text-muted-foreground">{lang === "ar" ? "جاري التحميل..." : "Loading..."}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <FileText className="w-16 h-16 mx-auto mb-4 opacity-30" />
          <p>{lang === "ar" ? "لا توجد تقارير بعد" : "No reports yet"}</p>
          <p className="text-sm">{lang === "ar" ? "اضغط على زر الإنشاء أعلاه لتوليد تقرير" : "Click generate above to create a report"}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((r: any) => (
            <div key={r.id} className="bg-card rounded-2xl border border-border overflow-hidden">
              <button onClick={() => setExpandedReport(expandedReport === r.id ? null : r.id)} className="w-full p-5 text-right hover:bg-accent/50 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-stat-blue/10 flex items-center justify-center">
                      <TrendingUp className="w-5 h-5 text-stat-blue" />
                    </div>
                    <div>
                      <h3 className="font-bold text-foreground text-sm">{r.title}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">{sectorLabels[r.sector]?.[lang]}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{economyLabels[r.economy]?.[lang]}</span>
                        <span className="text-xs text-muted-foreground flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(r.created_at).toLocaleDateString(lang === "ar" ? "ar-SA" : "en-US")}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </button>
              {expandedReport === r.id && r.content && (
                <div className="px-5 pb-5 border-t border-border pt-4 prose prose-sm max-w-none text-foreground">
                  <ReactMarkdown>{r.content}</ReactMarkdown>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SectorReportsPage;
