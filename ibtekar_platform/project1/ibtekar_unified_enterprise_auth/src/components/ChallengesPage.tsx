import { useState, useEffect } from "react";
import { Trophy, Users, Calendar, Target, Award, Zap } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/contexts/I18nContext";

const ChallengesPage = () => {
  const { user, session } = useAuth();
  const { toast } = useToast();
  const { t, lang } = useI18n();
  const [challenges, setChallenges] = useState<any[]>([]);
  const [participantCounts, setParticipantCounts] = useState<Record<string, number>>({});
  const [userJoined, setUserJoined] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState<"all" | "upcoming" | "active" | "completed">("all");
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState<string | null>(null);

  useEffect(() => { fetchChallenges(); }, []);

  const fetchChallenges = async () => {
    setLoading(true);
    const { data } = await mysql.from("challenges").select("*").order("start_date", { ascending: false });
    setChallenges(data || []);
    if (data?.length) {
      const challengeIds = data.map((c) => c.id);
      const [{ data: participants }, myParticipationResult] = await Promise.all([
        mysql.from("challenge_participants").select("challenge_id").in("challenge_id", challengeIds),
        user
          ? mysql.from("challenge_participants").select("challenge_id").eq("user_id", user.id).in("challenge_id", challengeIds)
          : Promise.resolve({ data: [] as { challenge_id: string }[] }),
      ]);

      const counts: Record<string, number> = {};
      (participants || []).forEach((row: { challenge_id: string }) => {
        counts[row.challenge_id] = (counts[row.challenge_id] || 0) + 1;
      });

      const joined: Record<string, boolean> = {};
      ((myParticipationResult.data as { challenge_id: string }[] | null) || []).forEach((row) => {
        joined[row.challenge_id] = true;
      });

      setParticipantCounts(counts);
      setUserJoined(joined);
    } else {
      setParticipantCounts({});
      setUserJoined({});
    }
    setLoading(false);
  };

  const joinChallenge = async (challengeId: string) => {
    if (!user) { toast({ title: t("challenges.loginRequired"), variant: "destructive" }); return; }
    if (joiningId === challengeId) return; // prevent double-click
    setJoiningId(challengeId);
    const { error } = await mysql.from("challenge_participants").insert({ challenge_id: challengeId, user_id: user.id });
    setJoiningId(null);
    if (error) {
      if (error.code === "23505") {
        // Already joined (unique constraint) - just update UI silently
        setUserJoined((p) => ({ ...p, [challengeId]: true }));
      } else {
        toast({ title: "خطأ", description: error.message, variant: "destructive" });
      }
      return;
    }
    setUserJoined((p) => ({ ...p, [challengeId]: true }));
    setParticipantCounts((p) => ({ ...p, [challengeId]: (p[challengeId] || 0) + 1 }));
    toast({ title: t("challenges.joined") });
    // Send challenge join notification
    mysql.functions.invoke("notify-activity", {
      body: { type: "challenge_join", actor_user_id: user.id, challenge_id: challengeId },
      headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
    });
  };

  const leaveChallenge = async (challengeId: string) => {
    if (!user) return;
    await mysql.from("challenge_participants").delete().eq("challenge_id", challengeId).eq("user_id", user.id);
    setUserJoined((p) => ({ ...p, [challengeId]: false }));
    setParticipantCounts((p) => ({ ...p, [challengeId]: Math.max(0, (p[challengeId] || 0) - 1) }));
    toast({ title: t("challenges.left") });
  };

  const statusBadge = (status: string) => {
    const map: Record<string, { label: string; color: string }> = {
      upcoming: { label: t("challenges.statusUpcoming"), color: "bg-stat-blue/20 text-stat-blue" },
      active: { label: t("challenges.statusActive"), color: "bg-stat-green/20 text-stat-green" },
      completed: { label: t("challenges.statusCompleted"), color: "bg-muted text-muted-foreground" },
    };
    const s = map[status] || map.upcoming;
    return <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${s.color}`}>{s.label}</span>;
  };

  const filtered = filter === "all" ? challenges : challenges.filter((c) => c.status === filter);
  const dateLocale = lang === "ar" ? "ar-EG" : "en-US";

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-medium mb-4">
          <Trophy className="w-4 h-4" />
          {t("challenges.badge")}
        </div>
        <h1 className="text-3xl font-bold text-foreground mb-2">{t("challenges.title")}</h1>
        <p className="text-muted-foreground max-w-2xl mx-auto">{t("challenges.subtitle")}</p>
      </div>

      <div className="flex justify-center gap-2 mb-8 flex-wrap">
        {([
          { id: "all", label: t("challenges.all") },
          { id: "upcoming", label: t("challenges.upcoming") },
          { id: "active", label: t("challenges.active") },
          { id: "completed", label: t("challenges.completed") },
        ] as const).map((f) => (
          <button key={f.id} onClick={() => setFilter(f.id)} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${filter === f.id ? "bg-primary text-primary-foreground shadow-md" : "bg-card text-muted-foreground hover:bg-accent border border-border"}`}>
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-12 text-muted-foreground">{t("common.loading")}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12">
          <Target className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-muted-foreground">{t("challenges.noChallenges")}</p>
          <p className="text-xs text-muted-foreground mt-1">{t("challenges.stayTuned")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((challenge) => (
            <div key={challenge.id} className="bg-card rounded-2xl border border-border overflow-hidden hover:shadow-lg transition-shadow group">
              <div className="h-32 bg-gradient-to-br from-primary to-primary/60 p-5 flex flex-col justify-between relative overflow-hidden">
                <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -translate-y-8 translate-x-8" />
                <div className="flex items-center justify-between relative z-10">
                  {statusBadge(challenge.status)}
                  {challenge.prize && (
                    <div className="flex items-center gap-1 text-white/90 text-xs">
                      <Award className="w-3.5 h-3.5" />
                      {challenge.prize}
                    </div>
                  )}
                </div>
                <h3 className="text-lg font-bold text-white relative z-10 line-clamp-2">{challenge.title}</h3>
              </div>
              <div className="p-5">
                {challenge.description && <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{challenge.description}</p>}
                <div className="space-y-2 mb-4">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{new Date(challenge.start_date).toLocaleDateString(dateLocale)} — {new Date(challenge.end_date).toLocaleDateString(dateLocale)}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Users className="w-3.5 h-3.5" />
                    <span>{participantCounts[challenge.id] || 0} / {challenge.max_participants} {t("challenges.participant")}</span>
                  </div>
                  {challenge.sector && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Zap className="w-3.5 h-3.5" />
                      <span>{t(`sector.${challenge.sector}`) !== `sector.${challenge.sector}` ? t(`sector.${challenge.sector}`) : challenge.sector}</span>
                    </div>
                  )}
                </div>
                <div className="w-full bg-muted rounded-full h-1.5 mb-4">
                  <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.min(100, ((participantCounts[challenge.id] || 0) / (challenge.max_participants || 50)) * 100)}%` }} />
                </div>
                {challenge.status !== "completed" ? (
                  userJoined[challenge.id] ? (
                    <button onClick={() => leaveChallenge(challenge.id)} className="w-full py-2.5 rounded-lg border border-border text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors text-sm font-medium">
                      {t("challenges.leave")}
                    </button>
                  ) : (
                    <button onClick={() => joinChallenge(challenge.id)} disabled={joiningId === challenge.id} className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors text-sm font-medium disabled:opacity-60">
                      {joiningId === challenge.id ? "جاري الانضمام..." : t("challenges.join")}
                    </button>
                  )
                ) : (
                  <div className="w-full py-2.5 rounded-lg bg-muted text-center text-sm text-muted-foreground font-medium">
                    {t("challenges.ended")}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ChallengesPage;