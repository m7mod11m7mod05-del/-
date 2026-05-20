import { useState, useEffect } from "react";
import type { Database } from "@/integrations/mysql/types";
import AdminAiSettings from "@/components/admin/AdminAiSettings";
import AdminFeatureControls from "@/components/admin/AdminFeatureControls";
import GrowthOperationsDashboard from "@/components/growth/GrowthOperationsDashboard";
import { sanitizeText, safeAvatarUrl } from "@/lib/validation";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { Navigate } from "react-router-dom";
import { mysql } from "@/integrations/mysql/client";
import { useToast } from "@/hooks/use-toast";
import DeleteConfirmDialog from "@/components/DeleteConfirmDialog";
import {
  Shield, Users, FolderOpen, MessageSquare, ThumbsUp,
  Trash2, Search, Eye, Target
} from "lucide-react";
import { Link } from "react-router-dom";

const statusLabels: Record<string, string> = {
  idea: "فكرة", planning: "تخطيط", development: "تطوير", testing: "اختبار", completed: "مكتمل",
};
const roleLabels: Record<string, string> = {
  researcher: "باحث", investor: "مستثمر", innovator: "مبتكر", admin: "مشرف",
};

type SectorAdmin = Database["public"]["Tables"]["sector_admins"]["Row"] & {
  profiles?: { display_name: string | null } | null;
};
type ProjectRow  = Database["public"]["Tables"]["projects"]["Row"];
type ProfileRow  = Database["public"]["Tables"]["profiles"]["Row"];
type UserRoleRow = Database["public"]["Tables"]["user_roles"]["Row"];

