import { safeAvatarUrl } from "@/lib/validation";
import { useState, useEffect } from "react";
import type { Database } from "@/integrations/mysql/types";
import { Sparkles, Users, Briefcase, ArrowRight, RefreshCw, Loader2 } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

type AiMatch = Database["public"]["Tables"]["ai_matches"]["Row"];
type Profile = Database["public"]["Tables"]["profiles"]["Row"];
type Project = Database["public"]["Tables"]["projects"]["Row"];

const tokenize = (value: string | null | undefined) =>
  (value || "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length >= 3);

const computeScore = (project: Project, profile: Profile, matchType: string) => {
  const projectTokens = new Set([
    ...tokenize(project.title),
    ...tokenize(project.description),
    ...tokenize(project.sector),
    ...tokenize(project.economy),
  ]);
  const profileTokens = new Set([
    ...tokenize(profile.display_name),
    ...tokenize(profile.specialty),
    ...tokenize(profile.bio),
    ...tokenize(profile.location),
  ]);

  let score = 35;
  if (project.sector && profile.specialty && profile.specialty.toLowerCase().includes(String(project.sector).toLowerCase())) score += 20;
  if (project.economy && profile.specialty && profile.specialty.toLowerCase().includes(String(project.economy).toLowerCase())) score += 12;

  let overlap = 0;
  projectTokens.forEach((token) => {
    if (profileTokens.has(token)) overlap += 1;
  });
  score += Math.min(25, overlap * 5);
  if (matchType === "investor") score += 5;

  return Math.max(0, Math.min(98, score));
};

const AIMatchmakingPage = () => {
  const { user, session } = useAuth();
  const { lang } = useI18n();
  const { toast } = useToast();
  const [matches, setMatches] = useState<AiMatch[]>([]);
  const [myProjects, setMyProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [investors, setInvestors] = useState<Profile[]>([]);
  const [researchers, setResearchers] = useState<Profile[]>([]);

  useEffect(() => {
    fetchData();
  }, [user]);

  const fetchData = async () => {
    if (!user) { setLoading(false); return; }
    const [{ data: projects }, { data: matchData }] = await Promise.all([
      mysql.from("projects").select("*").eq("author_id", user.id),
      mysql.from("ai_matches").select("*").order("match_score", { ascending: false }),
    ]);
    setMyProjects((projects as Project[]) || []);
    setMatches((matchData as AiMatch[]) || []);

    const { data: roleRows } = await mysql
      .from("user_roles")
      .select("user_id, role")
      .in("role", ["investor", "researcher"]);

    const investorIds = (roleRows || []).filter((row) => row.role === "investor").map((row) => row.user_id);
    const researcherIds = (roleRows || []).filter((row) => row.role === "researcher").map((row) => row.user_id);

    const [investorProfiles, researcherProfiles] = await Promise.all([
      investorIds.length ? mysql.from("profiles").select("*").in("user_id", investorIds).limit(20) : Promise.resolve({ data: [] as Profile[] }),
      researcherIds.length ? mysql.from("profiles").select("*").in("user_id", researcherIds).limit(20) : Promise.resolve({ data: [] as Profile[] }),
    ]);

    setInvestors((investorProfiles.data as Profile[]) || []);
    setResearchers((researcherProfiles.data as Profile[]) || []);
    setLoading(false);
  };

  const generateMatches = async () => {
    if (!user || myProjects.length === 0) {
      toast({ title: lang === "ar" ? "لا توجد مشاريع" : "No projects", description: lang === "ar" ? "أضف مشروعاً أولاً" : "Add a project first", variant: "destructive" });
      return;
    }
    setGenerating(true);
    try {
      const candidateProfiles = [
        ...investors.map((profile) => ({ profile, matchType: "investor" })),
        ...researchers.map((profile) => ({ profile, matchType: "researcher" })),
      ];

      const computedMatches = myProjects
        .flatMap((project) =>
          candidateProfiles
            .filter(({ profile }) => profile.user_id !== user.id)
            .map(({ profile, matchType }) => {
              const score = computeScore(project, profile, matchType);
              const reasonParts = [
                project.sector ? `قطاع ${project.sector}` : null,
                project.economy ? `اقتصاد ${project.economy}` : null,
                profile.specialty ? `خبرة ${profile.specialty}` : null,
              ].filter(Boolean);

              return {
                id: `${project.id}-${profile.user_id}-${matchType}`,
                project_id: project.id,
                matched_user_id: profile.user_id,
                match_type: matchType,
                match_score: score,
                reason: reasonParts.join(" • "),
                status: "pending",
                created_at: new Date().toISOString(),
              } as AiMatch;
            })
            .filter((match) => match.match_score >= 45)
        )
        .sort((a, b) => b.match_score - a.match_score)
        .slice(0, 12);

      setMatches(computedMatches);
      if (computedMatches.length) {
        const payload = computedMatches.map(({ id, ...row }) => row);
        await mysql.from("ai_matches").insert(payload).select().throwOnError().catch(() => null);
      }

      if (session?.access_token) {
        await mysql.functions.invoke("ai-assistant", {
          body: {
            messages: [{
              role: "user",
              content: `لخص أفضل ${Math.min(5, computedMatches.length)} تطابقات لمشاريعي مع المستثمرين والباحثين بشكل مختصر جدًا.`,
            }],
          },
          headers: { Authorization: `Bearer ${session.access_token}` },
        }).catch(() => null);
      }

      toast({ title: "تم", description: lang === "ar" ? "تم تحديث التطابقات المقترحة" : "Matches updated" });
    } catch (e) {
      toast({ title: "خطأ", description: "Failed to generate matches", variant: "destructive" });
    }
    setGenerating(false);
  };

  const matchTypeLabels: Record<string, Record<string, string>> = {
    investor: { ar: "مستثمر", en: "Investor" },
    researcher: { ar: "باحث", en: "Researcher" },
    mentor: { ar: "مرشد", en: "Mentor" },
    collaborator: { ar: "متعاون", en: "Collaborator" },
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 bg-stat-purple/10 text-stat-purple px-4 py-2 rounded-full text-sm font-medium mb-4">
          <Sparkles className="w-4 h-4" />
          {lang === "ar" ? "التوصيات الذكية" : "AI Matchmaking"}
        </div>
        <h1 className="text-3xl font-bold text-foreground mb-2">{lang === "ar" ? "ربط ذكي بالذكاء الاصطناعي" : "AI-Powered Matching"}</h1>
        <p className="text-muted-foreground">{lang === "ar" ? "نربط مشاريعك بالمستثمرين والباحثين المناسبين تلقائياً" : "We match your projects with the right investors and researchers"}</p>
      </div>

      {user && (
        <div className="flex justify-center mb-8">
          <Button onClick={generateMatches} disabled={generating} className="gap-2">
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {lang === "ar" ? "تحليل التطابقات" : "Find Matches"}
          </Button>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-muted-foreground">{lang === "ar" ? "جاري التحميل..." : "Loading..."}</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div>
            <h2 className="text-xl font-bold text-foreground mb-4 flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-stat-green" />
              {lang === "ar" ? "مستثمرون محتملون" : "Potential Investors"}
              <span className="text-sm font-normal text-muted-foreground">({investors.length})</span>
            </h2>
            <div className="space-y-3">
              {investors.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground bg-card rounded-xl border border-border">
                  {lang === "ar" ? "لا يوجد مستثمرون مسجلون بعد" : "No investors registered yet"}
                </div>
              ) : investors.map((inv) => (
                <Link key={inv.id} to={`/profile/${inv.user_id}`} className="flex items-center gap-3 p-4 bg-card rounded-xl border border-border hover:shadow-md transition-all group">
                  <div className="w-10 h-10 rounded-full bg-stat-green/10 flex items-center justify-center shrink-0">
                    {inv.avatar_url ? <img src={safeAvatarUrl(inv.avatar_url) ?? ""} className="w-10 h-10 rounded-full object-cover" /> : <Briefcase className="w-5 h-5 text-stat-green" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-foreground truncate">{inv.display_name || "مستثمر"}</p>
                    <p className="text-xs text-muted-foreground truncate">{inv.specialty || (lang === "ar" ? "مستثمر" : "Investor")}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </Link>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xl font-bold text-foreground mb-4 flex items-center gap-2">
              <Users className="w-5 h-5 text-stat-blue" />
              {lang === "ar" ? "باحثون ومتخصصون" : "Researchers & Experts"}
              <span className="text-sm font-normal text-muted-foreground">({researchers.length})</span>
            </h2>
            <div className="space-y-3">
              {researchers.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground bg-card rounded-xl border border-border">
                  {lang === "ar" ? "لا يوجد باحثون مسجلون بعد" : "No researchers registered yet"}
                </div>
              ) : researchers.map((res) => (
                <Link key={res.id} to={`/profile/${res.user_id}`} className="flex items-center gap-3 p-4 bg-card rounded-xl border border-border hover:shadow-md transition-all group">
                  <div className="w-10 h-10 rounded-full bg-stat-blue/10 flex items-center justify-center shrink-0">
                    {res.avatar_url ? <img src={safeAvatarUrl(res.avatar_url) ?? ""} className="w-10 h-10 rounded-full object-cover" /> : <Users className="w-5 h-5 text-stat-blue" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-foreground truncate">{res.display_name || "باحث"}</p>
                    <p className="text-xs text-muted-foreground truncate">{res.specialty || (lang === "ar" ? "باحث" : "Researcher")}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {matches.length > 0 && (
        <div className="mt-10">
          <h2 className="text-xl font-bold text-foreground mb-4 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-stat-yellow" />
            {lang === "ar" ? "نتائج التطابق الذكي" : "AI Match Results"}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {matches.map((m) => (
              <div key={m.id} className="bg-card rounded-xl border border-border p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs px-2 py-1 rounded-full bg-primary/10 text-primary">
                    {matchTypeLabels[m.match_type]?.[lang] || m.match_type}
                  </span>
                  <span className="text-sm font-bold text-stat-green">{m.match_score}%</span>
                </div>
                {m.reason && <p className="text-sm text-muted-foreground">{m.reason}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AIMatchmakingPage;
