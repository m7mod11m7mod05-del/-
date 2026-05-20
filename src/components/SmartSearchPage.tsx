import { safeAvatarUrl, sanitizeText } from "@/lib/validation";
import { useState, useEffect, useRef } from "react";
import { Search, Sparkles, X, BookOpen, Sprout, Leaf, Stethoscope, FlaskConical, Factory, Zap, Building2, Users, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { mysql } from "@/integrations/mysql/client";
import { useI18n } from "@/contexts/I18nContext";
import { useAuth } from "@/contexts/AuthContext";
import { extractAiContent } from "@/lib/aiResponse";

// Escape PostgreSQL LIKE metacharacters so user input cannot break the pattern.
const escapeLike = (raw: string) =>
  raw.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");

const sectorIcons: Record<string, any> = {
  education: BookOpen, agriculture: Sprout, environment: Leaf,
  medical: Stethoscope, science: FlaskConical, industry: Factory,
  energy: Zap, urban: Building2,
};

const statusColors: Record<string, string> = {
  idea: "bg-stat-yellow/20 text-stat-yellow", planning: "bg-stat-purple/20 text-stat-purple",
  development: "bg-stat-blue/20 text-stat-blue", testing: "bg-primary/10 text-primary",
  completed: "bg-stat-green/20 text-stat-green",
};

const SmartSearchPage = () => {
  const { lang, t } = useI18n();
  const { session } = useAuth();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [similarProjects, setSimilarProjects] = useState<any[]>([]);
  const [similarUsers, setSimilarUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState("");
  const [searched, setSearched] = useState(false);
  const debounceRef = useRef<NodeJS.Timeout>();

  const handleSearch = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setSearched(true);
    setAiSummary("");
    setSimilarProjects([]);
    setSimilarUsers([]);

    // Search projects — escape each term to prevent LIKE injection
    let searchQuery = mysql.from("projects").select("*").order("created_at", { ascending: false });
    const safeQuery = sanitizeText(query, 200);
    const terms = safeQuery.trim().split(/\s+/).filter(Boolean).slice(0, 10); // max 10 terms
    // Use ilike for flexible matching (each term escaped)
    searchQuery = searchQuery.or(terms.map(t => `title.ilike.%${escapeLike(t)}%,description.ilike.%${escapeLike(t)}%`).join(","));
    const { data: projectResults } = await searchQuery.limit(20);
    setResults(projectResults || []);

    // Find similar projects (same sector as top results)
    if (projectResults && projectResults.length > 0) {
      const sectors = [...new Set(projectResults.map(p => p.sector))];
      const projectIds = projectResults.map(p => p.id);
      const { data: similar } = await mysql
        .from("projects")
        .select("id, title, sector, status, description")
        .in("sector", sectors)
        .not("id", "in", `(${projectIds.join(",")})`)
        .limit(6);
      setSimilarProjects(similar || []);

      // Find users with similar interests
      const authorIds = [...new Set(projectResults.map(p => p.author_id).filter(Boolean))];
      if (authorIds.length > 0) {
        const { data: users } = await mysql
          .from("profiles")
          .select("user_id, display_name, avatar_url, specialty, bio")
          .in("user_id", authorIds)
          .limit(6);
        setSimilarUsers(users || []);
      }
    }

    // AI summary via edge function
    try {
      const { data: aiData } = await mysql.functions.invoke("ai-assistant", {
        body: {
          messages: [{
            role: "user",
            content: lang === "ar"
              ? `لخص نتائج البحث عن "${sanitizeText(query, 100)}" في منصة الابتكار. وجدنا ${projectResults?.length || 0} مشروع. اقترح كلمات بحث مشابهة بإيجاز.`
              : `Summarize search results for "${sanitizeText(query, 100)}" on the innovation platform. Found ${projectResults?.length || 0} projects. Suggest related search terms briefly.`
          }],
        },
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
      });

      const summary = extractAiContent(aiData);
      if (summary) setAiSummary(summary);
    } catch { /* ignore AI errors */ }

    setLoading(false);
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-foreground flex items-center justify-center gap-2">
          <Sparkles className="w-7 h-7 text-primary" />
          {lang === "ar" ? "البحث الذكي بالذكاء الاصطناعي" : "AI Smart Search"}
        </h1>
        <p className="text-muted-foreground mt-2">{lang === "ar" ? "ابحث واكتشف مشاريع مشابهة ومستخدمين بنفس الاهتمامات تلقائياً" : "Search and discover similar projects and users with matching interests automatically"}</p>
      </div>

      {/* Search bar */}
      <div className="max-w-2xl mx-auto mb-8">
        <div className="relative flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute right-3 top-3.5 w-5 h-5 text-muted-foreground" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleSearch()}
              placeholder={lang === "ar" ? "ابحث عن مشاريع، أفكار، أو مجالات..." : "Search for projects, ideas, or fields..."}
              className="w-full pr-10 pl-4 py-3 border border-border rounded-xl bg-background text-foreground focus:ring-2 focus:ring-primary/50 focus:outline-none text-lg"
              dir={lang === "ar" ? "rtl" : "ltr"}
            />
          </div>
          <button onClick={handleSearch} disabled={loading} className="px-6 py-3 bg-primary text-primary-foreground rounded-xl hover:opacity-90 transition flex items-center gap-2 font-medium">
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
            {lang === "ar" ? "بحث ذكي" : "Smart Search"}
          </button>
        </div>
      </div>

      {/* AI Summary */}
      {aiSummary && (
        <div className="max-w-2xl mx-auto mb-6 bg-primary/5 border border-primary/20 rounded-xl p-4">
          <div className="flex items-start gap-2">
            <Sparkles className="w-5 h-5 text-primary mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-primary mb-1">{lang === "ar" ? "ملخص ذكي" : "AI Summary"}</p>
              <p className="text-sm text-foreground">{aiSummary}</p>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12"><Loader2 className="w-8 h-8 animate-spin text-primary mx-auto" /></div>
      ) : !searched ? (
        <div className="text-center py-12 text-muted-foreground">
          <Search className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>{lang === "ar" ? "ابدأ البحث لاكتشاف المشاريع والمبتكرين" : "Start searching to discover projects and innovators"}</p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Main results */}
          <div>
            <h2 className="text-xl font-bold text-foreground mb-4">{lang === "ar" ? "نتائج البحث" : "Search Results"} ({results.length})</h2>
            {results.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">{lang === "ar" ? "لا توجد نتائج" : "No results found"}</p>
            ) : (
              <div className="grid gap-3">
                {results.map((p, i) => {
                  const Icon = sectorIcons[p.sector] || BookOpen;
                  return (
                    <Link key={p.id} to={`/project/${p.id}`} className="flex items-start gap-4 p-4 bg-card rounded-xl border border-border hover:bg-accent/30 hover:shadow-sm transition-all opacity-0 animate-[fadeSlideUp_0.4s_ease-out_forwards]" style={{ animationDelay: `${i * 60}ms` }}>
                      <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-foreground text-sm">{p.title}</h3>
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{p.description}</p>
                      </div>
                      <span className={`text-[10px] px-2.5 py-1 rounded-full font-medium shrink-0 ${statusColors[p.status] || ""}`}>{p.status}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Similar projects */}
          {similarProjects.length > 0 && (
            <div>
              <h2 className="text-xl font-bold text-foreground mb-4 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-stat-yellow" />
                {lang === "ar" ? "مشاريع مشابهة قد تهمك" : "Similar Projects You Might Like"}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {similarProjects.map(p => {
                  const Icon = sectorIcons[p.sector] || BookOpen;
                  return (
                    <Link key={p.id} to={`/project/${p.id}`} className="bg-card rounded-xl border border-border p-4 hover:bg-accent/30 transition">
                      <div className="flex items-center gap-2 mb-2">
                        <Icon className="w-4 h-4 text-primary" />
                        <span className={`text-[10px] px-2 py-0.5 rounded-full ${statusColors[p.status] || ""}`}>{p.status}</span>
                      </div>
                      <h3 className="font-bold text-foreground text-sm">{p.title}</h3>
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{p.description}</p>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Similar users */}
          {similarUsers.length > 0 && (
            <div>
              <h2 className="text-xl font-bold text-foreground mb-4 flex items-center gap-2">
                <Users className="w-5 h-5 text-stat-blue" />
                {lang === "ar" ? "مبتكرون بنفس الاهتمامات" : "Innovators with Similar Interests"}
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {similarUsers.map(u => (
                  <Link key={u.user_id} to={`/profile/${u.user_id}`} className="bg-card rounded-xl border border-border p-4 text-center hover:bg-accent/30 transition">
                    {u.avatar_url ? (
                      <img src={safeAvatarUrl(u.avatar_url) ?? ""} alt="" className="w-12 h-12 rounded-full object-cover mx-auto mb-2" />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2 text-xl">👤</div>
                    )}
                    <h3 className="font-bold text-foreground text-sm">{u.display_name}</h3>
                    {u.specialty && <p className="text-xs text-primary">{u.specialty}</p>}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SmartSearchPage;