const AdminPage = () => {
  const { user, roles, loading: authLoading } = useAuth();
  const { t, lang } = useI18n();
  const { toast } = useToast();
  const [tab, setTab] = useState<"stats" | "projects" | "users" | "sector-admins" | "features" | "growth" | "ai">("stats");
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [sectorAdmins, setSectorAdmins] = useState<SectorAdmin[]>([]);
  const [users, setUsers] = useState<ProfileRow[]>([]);
  const [userRoles, setUserRoles] = useState<UserRoleRow[]>([]);
  const [stats, setStats] = useState({ projects: 0, users: 0, comments: 0, votes: 0 });
  const [loading, setLoading] = useState(true);
  const [projectSearch, setProjectSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [newSAUserId, setNewSAUserId] = useState("");
  const [newSAEconomy, setNewSAEconomy] = useState("");
  const [newSASector, setNewSASector] = useState("");

  const isAdmin = roles.some((r) => r.role === "admin");

  useEffect(() => {
    if (!isAdmin || !user) return;
    const fetchAll = async () => {
      setLoading(true);
      const [
        { data: proj },
        { data: profs },
        { data: uRoles },
        { count: commentCount },
        { count: voteCount },
        { data: sAdmins },
      ] = await Promise.all([
        mysql.from("projects").select("*").order("created_at", { ascending: false }).limit(500),
        mysql.from("profiles").select("*").order("created_at", { ascending: false }).limit(500),
        mysql.from("user_roles").select("*").limit(500),
        mysql.from("comments").select("*", { count: "exact", head: true }),
        mysql.from("votes").select("*", { count: "exact", head: true }),
        mysql.from("sector_admins").select("*, profiles:user_id(display_name)"),
      ]);
      setProjects(proj || []);
      setUsers(profs || []);
      setUserRoles(uRoles || []);
      setSectorAdmins(sAdmins || []);
      setStats({
        projects: proj?.length || 0,
        users: profs?.length || 0,
        comments: commentCount || 0,
        votes: voteCount || 0,
      });
      setLoading(false);
    };
    fetchAll();
  }, [isAdmin, user]);

  if (authLoading) return (
    <div className="container mx-auto px-4 py-8 space-y-4">
      {[...Array(3)].map((_, i) => (
        <div key={i} className="h-20 w-full rounded-xl bg-muted animate-pulse" />
      ))}
    </div>
  );
  if (!user) return <Navigate to="/auth" replace />;
  if (!isAdmin) {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <Shield className="w-16 h-16 text-destructive mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-foreground mb-2">{t("admin.noAccess")}</h1>
        <p className="text-muted-foreground">هذه الصفحة متاحة فقط للمسؤولين</p>
      </div>
    );
  }

  const handleDeleteProject = async (id: string) => {
    setDeleting(true);

    const { error: rpcError } = await mysql.rpc("admin_delete_project", {
      p_project_id: id,
    });

    const finalError = rpcError
      ? (await (async () => {
          await mysql.from("votes").delete().eq("project_id", id);
          await mysql.from("comments").delete().eq("project_id", id);
          const { error } = await mysql.from("projects").delete().eq("id", id);
          return error;
        })())
      : null;

    setDeleting(false);
    setDeleteTarget(null);
    if (finalError) {
      toast({ title: "خطأ", description: "فشل في حذف المشروع. تأكد من صلاحياتك.", variant: "destructive" });
    } else {
      setProjects((prev) => prev.filter((p) => p.id !== id));
      setStats((s) => ({ ...s, projects: Math.max(0, s.projects - 1) }));
      toast({ title: "تم", description: "تم حذف المشروع" });
    }
  };

  const handleChangeRole = async (userId: string, newRole: string) => {
    const sanitizedRole = sanitizeText(newRole, 30) as Database["public"]["Enums"]["app_role"];
    const currentRoles = userRoles.filter((r) => r.user_id === userId);

    const rolesToRemove = currentRoles.filter((r) => r.role !== sanitizedRole);
    if (rolesToRemove.length) {
      const { error: deleteError } = await mysql
        .from("user_roles")
        .delete()
        .eq("user_id", userId)
        .in("role", rolesToRemove.map((r) => r.role));
      if (deleteError) {
        toast({ title: "خطأ", description: deleteError.message, variant: "destructive" });
        return;
      }
    }

    if (!currentRoles.some((r) => r.role === sanitizedRole)) {
      const { error: insertError } = await mysql
        .from("user_roles")
        .insert({ user_id: userId, role: sanitizedRole });
      if (insertError) {
        toast({ title: "خطأ", description: insertError.message, variant: "destructive" });
        return;
      }
    }

    setUserRoles((prev) => {
      const remaining = prev.filter((r) => r.user_id !== userId);
      return [...remaining, { user_id: userId, role: sanitizedRole }];
    });
    toast({ title: "تم", description: "تم تحديث الدور" });
  };

  const getUserRole = (userId: string) => userRoles.find((r) => r.user_id === userId)?.role || "innovator";

  const filteredProjects = projects.filter((p) =>
    p.title?.toLowerCase().includes(projectSearch.toLowerCase())
  );
  const filteredUsers = users.filter((u) =>
    (u.display_name || "").toLowerCase().includes(userSearch.toLowerCase())
  );

  const economyOptions = ["community", "collaborative", "knowledge", "sustainable", "digital"];
  const sectorOptions = ["education", "agriculture", "environment", "medical", "science", "industry", "energy", "urban", "applications"];

  const assignSectorAdmin = async () => {
    if (!newSAUserId || !newSAEconomy || !newSASector) return;
    const { error } = await mysql.from("sector_admins").insert({
      user_id: sanitizeText(newSAUserId, 80),
      economy: sanitizeText(newSAEconomy, 40),
      sector: sanitizeText(newSASector, 40),
      assigned_by: user!.id,
    });
    if (!error) {
      toast({ title: "تم التعيين بنجاح" });
      const { data } = await mysql.from("sector_admins").select("*, profiles:user_id(display_name)");
      setSectorAdmins((data as SectorAdmin[]) || []);
      setNewSAUserId("");
    } else {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    }
  };

  const removeSectorAdmin = async (id: string) => {
    await mysql.from("sector_admins").delete().eq("id", id);
    setSectorAdmins(prev => prev.filter(a => a.id !== id));
    toast({ title: "تم إزالة المدير" });
  };

  const tabs = [
    { key: "stats" as const, label: t("admin.stats"), icon: Shield },
    { key: "projects" as const, label: t("admin.projects"), icon: FolderOpen },
    { key: "users" as const, label: t("admin.users"), icon: Users },
    { key: "sector-admins" as const, label: "مدراء القطاعات", icon: Shield },
    { key: "features" as const, label: "الميزات", icon: Shield },
    { key: "growth" as const, label: "النمو والصفقات", icon: Target },
    { key: "ai" as const, label: lang === "ar" ? "نموذج AI" : "AI Model", icon: Shield },
  ];

  return (
    <div className="app-shell">
      <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-foreground mb-6 flex items-center gap-3">
        <Shield className="w-8 h-8 text-primary" />
        {t("admin.title")}
      </h1>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-border pb-2">
        {tabs.map((tb) => (
          <button
            key={tb.key}
            onClick={() => setTab(tb.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-t-lg text-sm font-medium transition-colors ${
              tab === tb.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"
            }`}
          >
            <tb.icon className="w-4 h-4" />
            {tb.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-20 bg-card rounded-xl animate-pulse border border-border" />)}
        </div>
      ) : (
        <>
          {/* Stats Tab */}
          {tab === "stats" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: t("admin.totalProjects"), value: stats.projects, icon: FolderOpen, color: "text-primary" },
                { label: t("admin.totalUsers"), value: stats.users, icon: Users, color: "text-stat-blue" },
                { label: t("admin.totalComments"), value: stats.comments, icon: MessageSquare, color: "text-stat-green" },
                { label: t("admin.totalVotes"), value: stats.votes, icon: ThumbsUp, color: "text-stat-yellow" },
              ].map((s, i) => (
                <div key={i} className="bg-card rounded-2xl shadow-md border border-border p-6 text-center">
                  <s.icon className={`w-8 h-8 mx-auto mb-2 ${s.color}`} />
                  <p className="text-3xl font-bold text-foreground">{s.value}</p>
                  <p className="text-sm text-muted-foreground mt-1">{s.label}</p>
                </div>
              ))}
            </div>
          )}

          {/* Projects Tab */}
          {tab === "projects" && (
            <div className="bg-card rounded-2xl shadow-md border border-border overflow-hidden">
              <div className="p-4 border-b border-border">
                <div className="relative">
                  <Search className="absolute right-3 top-2.5 w-4 h-4 text-muted-foreground" />
                  <input
                    value={projectSearch}
                    onChange={(e) => setProjectSearch(e.target.value)}
                    placeholder="بحث في المشاريع..."
                    className="w-full pr-10 pl-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="px-4 py-3 text-right font-semibold text-foreground">العنوان</th>
                      <th className="px-4 py-3 text-right font-semibold text-foreground">المؤلف</th>
                      <th className="px-4 py-3 text-right font-semibold text-foreground">الحالة</th>
                      <th className="px-4 py-3 text-right font-semibold text-foreground">التاريخ</th>
                      <th className="px-4 py-3 text-right font-semibold text-foreground">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProjects.map((p) => (
                      <tr key={p.id} className="border-t border-border hover:bg-accent/30 transition-colors">
                        <td className="px-4 py-3 font-medium text-foreground max-w-[200px] truncate">{p.title}</td>
                        <td className="px-4 py-3 text-muted-foreground">{p.author_name || "مجهول"}</td>
                        <td className="px-4 py-3">
                          <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">{statusLabels[p.status] || p.status}</span>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground text-xs">{new Date(p.created_at).toLocaleDateString("ar-SA")}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Link to={`/project/${p.id}`} className="p-1.5 rounded hover:bg-accent transition text-primary" title="عرض">
                              <Eye className="w-4 h-4" />
                            </Link>
                            <button onClick={() => setDeleteTarget(p.id)} className="p-1.5 rounded hover:bg-destructive/10 transition text-destructive" title="حذف">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {filteredProjects.length === 0 && (
                <p className="text-center py-8 text-muted-foreground">{t("common.noData")}</p>
              )}
            </div>
          )}

          {/* Users Tab */}
          {tab === "users" && (
            <div className="bg-card rounded-2xl shadow-md border border-border overflow-hidden">
              <div className="p-4 border-b border-border">
                <div className="relative">
                  <Search className="absolute right-3 top-2.5 w-4 h-4 text-muted-foreground" />
                  <input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="بحث في المستخدمين..."
                    className="w-full pr-10 pl-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="px-4 py-3 text-right font-semibold text-foreground">المستخدم</th>
                      <th className="px-4 py-3 text-right font-semibold text-foreground">التخصص</th>
                      <th className="px-4 py-3 text-right font-semibold text-foreground">الدور</th>
                      <th className="px-4 py-3 text-right font-semibold text-foreground">تاريخ الانضمام</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => (
                      <tr key={u.id} className="border-t border-border hover:bg-accent/30 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            {u.avatar_url ? (
                              <img src={safeAvatarUrl(u.avatar_url) ?? ""} alt="" className="w-8 h-8 rounded-full object-cover" />
                            ) : (
                              <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center text-xs">👤</div>
                            )}
                            <span className="font-medium text-foreground">{u.display_name || "بدون اسم"}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{u.specialty || "-"}</td>
                        <td className="px-4 py-3">
                          <select
                            value={getUserRole(u.user_id)}
                            onChange={(e) => handleChangeRole(u.user_id, e.target.value)}
                            className="px-2 py-1 border border-border rounded bg-background text-foreground text-xs"
                          >
                            <option value="innovator">مبتكر</option>
                            <option value="researcher">باحث</option>
                            <option value="investor">مستثمر</option>
                            <option value="admin">مشرف</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground text-xs">{new Date(u.created_at).toLocaleDateString("ar-SA")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {filteredUsers.length === 0 && (
                <p className="text-center py-8 text-muted-foreground">{t("common.noData")}</p>
              )}
            </div>
          )}

          {/* Sector Admins Tab */}
          {tab === "sector-admins" && (
            <div className="space-y-6">
              {/* Assign form */}
              <div className="bg-card rounded-2xl shadow-md border border-border p-6">
                <h3 className="text-lg font-bold text-foreground mb-4">تعيين مدير قطاع جديد</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <select value={newSAUserId} onChange={(e) => setNewSAUserId(e.target.value)} className="px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm">
                    <option value="">اختر المستخدم</option>
                    {users.map((u) => (
                      <option key={u.user_id} value={u.user_id}>{u.display_name || u.user_id}</option>
                    ))}
                  </select>
                  <select value={newSAEconomy} onChange={(e) => setNewSAEconomy(e.target.value)} className="px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm">
                    <option value="">نوع الاقتصاد</option>
                    {economyOptions.map((e) => <option key={e} value={e}>{e}</option>)}
                  </select>
                  <select value={newSASector} onChange={(e) => setNewSASector(e.target.value)} className="px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm">
                    <option value="">القطاع</option>
                    {sectorOptions.map((s) => <option key={s} value={s}>{t(`sector.${s}`)}</option>)}
                  </select>
                  <button onClick={assignSectorAdmin} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90">تعيين</button>
                </div>
              </div>

              {/* Current sector admins */}
              <div className="bg-card rounded-2xl shadow-md border border-border overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted">
                      <tr>
                        <th className="px-4 py-3 text-right font-semibold text-foreground">المستخدم</th>
                        <th className="px-4 py-3 text-right font-semibold text-foreground">الاقتصاد</th>
                        <th className="px-4 py-3 text-right font-semibold text-foreground">القطاع</th>
                        <th className="px-4 py-3 text-right font-semibold text-foreground">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sectorAdmins.map((sa: any) => (
                        <tr key={sa.id} className="border-t border-border">
                          <td className="px-4 py-3 text-foreground">{sa.profiles?.display_name || sa.user_id}</td>
                          <td className="px-4 py-3 text-muted-foreground">{sa.economy}</td>
                          <td className="px-4 py-3 text-muted-foreground">{t(`sector.${sa.sector}`)}</td>
                          <td className="px-4 py-3">
                            <button onClick={() => removeSectorAdmin(sa.id)} className="p-1.5 rounded hover:bg-destructive/10 text-destructive">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {sectorAdmins.length === 0 && (
                  <p className="text-center py-8 text-muted-foreground">لا يوجد مدراء قطاعات بعد</p>
                )}
              </div>
            </div>
          )}

          {/* Feature Controls Tab */}
          {tab === "features" && (
            <AdminFeatureControls />
          )}

          {/* Growth Operations Tab */}
          {tab === "growth" && (
            <GrowthOperationsDashboard />
          )}

          {/* AI Settings Tab */}
          {tab === "ai" && (
            <AdminAiSettings />
          )}
        </>
      )}
      <DeleteConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && handleDeleteProject(deleteTarget)}
        loading={deleting}
      />
      </div>
    </div>
  );
};

export default AdminPage;
