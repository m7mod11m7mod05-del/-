import { useState, useEffect, useRef } from "react";
import { Search, X, BookOpen, Sprout, Leaf, Stethoscope, FlaskConical, Factory, Zap, Building2 } from "lucide-react";
import { Link } from "react-router-dom";
import { mysql } from "@/integrations/mysql/client";
import { sanitizeText } from "@/lib/validation";

// Escape PostgreSQL LIKE metacharacters so user input cannot break the pattern.
const escapeLike = (raw: string) =>
  raw.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");

const economyOptions = [
  { value: "", label: "جميع الأنواع" },
  { value: "community", label: "الاقتصاد المجتمعي" },
  { value: "collaborative", label: "الاقتصاد التشاركي" },
  { value: "knowledge", label: "الاقتصاد المعرفي" },
  { value: "sustainable", label: "الاقتصاد المستدام" },
  { value: "digital", label: "الاقتصاد الرقمي" },
];

const sectorOptions = [
  { value: "", label: "جميع القطاعات" },
  { value: "education", label: "التعليم" },
  { value: "agriculture", label: "الزراعة" },
  { value: "environment", label: "البيئة" },
  { value: "medical", label: "الطب" },
  { value: "science", label: "العلوم" },
  { value: "industry", label: "الصناعة" },
  { value: "energy", label: "الطاقة" },
  { value: "urban", label: "التطوير العمراني" },
];

const statusOptions = [
  { value: "", label: "جميع الحالات" },
  { value: "idea", label: "فكرة" },
  { value: "planning", label: "تخطيط" },
  { value: "development", label: "تطوير" },
  { value: "testing", label: "اختبار" },
  { value: "completed", label: "مكتمل" },
];

const sectorIcons: Record<string, any> = {
  education: BookOpen, agriculture: Sprout, environment: Leaf,
  medical: Stethoscope, science: FlaskConical, industry: Factory,
  energy: Zap, urban: Building2,
};

const statusLabels: Record<string, string> = {
  idea: "فكرة", planning: "تخطيط", development: "تطوير", testing: "اختبار", completed: "مكتمل",
};

const statusColors: Record<string, string> = {
  idea: "bg-stat-yellow/20 text-stat-yellow", planning: "bg-stat-purple/20 text-stat-purple",
  development: "bg-stat-blue/20 text-stat-blue", testing: "bg-primary/10 text-primary",
  completed: "bg-stat-green/20 text-stat-green",
};

