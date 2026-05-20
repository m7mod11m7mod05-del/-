import { safeAvatarUrl } from "@/lib/validation";
import { useState, useEffect } from "react";
import { Trophy, Medal, Star, Award, Filter, Sparkles, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import { mysql } from "@/integrations/mysql/client";
import { useI18n } from "@/contexts/I18nContext";

const sectorLabels: Record<string, Record<string, string>> = {
  education: { ar: "التعليم", en: "Education" },
  agriculture: { ar: "الزراعة", en: "Agriculture" },
  environment: { ar: "البيئة", en: "Environment" },
  medical: { ar: "الطب", en: "Medicine" },
  science: { ar: "العلوم", en: "Science" },
  industry: { ar: "الصناعة", en: "Industry" },
  energy: { ar: "الطاقة", en: "Energy" },
  urban: { ar: "التطوير العمراني", en: "Urban Dev" },
};

const economyLabels: Record<string, Record<string, string>> = {
  community: { ar: "المجتمعي", en: "Community" },
  collaborative: { ar: "التشاركي", en: "Collaborative" },
  knowledge: { ar: "المعرفي", en: "Knowledge" },
  sustainable: { ar: "المستدام", en: "Sustainable" },
  digital: { ar: "الرقمي", en: "Digital" },
};

const levelThresholds = [
  { min: 0, label_ar: "مبتدئ", label_en: "Beginner", color: "bg-muted text-muted-foreground" },
  { min: 50, label_ar: "نشط", label_en: "Active", color: "bg-stat-blue/20 text-stat-blue" },
  { min: 150, label_ar: "متميز", label_en: "Distinguished", color: "bg-stat-green/20 text-stat-green" },
  { min: 300, label_ar: "خبير", label_en: "Expert", color: "bg-stat-purple/20 text-stat-purple" },
  { min: 500, label_ar: "قائد", label_en: "Leader", color: "bg-stat-yellow/20 text-stat-yellow" },
  { min: 1000, label_ar: "أسطورة", label_en: "Legend", color: "bg-primary/20 text-primary" },
];

const getLevel = (points: number) => {
  for (let i = levelThresholds.length - 1; i >= 0; i--) {
    if (points >= levelThresholds[i].min) return levelThresholds[i];
  }
  return levelThresholds[0];
};

interface LeaderEntry {
  author_id: string;
  author_name: string;
  avatar_url: string | null;
  project_count: number;
  comment_count: number;
  vote_count: number;
  follow_count: number;
  badge_count: number;
  points: number;
}

const getRankIcon = (rank: number) => {
  if (rank === 1) return <Trophy className="w-6 h-6 text-stat-yellow" />;
  if (rank === 2) return <Medal className="w-6 h-6 text-muted-foreground" />;
  if (rank === 3) return <Medal className="w-6 h-6 text-stat-yellow/60" />;
  return <span className="w-6 h-6 flex items-center justify-center text-muted-foreground font-bold">{rank}</span>;
};

const LeaderboardPage = () => {
  const { lang, t } = useI18n();
  const [leaders, setLeaders] = useState<LeaderEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterSector, setFilterSector] = useState("");
  const [filterEconomy, setFilterEconomy] = useState("");
  const [tab, setTab] = useState<"all" | "projects" | "engagement">("all");

  useEffect(() => {
    const fetchLeaderboard = async () => {
      setLoading(true);
      let projectQuery = mysql.from("projects").select("author_id, author_name, sector, economy");
      if (filterSector) projectQuery = projectQuery.eq("sector", filterSector);
      if (filterEconomy) projectQuery = projectQuery.eq("economy", filterEconomy);
      const { data: projects } = await projectQuery;

      if (!projects || projects.length === 0) { setLeaders([]); setLoading(false); return; }

      const authorMap = new Map<string, { name: string; count: number }>();
      projects.forEach(p => {
        if (!p.author_id) return;
        const ex = authorMap.get(p.author_id);
        if (ex) ex.count++; else authorMap.set(p.author_id, { name: p.author_name || (lang === "ar" ? "مجهول" : "Unknown"), count: 1 });
      });

      const authorIds = Array.from(authorMap.keys());
      const [{ data: votes }, { data: profiles }, { data: comments }, { data: follows }, { data: userBadges }] = await Promise.all([
        mysql.from("votes").select("user_id").in("user_id", authorIds),
        mysql.from("profiles").select("user_id, avatar_url").in("user_id", authorIds),
        mysql.from("comments").select("user_id").in("user_id", authorIds),
        mysql.from("follows").select("follower_id").in("follower_id", authorIds),
        mysql.from("user_badges").select("user_id").in("user_id", authorIds),
      ]);

      const countBy = (arr: any[] | null, key: string) => {
        const m = new Map<string, number>();
        arr?.forEach(r => m.set(r[key], (m.get(r[key]) || 0) + 1));
        return m;
      };

      const voteCounts = countBy(votes, "user_id");
      const commentCounts = countBy(comments, "user_id");
      const followCounts = countBy(follows, "follower_id");
      const badgeCounts = countBy(userBadges, "user_id");
      const avatarMap = new Map<string, string | null>();
      profiles?.forEach(p => avatarMap.set(p.user_id, p.avatar_url));

      const entries: LeaderEntry[] = authorIds.map(id => {
        const author = authorMap.get(id)!;
        const pc = author.count, cc = commentCounts.get(id) || 0, vc = voteCounts.get(id) || 0, fc = followCounts.get(id) || 0, bc = badgeCounts.get(id) || 0;
        return {
          author_id: id, author_name: author.name, avatar_url: avatarMap.get(id) || null,
          project_count: pc, comment_count: cc, vote_count: vc, follow_count: fc, badge_count: bc,
          points: pc * 10 + cc * 3 + vc * 2 + fc * 1 + bc * 15,
        };
      });

      if (tab === "projects") entries.sort((a, b) => b.project_count - a.project_count);
      else if (tab === "engagement") entries.sort((a, b) => (b.comment_count + b.vote_count) - (a.comment_count + a.vote_count));
      else entries.sort((a, b) => b.points - a.points);

      setLeaders(entries.slice(0, 30));
      setLoading(false);
    };
    fetchLeaderboard();
  }, [filterSector, filterEconomy, tab, lang]);

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-center mb-2 text-foreground">{t("leaderboard.title")}</h1>
      <p className="text-center text-muted-foreground mb-6">{t("leaderboard.subtitle")}</p>

      {/* Tabs */}
      <div className="flex justify-center gap-2 mb-6">
        {(["all", "projects", "engagement"] as const).map(tb => (
          <button key={tb} onClick={() => setTab(tb)} className={`px-4 py-2 rounded-lg text-sm font-medium transition ${tab === tb ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-accent"}`}>
            {tb === "all" ? (lang === "ar" ? "الإجمالي" : "Overall") : tb === "projects" ? (lang === "ar" ? "المشاريع" : "Projects") : (lang === "ar" ? "التفاعل" : "Engagement")}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap justify-center gap-3 mb-8">
        <Filter className="w-4 h-4 text-muted-foreground mt-2" />
        <select value={filterSector} onChange={e => setFilterSector(e.target.value)} className="px-3 py-1.5 border border-border rounded-lg bg-background text-foreground text-sm">
          <option value="">{lang === "ar" ? "جميع القطاعات" : "All Sectors"}</option>
          {Object.entries(sectorLabels).map(([v, l]) => <option key={v} value={v}>{l[lang]}</option>)}
        </select>
        <select value={filterEconomy} onChange={e => setFilterEconomy(e.target.value)} className="px-3 py-1.5 border border-border rounded-lg bg-background text-foreground text-sm">
          <option value="">{lang === "ar" ? "جميع أنواع الاقتصاد" : "All Economy Types"}</option>
          {Object.entries(economyLabels).map(([v, l]) => <option key={v} value={v}>{l[lang]}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="space-y-3">{[1,2,3,4,5].map(i => <div key={i} className="h-16 bg-card rounded-xl animate-pulse border border-border" />)}</div>
      ) : leaders.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">{t("common.noData")}</div>
      ) : (
        <>
          {/* Top 3 podium */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
            {leaders.slice(0, 3).map((entry, i) => {
              const level = getLevel(entry.points);
              return (
                <Link to={`/profile/${entry.author_id}`} key={entry.author_id} className={`bg-card rounded-2xl shadow-lg p-6 text-center border-2 transition-all hover:shadow-xl hover:scale-[1.02] ${i === 0 ? "border-stat-yellow md:order-2 md:scale-105" : "border-border " + (i === 1 ? "md:order-1" : "md:order-3")}`}>
                  <div className="mx-auto mb-3">{getRankIcon(i + 1)}</div>
                  {entry.avatar_url ? (
                    <img src={safeAvatarUrl(entry.avatar_url) ?? ""} alt="" className="w-16 h-16 rounded-full object-cover mx-auto mb-2 border-2 border-primary/20" />
                  ) : (
                    <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-2 text-2xl">👤</div>
                  )}
                  <h3 className="text-lg font-bold text-foreground">{entry.author_name}</h3>
                  <p className="text-2xl font-bold text-primary mt-1">{entry.points}</p>
                  <p className="text-xs text-muted-foreground">{t("leaderboard.points")}</p>
                  <div className="flex justify-center gap-3 mt-3 text-sm flex-wrap">
                    <span className="text-stat-blue">{entry.project_count} {lang === "ar" ? "مشروع" : "proj"}</span>
                    <span className="text-stat-green">{entry.comment_count} {lang === "ar" ? "تعليق" : "cmts"}</span>
                    <span className="text-stat-purple">{entry.vote_count} {lang === "ar" ? "تصويت" : "votes"}</span>
                  </div>
                  <div className="flex justify-center gap-2 mt-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${level.color}`}>{lang === "ar" ? level.label_ar : level.label_en}</span>
                    {entry.badge_count > 0 && <span className="text-xs px-2 py-0.5 rounded-full bg-stat-yellow/20 text-stat-yellow">🏅 {entry.badge_count}</span>}
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Full table */}
          {leaders.length > 3 && (
            <div className="bg-card rounded-xl shadow-md border border-border overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted">
                  <tr>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-foreground">#</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-foreground">{lang === "ar" ? "العضو" : "Member"}</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-foreground">{lang === "ar" ? "النقاط" : "Points"}</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-foreground">{lang === "ar" ? "المستوى" : "Level"}</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-foreground">{lang === "ar" ? "المشاريع" : "Projects"}</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-foreground">{lang === "ar" ? "التعليقات" : "Comments"}</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-foreground">{lang === "ar" ? "الشارات" : "Badges"}</th>
                  </tr>
                </thead>
                <tbody>
                  {leaders.slice(3).map((entry, idx) => {
                    const level = getLevel(entry.points);
                    return (
                      <tr key={entry.author_id} className="border-t border-border hover:bg-accent/30 transition-colors">
                        <td className="px-4 py-3">{getRankIcon(idx + 4)}</td>
                        <td className="px-4 py-3">
                          <Link to={`/profile/${entry.author_id}`} className="flex items-center gap-2 hover:text-primary transition">
                            {safeAvatarUrl(entry.avatar_url) ? <img src={safeAvatarUrl(entry.avatar_url) ?? ""} alt="" className="w-7 h-7 rounded-full object-cover" /> : <div className="w-7 h-7 bg-primary/10 rounded-full flex items-center justify-center text-xs">👤</div>}
                            <span className="font-medium text-foreground">{entry.author_name}</span>
                          </Link>
                        </td>
                        <td className="px-4 py-3 font-bold text-primary">{entry.points}</td>
                        <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full ${level.color}`}>{lang === "ar" ? level.label_ar : level.label_en}</span></td>
                        <td className="px-4 py-3 text-stat-blue">{entry.project_count}</td>
                        <td className="px-4 py-3 text-stat-green">{entry.comment_count}</td>
                        <td className="px-4 py-3">{entry.badge_count > 0 ? <span className="text-xs px-2 py-0.5 rounded-full bg-stat-yellow/20 text-stat-yellow">🏅 {entry.badge_count}</span> : "-"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default LeaderboardPage;
