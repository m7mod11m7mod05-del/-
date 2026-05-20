import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { Award, Star, TrendingUp, Briefcase, MessageSquare, Heart, Users, Calendar, Edit2, Camera } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { sanitizeMultilineText, sanitizeText, safeAvatarUrl } from "@/lib/validation";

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

const getNextLevel = (points: number) => {
  for (const l of levelThresholds) {
    if (points < l.min) return l;
  }
  return null;
};

const UserProfilePage = () => {
  const { userId } = useParams();
  const { user } = useAuth();
  const { lang, t } = useI18n();
  const isOwn = user?.id === userId;

  const [profile, setProfile] = useState<any>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [badges, setBadges] = useState<any[]>([]);
  const [allBadges, setAllBadges] = useState<any[]>([]);
  const [stats, setStats] = useState({ projects: 0, comments: 0, votes: 0, follows: 0, points: 0 });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ display_name: "", bio: "", specialty: "" });

  useEffect(() => {
    if (!userId) return;
    const load = async () => {
      setLoading(true);
      const [profileRes, projectsRes, badgesRes, allBadgesRes, commentsRes, votesRes, followsRes] = await Promise.all([
        mysql.from("profiles").select("*").eq("user_id", userId).single(),
        mysql.from("projects").select("id, title, sector, economy, status, created_at").eq("author_id", userId).order("created_at", { ascending: false }),
        mysql.from("user_badges").select("*, badges(*)").eq("user_id", userId),
        mysql.from("badges").select("*"),
        mysql.from("comments").select("id").eq("user_id", userId),
        mysql.from("votes").select("id").eq("user_id", userId),
        mysql.from("follows").select("id").eq("follower_id", userId),
      ]);

      setProfile(profileRes.data);
      setProjects(projectsRes.data || []);
      setBadges(badgesRes.data || []);
      setAllBadges(allBadgesRes.data || []);

      const pc = projectsRes.data?.length || 0;
      const cc = commentsRes.data?.length || 0;
      const vc = votesRes.data?.length || 0;
      const fc = followsRes.data?.length || 0;
      const bp = (badgesRes.data || []).reduce((sum: number, ub: any) => sum + (ub.badges?.points_reward || 0), 0);
      const totalPoints = pc * 10 + cc * 3 + vc * 2 + fc * 1 + bp;

      setStats({ projects: pc, comments: cc, votes: vc, follows: fc, points: totalPoints });
      if (profileRes.data) {
        setEditForm({ display_name: profileRes.data.display_name || "", bio: profileRes.data.bio || "", specialty: profileRes.data.specialty || "" });
      }
      setLoading(false);
    };
    load();
  }, [userId]);

  const handleSave = async () => {
    if (!user) return;
    const payload = {
      display_name: sanitizeText(editForm.display_name || "", 80) || null,
      specialty: sanitizeText(editForm.specialty || "", 120) || null,
      bio: sanitizeMultilineText(editForm.bio || "", 600) || null,
    };
    const { error } = await mysql.from("profiles").update(payload).eq("user_id", user.id);
    if (error) { toast({ title: "خطأ", description: error.message, variant: "destructive" }); return; }
    setProfile({ ...profile, ...editForm });
    setEditing(false);
    toast({ title: lang === "ar" ? "تم التحديث" : "Updated" });
  };

  const level = getLevel(stats.points);
  const nextLevel = getNextLevel(stats.points);
  const progress = nextLevel ? ((stats.points - level.min) / (nextLevel.min - level.min)) * 100 : 100;
  const earnedKeys = new Set(badges.map((b: any) => b.badges?.key));

  if (loading) return <div className="container mx-auto px-4 py-12 text-center text-muted-foreground">{t("common.loading")}</div>;
  if (!profile) return <div className="container mx-auto px-4 py-12 text-center text-muted-foreground">{t("common.noData")}</div>;

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
        <div className="h-32 bg-gradient-to-l from-primary/30 via-primary/10 to-accent/30" />
        <div className="px-6 pb-6 -mt-12">
          <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4">
            <div className="relative">
              {profile.avatar_url ? (
                <img src={safeAvatarUrl(profile.avatar_url) ?? ""} alt="" className="w-24 h-24 rounded-full border-4 border-background object-cover shadow-md" />
              ) : (
                <div className="w-24 h-24 rounded-full border-4 border-background bg-primary/10 flex items-center justify-center text-4xl shadow-md">👤</div>
              )}
              {isOwn && <button className="absolute bottom-0 right-0 bg-primary text-primary-foreground rounded-full p-1.5 shadow"><Camera className="w-3.5 h-3.5" /></button>}
            </div>
            <div className="flex-1">
              {editing ? (
                <div className="space-y-2">
                  <input value={editForm.display_name} onChange={e => setEditForm({ ...editForm, display_name: e.target.value })} className="text-xl font-bold bg-background border border-border rounded-lg px-3 py-1 text-foreground w-full" />
                  <input value={editForm.specialty} onChange={e => setEditForm({ ...editForm, specialty: e.target.value })} placeholder={lang === "ar" ? "التخصص" : "Specialty"} className="bg-background border border-border rounded-lg px-3 py-1 text-foreground text-sm w-full" />
                  <textarea value={editForm.bio} onChange={e => setEditForm({ ...editForm, bio: e.target.value })} placeholder={lang === "ar" ? "نبذة عنك" : "About you"} className="bg-background border border-border rounded-lg px-3 py-1 text-foreground text-sm w-full" rows={2} />
                  <div className="flex gap-2">
                    <button onClick={handleSave} className="px-4 py-1.5 bg-primary text-primary-foreground rounded-lg text-sm">{t("common.save")}</button>
                    <button onClick={() => setEditing(false)} className="px-4 py-1.5 bg-muted text-muted-foreground rounded-lg text-sm">{t("common.cancel")}</button>
                  </div>
                </div>
              ) : (
                <>
                  <h1 className="text-2xl font-bold text-foreground">{profile.display_name}</h1>
                  {profile.specialty && <p className="text-sm text-primary font-medium">{profile.specialty}</p>}
                  {profile.bio && <p className="text-sm text-muted-foreground mt-1">{profile.bio}</p>}
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${level.color}`}>
                {lang === "ar" ? level.label_ar : level.label_en}
              </span>
              {isOwn && !editing && <button onClick={() => setEditing(true)} className="p-2 hover:bg-accent rounded-lg transition"><Edit2 className="w-4 h-4 text-muted-foreground" /></button>}
            </div>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { icon: Star, value: stats.points, label: lang === "ar" ? "نقطة" : "Points", color: "text-stat-yellow" },
          { icon: Briefcase, value: stats.projects, label: lang === "ar" ? "مشروع" : "Projects", color: "text-stat-blue" },
          { icon: MessageSquare, value: stats.comments, label: lang === "ar" ? "تعليق" : "Comments", color: "text-stat-green" },
          { icon: Heart, value: stats.votes, label: lang === "ar" ? "تصويت" : "Votes", color: "text-stat-purple" },
          { icon: Users, value: stats.follows, label: lang === "ar" ? "متابعة" : "Follows", color: "text-primary" },
        ].map((s, i) => (
          <div key={i} className="bg-card rounded-xl border border-border p-4 text-center">
            <s.icon className={`w-5 h-5 mx-auto mb-1 ${s.color}`} />
            <p className="text-2xl font-bold text-foreground">{s.value}</p>
            <p className="text-xs text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Progress bar */}
      <div className="bg-card rounded-xl border border-border p-4">
        <div className="flex justify-between text-sm mb-2">
          <span className="text-foreground font-medium"><TrendingUp className="w-4 h-4 inline mr-1" />{lang === "ar" ? "التقدم للمستوى التالي" : "Progress to Next Level"}</span>
          <span className="text-muted-foreground">{stats.points} / {nextLevel?.min || stats.points}</span>
        </div>
        <div className="w-full bg-muted rounded-full h-3">
          <div className="bg-primary h-3 rounded-full transition-all" style={{ width: `${Math.min(progress, 100)}%` }} />
        </div>
        {nextLevel && <p className="text-xs text-muted-foreground mt-1">{lang === "ar" ? `${nextLevel.min - stats.points} نقطة للوصول لمستوى ${nextLevel.label_ar}` : `${nextLevel.min - stats.points} points to ${nextLevel.label_en}`}</p>}
      </div>

      {/* Badges */}
      <div className="bg-card rounded-2xl border border-border p-6">
        <h2 className="text-xl font-bold text-foreground mb-4 flex items-center gap-2"><Award className="w-5 h-5 text-primary" />{lang === "ar" ? "الشارات والإنجازات" : "Badges & Achievements"}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {allBadges.map((badge: any) => {
            const earned = earnedKeys.has(badge.key);
            return (
              <div key={badge.id} className={`rounded-xl border p-3 text-center transition ${earned ? "border-primary/30 bg-primary/5" : "border-border opacity-40 grayscale"}`}>
                <span className="text-3xl">{badge.icon}</span>
                <p className="text-sm font-bold text-foreground mt-1">{lang === "ar" ? badge.name_ar : badge.name_en}</p>
                <p className="text-xs text-muted-foreground">{lang === "ar" ? badge.description_ar : badge.description_en}</p>
                {earned && <span className="text-[10px] text-primary font-medium">✓ {lang === "ar" ? "مكتسبة" : "Earned"}</span>}
                <p className="text-[10px] text-stat-yellow mt-0.5">+{badge.points_reward} {lang === "ar" ? "نقطة" : "pts"}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Projects portfolio */}
      <div className="bg-card rounded-2xl border border-border p-6">
        <h2 className="text-xl font-bold text-foreground mb-4 flex items-center gap-2"><Briefcase className="w-5 h-5 text-primary" />{lang === "ar" ? "المشاريع" : "Projects"} ({projects.length})</h2>
        {projects.length === 0 ? (
          <p className="text-muted-foreground text-center py-6">{lang === "ar" ? "لا توجد مشاريع بعد" : "No projects yet"}</p>
        ) : (
          <div className="space-y-2">
            {projects.map((p: any) => (
              <Link key={p.id} to={`/project/${p.id}`} className="flex items-center gap-3 p-3 rounded-xl border border-border hover:bg-accent/30 transition">
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-foreground text-sm truncate">{p.title}</h3>
                  <p className="text-xs text-muted-foreground flex items-center gap-2">
                    <Calendar className="w-3 h-3" />
                    {new Date(p.created_at).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US")}
                  </p>
                </div>
                <span className="text-[10px] px-2 py-1 rounded-full bg-primary/10 text-primary">{p.status}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default UserProfilePage;