const SearchPage = () => {
  const [keyword, setKeyword] = useState("");
  const [economy, setEconomy] = useState("");
  const [sector, setSector] = useState("");
  const [status, setStatus] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<NodeJS.Timeout>();

  // Live search suggestions
  useEffect(() => {
    if (!keyword.trim() || keyword.length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      const safe = sanitizeText(keyword, 100);
      const { data } = await mysql
        .from("projects")
        .select("id, title, sector, status")
        .ilike("title", `%${escapeLike(safe)}%`)
        .limit(5);
      setSuggestions(data || []);
      setShowSuggestions(true);
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [keyword]);

  // Click outside to close suggestions
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const activeFilters = [
    economy && { key: "economy", label: economyOptions.find((o) => o.value === economy)?.label || "" },
    sector && { key: "sector", label: sectorOptions.find((o) => o.value === sector)?.label || "" },
    status && { key: "status", label: statusOptions.find((o) => o.value === status)?.label || "" },
    keyword && { key: "keyword", label: `"${keyword}"` },
  ].filter(Boolean) as { key: string; label: string }[];

  const removeFilter = (key: string) => {
    if (key === "economy") setEconomy("");
    if (key === "sector") setSector("");
    if (key === "status") setStatus("");
    if (key === "keyword") setKeyword("");
  };

  const clearAll = () => {
    setKeyword(""); setEconomy(""); setSector(""); setStatus("");
    setResults([]); setSearched(false);
  };

  const handleSearch = async () => {
    setLoading(true);
    setSearched(true);
    setShowSuggestions(false);
    let query = mysql.from("projects").select("*").order("created_at", { ascending: false });
    if (keyword.trim()) {
      // Use full-text search with the fts column
      const searchTerms = keyword.trim().split(/\s+/).join(" & ");
      query = query.textSearch("fts", searchTerms, { type: "plain" });
    }
    if (economy) query = query.eq("economy", economy);
    if (sector) query = query.eq("sector", sector);
    if (status) query = query.eq("status", status);
    const { data } = await query;
    setResults(data || []);
    setLoading(false);
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-center mb-8 text-foreground">البحث المتقدم</h1>

      <div className="bg-card rounded-2xl shadow-md border border-border p-6 mb-6">
        <h2 className="text-xl font-bold mb-4 text-foreground">فلاتر البحث</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          {/* Live search input */}
          <div className="relative" ref={searchRef}>
            <div className="relative">
              <Search className="absolute right-3 top-3 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                placeholder="ابحث عن مشروع..."
                className="w-full pr-10 pl-3 py-2 border border-border rounded-lg bg-background text-foreground focus:ring-2 focus:ring-primary/50 focus:outline-none"
                dir="rtl"
              />
            </div>
            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-card border border-border rounded-xl shadow-lg z-30 overflow-hidden">
                {suggestions.map((s) => {
                  const Icon = sectorIcons[s.sector] || BookOpen;
                  return (
                    <Link
                      key={s.id}
                      to={`/project/${s.id}`}
                      className="flex items-center gap-3 px-4 py-3 hover:bg-accent transition-colors"
                      onClick={() => setShowSuggestions(false)}
                    >
                      <Icon className="w-4 h-4 text-primary shrink-0" />
                      <span className="text-sm text-foreground truncate flex-1">{s.title}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full ${statusColors[s.status]}`}>
                        {statusLabels[s.status]}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <select value={economy} onChange={(e) => setEconomy(e.target.value)} className="px-3 py-2 border border-border rounded-lg bg-background text-foreground">
            {economyOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select value={sector} onChange={(e) => setSector(e.target.value)} className="px-3 py-2 border border-border rounded-lg bg-background text-foreground">
            {sectorOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 border border-border rounded-lg bg-background text-foreground">
            {statusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        {/* Active filter chips */}
        {activeFilters.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {activeFilters.map((f) => (
              <span
                key={f.key}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 text-primary rounded-full text-sm font-medium"
              >
                {f.label}
                <button onClick={() => removeFilter(f.key)} className="hover:bg-primary/20 rounded-full p-0.5 transition-colors">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            <button onClick={clearAll} className="text-xs text-muted-foreground hover:text-destructive transition-colors underline">
              مسح الكل
            </button>
          </div>
        )}

        <div className="flex gap-2">
          <button onClick={handleSearch} className="px-6 py-2.5 bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition flex items-center gap-2 font-medium">
            <Search className="w-4 h-4" />
            بحث
          </button>
          <button onClick={clearAll} className="px-6 py-2.5 bg-muted text-muted-foreground rounded-lg hover:bg-accent transition">
            مسح الفلاتر
          </button>
        </div>
      </div>

      {/* Results */}
      <div className="bg-card rounded-2xl shadow-md border border-border p-6">
        <h2 className="text-xl font-bold mb-4 text-foreground">
          نتائج البحث {searched && <span className="text-sm font-normal text-muted-foreground">({results.length} نتيجة)</span>}
        </h2>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse flex gap-4 items-start p-4 rounded-xl border border-border">
                <div className="w-10 h-10 bg-muted rounded-lg shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-3 bg-muted rounded w-1/2" />
                </div>
                <div className="h-6 w-16 bg-muted rounded-full" />
              </div>
            ))}
          </div>
        ) : !searched ? (
          <p className="text-muted-foreground text-center py-8">
            استخدم الفلاتر أعلاه للبحث في قاعدة بيانات المشاريع والأفكار المبتكرة.
          </p>
        ) : results.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">لا توجد نتائج تطابق معايير البحث</p>
        ) : (
          <div className="space-y-3">
            {results.map((project, i) => {
              const Icon = sectorIcons[project.sector] || BookOpen;
              return (
                <Link
                  key={project.id}
                  to={`/project/${project.id}`}
                  className="flex items-start gap-4 p-4 rounded-xl border border-border hover:bg-accent/50 hover:shadow-sm transition-all opacity-0 animate-[fadeSlideUp_0.4s_ease-out_forwards]"
                  style={{ animationDelay: `${i * 80}ms` }}
                >
                  <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-foreground text-sm mb-1">{project.title}</h3>
                    <p className="text-xs text-muted-foreground line-clamp-1">{project.description}</p>
                  </div>
                  <span className={`text-[10px] px-2.5 py-1 rounded-full font-medium shrink-0 ${statusColors[project.status]}`}>
                    {statusLabels[project.status]}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default SearchPage;
