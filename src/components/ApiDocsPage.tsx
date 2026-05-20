import { Code2, Globe, Key, Terminal, Copy, Check, ExternalLink } from "lucide-react";
import { useState } from "react";

const ApiDocsPage = () => {
  const [copiedEndpoint, setCopiedEndpoint] = useState<string | null>(null);

  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");
  const baseUrl = `${apiBaseUrl}/functions/public-api`;

  const endpoints = [
    {
      method: "GET",
      path: "/projects",
      desc: "جلب قائمة المشاريع مع فلاتر وصفحات",
      params: [
        { name: "sector", type: "string", desc: "فلترة حسب القطاع (education, agriculture, ...)" },
        { name: "economy", type: "string", desc: "فلترة حسب الاقتصاد (community, digital, ...)" },
        { name: "status", type: "string", desc: "فلترة حسب الحالة (idea, development, completed)" },
        { name: "limit", type: "number", desc: "عدد النتائج (افتراضي 20)" },
        { name: "offset", type: "number", desc: "بداية النتائج (افتراضي 0)" },
      ],
      example: `${baseUrl}/projects?sector=education&limit=5`,
    },
    {
      method: "GET",
      path: "/projects/:id",
      desc: "جلب تفاصيل مشروع محدد مع عدد التصويتات والتعليقات",
      params: [],
      example: `${baseUrl}/projects/{project-id}`,
    },
    {
      method: "GET",
      path: "/stats",
      desc: "إحصائيات المنصة (عدد المشاريع، المستخدمين، التعليقات، التصويتات)",
      params: [],
      example: `${baseUrl}/stats`,
    },
    {
      method: "GET",
      path: "/sectors",
      desc: "توزيع المشاريع حسب القطاعات",
      params: [],
      example: `${baseUrl}/sectors`,
    },
    {
      method: "GET",
      path: "/challenges",
      desc: "قائمة التحديات والهاكاثونات",
      params: [],
      example: `${baseUrl}/challenges`,
    },
  ];

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedEndpoint(id);
    setTimeout(() => setCopiedEndpoint(null), 2000);
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-medium mb-4">
          <Code2 className="w-4 h-4" />
          API للمطورين
        </div>
        <h1 className="text-3xl font-bold text-foreground mb-2">واجهة برمجة التطبيقات</h1>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          استخدم API العام للتكامل مع المنصة وبناء تطبيقات خارجية
        </p>
      </div>

      {/* Base URL */}
      <div className="bg-card rounded-2xl border border-border p-5 mb-8">
        <div className="flex items-center gap-2 mb-2">
          <Globe className="w-5 h-5 text-primary" />
          <span className="font-bold text-foreground">Base URL</span>
        </div>
        <div className="bg-muted rounded-lg p-3 flex items-center justify-between">
          <code className="text-sm text-foreground font-mono break-all">{baseUrl}</code>
          <button
            onClick={() => copyToClipboard(baseUrl, "base")}
            className="p-1.5 hover:bg-accent rounded-md transition-colors flex-shrink-0"
          >
            {copiedEndpoint === "base" ? <Check className="w-4 h-4 text-stat-green" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
          </button>
        </div>
      </div>

      {/* Endpoints */}
      <div className="space-y-4">
        {endpoints.map((ep, i) => (
          <div key={i} className="bg-card rounded-2xl border border-border overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center gap-3">
              <span className="bg-stat-green/20 text-stat-green text-xs font-bold px-2.5 py-1 rounded-md">{ep.method}</span>
              <code className="text-sm font-mono text-foreground font-bold">{ep.path}</code>
              <span className="text-sm text-muted-foreground mr-auto">{ep.desc}</span>
            </div>

            <div className="p-5 space-y-4">
              {ep.params.length > 0 && (
                <div>
                  <h4 className="text-sm font-bold text-foreground mb-2">المعاملات</h4>
                  <div className="space-y-1.5">
                    {ep.params.map((p, j) => (
                      <div key={j} className="flex items-start gap-3 text-sm">
                        <code className="bg-muted px-2 py-0.5 rounded text-xs font-mono text-primary">{p.name}</code>
                        <span className="text-muted-foreground text-xs">{p.type}</span>
                        <span className="text-muted-foreground text-xs">{p.desc}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h4 className="text-sm font-bold text-foreground mb-2">مثال</h4>
                <div className="bg-muted rounded-lg p-3 flex items-center justify-between">
                  <code className="text-xs text-foreground font-mono break-all">{ep.example}</code>
                  <button
                    onClick={() => copyToClipboard(ep.example, `ep-${i}`)}
                    className="p-1.5 hover:bg-accent rounded-md transition-colors flex-shrink-0"
                  >
                    {copiedEndpoint === `ep-${i}` ? <Check className="w-4 h-4 text-stat-green" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Usage example */}
      <div className="bg-card rounded-2xl border border-border p-6 mt-8">
        <h3 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
          <Terminal className="w-5 h-5" />
          مثال استخدام (JavaScript)
        </h3>
        <pre className="bg-muted rounded-xl p-4 overflow-x-auto text-sm text-foreground font-mono leading-relaxed" dir="ltr">
{`// Fetch all education projects
const response = await fetch(
  '${baseUrl}/projects?sector=education&limit=10'
);
const { data, pagination } = await response.json();
console.log(data); // Array of projects
console.log(pagination); // { total, limit, offset }

// Fetch platform stats
const stats = await fetch('${baseUrl}/stats');
const { data: statsData } = await stats.json();
console.log(statsData.projects, statsData.profiles, statsData.comments, statsData.votes);`}
        </pre>
      </div>
    </div>
  );
};

export default ApiDocsPage;
