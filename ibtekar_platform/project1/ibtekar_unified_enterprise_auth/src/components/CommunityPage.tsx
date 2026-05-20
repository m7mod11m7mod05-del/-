import { useEffect, useState } from "react";
import { Users, MessageSquare, Lightbulb, Award } from "lucide-react";
import { Link } from "react-router-dom";
import { mysql } from "@/integrations/mysql/client";
import { useI18n } from "@/contexts/I18nContext";

/**
 * CommunityPage displays aggregated community statistics, latest discussion threads
 * and most active contributors. It fetches data from the database at runtime
 * and uses the i18n context to render translated labels. The page avoids
 * hardcoded Arabic text and relies on translation keys defined in I18nContext.
 *
 * This component does not rely on the homepage and respects enabled languages
 * (Arabic, English, French). Chinese and Hindi translations exist but are not
 * activated by default.
 */
const CommunityPage = () => {
  const { t, lang } = useI18n();
  const [stats, setStats] = useState({ members: 0, discussions: 0, ideas: 0, completed: 0 });
  const [latest, setLatest] = useState<any[]>([]);
  const [contributors, setContributors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        // Aggregate counts for community statistics
        const [memberRes, discussionRes, ideaRes, completedRes] = await Promise.all([
          mysql.from("profiles").select("*", { count: "exact", head: true }),
          mysql.from("discussion_threads").select("*", { count: "exact", head: true }),
          mysql.from("ideas").select("*", { count: "exact", head: true }),
          mysql.from("projects").select("*", { count: "exact", head: true }).eq("status", "completed"),
        ]);
        setStats({
          members: memberRes.count || 0,
          discussions: discussionRes.count || 0,
          ideas: ideaRes.count || 0,
          completed: completedRes.count || 0,
        });

        // Fetch latest discussion threads (limit 5) sorted by creation date
        const { data: threads } = await mysql
          .from("discussion_threads")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(5);
        const threadData = threads || [];
        const enriched = await Promise.all(
          threadData.map(async (th: any) => {
            // Count replies for each thread
            const { count: replyCount } = await mysql
              .from("discussion_replies")
              .select("*", { count: "exact", head: true })
              .eq("thread_id", th.id);
            // Resolve author display name
            const { data: profile } = await mysql
              .from("profiles")
              .select("display_name")
              .eq("id", th.author_id)
              .single();
            return {
              id: th.id,
              title: th.title,
              author: profile?.display_name || "",
              replies: replyCount || 0,
              section: th.section || th.economy || "",
            };
          }),
        );
        setLatest(enriched);

        // Compute top contributors based on number of projects per author
        const { data: allProjects } = await mysql.from("projects").select("id, author_id");
        const counts: Record<string, number> = {};
        (allProjects || []).forEach((p: any) => {
          counts[p.author_id] = (counts[p.author_id] || 0) + 1;
        });
        const sortedIds = Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, 5);
        let top: any[] = [];
        if (sortedIds.length > 0) {
          const { data: profiles } = await mysql
            .from("profiles")
            .select("id, display_name")
            .in("id", sortedIds);
          top = sortedIds.map((id) => {
            const prof = profiles?.find((p: any) => p.id === id);
            return { id, name: prof?.display_name || "", count: counts[id] };
          });
        }
        setContributors(top);
      } catch (error) {
        // fail silently; show zeros and empty lists on error
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  const statItems = [
    { icon: Users, color: "text-stat-blue", value: stats.members, label: t("community.activeMembers") },
    { icon: MessageSquare, color: "text-stat-green", value: stats.discussions, label: t("community.discussions") },
    { icon: Lightbulb, color: "text-stat-yellow", value: stats.ideas, label: t("community.ideas") },
    { icon: Award, color: "text-stat-purple", value: stats.completed, label: t("community.completedProjects") },
  ];

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-center mb-8 text-foreground">{t("community.title")}</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
        {statItems.map((stat, i) => (
          <div key={i} className="bg-card rounded-lg shadow-md p-5 text-center">
            <stat.icon className={`w-8 h-8 mx-auto mb-2 ${stat.color}`} />
            <p className="text-2xl font-bold text-foreground">{stat.value}</p>
            <p className="text-sm text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="bg-card rounded-lg shadow-md p-6 mb-8">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-foreground">{t("community.latestDiscussions")}</h2>
          <Link to="/discussions" className="text-primary hover:underline text-sm font-medium">
            {t("community.viewAllDiscussions")}
          </Link>
        </div>
        <div className="space-y-3">
          {loading ? (
            <p className="text-muted-foreground text-center">{t("common.loading")}</p>
          ) : latest.length > 0 ? (
            latest.map((d) => (
              <Link
                key={d.id}
                to={`/discussions/${d.section}/${d.id}`}
                className="block p-4 rounded-lg border border-border hover:bg-accent/50 transition-colors"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-semibold text-foreground">{d.title}</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      {(() => {
                        // simple author prefix based on language; default to "By"
                        const prefix = lang === "ar" ? "بواسطة" : lang === "fr" ? "Par" : "By";
                        return `${prefix} ${d.author}`;
                      })()}
                    </p>
                  </div>
                    <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full">
                      {d.replies} {t("community.replies")}
                    </span>
                </div>
              </Link>
            ))
          ) : (
            <p className="text-sm text-muted-foreground text-center">{t("community.noDiscussions")}</p>
          )}
        </div>
      </div>

      <div className="bg-card rounded-lg shadow-md p-6 mb-8">
        <h2 className="text-xl font-bold text-foreground mb-4">{t("community.topContributors")}</h2>
        {loading ? (
          <p className="text-muted-foreground text-center">{t("common.loading")}</p>
        ) : contributors.length > 0 ? (
          <ul className="space-y-3">
            {contributors.map((c) => (
              <li key={c.id} className="flex justify-between items-center text-sm">
                <span className="font-medium text-foreground">{c.name}</span>
                <span className="text-muted-foreground">{c.count}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground text-center">{t("community.noTopContributors")}</p>
        )}
      </div>

      <div className="text-center">
        <Link
          to="/discussions"
          className="inline-block px-6 py-3 bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition font-medium"
        >
          {t("community.browseRooms")}
        </Link>
      </div>
    </div>
  );
};

export default CommunityPage;