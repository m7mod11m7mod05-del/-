import { useState, useEffect, useRef } from "react";
import type { Database } from "@/integrations/mysql/types";
import { useAuth } from "@/contexts/AuthContext";
import { safeAvatarUrl } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { User, Settings, BookOpen, Lightbulb, Shield, Save, Camera, Award, ExternalLink } from "lucide-react";
import { Navigate, Link } from "react-router-dom";
import { mysql } from "@/integrations/mysql/client";

const roleLabels: Record<string, string> = {
  researcher: "باحث", investor: "مستثمر", innovator: "مبتكر", admin: "مشرف",
};
const roleColors: Record<string, string> = {
  researcher: "bg-stat-blue/20 text-stat-blue", investor: "bg-stat-green/20 text-stat-green",
  innovator: "bg-stat-yellow/20 text-stat-yellow", admin: "bg-stat-purple/20 text-stat-purple",
};
const statusLabels: Record<string, string> = {
  idea: "فكرة", planning: "تخطيط", development: "تطوير", testing: "اختبار", completed: "مكتمل",
};
const statusColors: Record<string, string> = {
  idea: "bg-stat-yellow/20 text-stat-yellow", planning: "bg-stat-purple/20 text-stat-purple",
  development: "bg-stat-blue/20 text-stat-blue", testing: "bg-primary/10 text-primary",
  completed: "bg-stat-green/20 text-stat-green",
};

const DashboardPage = () => {
  const { user, profile, roles, updateProfile, loading } = useAuth();
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [myProjects, setMyProjects] = useState<Database["public"]["Tables"]["projects"]["Row"][]>([]);
  const [stats, setStats] = useState({ projects: 0, votes: 0, comments: 0 });
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    display_name: profile?.display_name || "",
    specialty: profile?.specialty || "",
    bio: profile?.bio || "",
  });

  useEffect(() => {
    if (profile) {
      setForm({ display_name: profile.display_name || "", specialty: profile.specialty || "", bio: profile.bio || "" });
    }
  }, [profile]);

  useEffect(() => {
    if (!user) return;
    const fetchData = async () => {
      const [{ data: projects }, { count: voteCount }, { count: commentCount }] = await Promise.all([
        mysql.from("projects").select("*").eq("author_id", user.id).order("created_at", { ascending: false }),
        mysql.from("votes").select("*", { count: "exact", head: true }).eq("user_id", user.id),
        mysql.from("comments").select("*", { count: "exact", head: true }).eq("user_id", user.id),
      ]);
      setMyProjects(projects || []);
      setStats({ projects: projects?.length || 0, votes: voteCount || 0, comments: commentCount || 0 });
    };
    fetchData();
  }, [user]);

  if (loading) return (
    <div className="container mx-auto px-4 py-8 space-y-4">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="h-16 w-full rounded-xl bg-muted animate-pulse" />
      ))}
    </div>
  );
  if (!user) return <Navigate to="/auth" replace />;

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    // Validate file type
    const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      toast({ title: "نوع الملف غير مدعوم", description: "يُسمح فقط بصور JPG، PNG، GIF، WEBP", variant: "destructive" });
      return;
    }
    // Validate file size (max 5 MB)
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "حجم الملف كبير جداً", description: "الحد الأقصى لحجم الصورة 5 ميجابايت", variant: "destructive" });
      return;
    }

    setUploading(true);
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${user.id}/avatar.${ext}`;
    await mysql.storage.from("avatars").upload(path, file, { upsert: true });
    const { data } = mysql.storage.from("avatars").getPublicUrl(path);
    await updateProfile({ avatar_url: data.publicUrl });
    setUploading(false);
    toast({ title: "تم", description: "تم تحديث الصورة الشخصية" });
  };

  const handleSave = async () => {
    const { error } = await updateProfile(form);
    if (error) {
      toast({ title: "خطأ", description: "فشل تحديث الملف الشخصي", variant: "destructive" });
    } else {
      toast({ title: "تم الحفظ", description: "تم تحديث ملفك الشخصي بنجاح" });
      setEditing(false);
    }
  };

  const badges = [];
  if (stats.projects >= 1) badges.push({ label: "مبتكر", icon: "💡", color: "bg-stat-yellow/15 text-stat-yellow" });
  if (stats.projects >= 5) badges.push({ label: "رائد", icon: "🚀", color: "bg-stat-blue/15 text-stat-blue" });
  if (stats.comments >= 10) badges.push({ label: "نقّاش", icon: "💬", color: "bg-stat-green/15 text-stat-green" });
  if (stats.votes >= 5) badges.push({ label: "مُقيّم", icon: "⭐", color: "bg-stat-purple/15 text-stat-purple" });
  const completedProjects = myProjects.filter(p => p.status === "completed");

  return (
    <div className="app-shell">
      <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-foreground mb-8">الملف الشخصي</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-card rounded-2xl shadow-md border border-border p-6">
            <div className="text-center mb-6">
              <div className="relative inline-block">
                {safeAvatarUrl(profile?.avatar_url) ? (
                  <img src={safeAvatarUrl(profile.avatar_url) ?? ""} alt="avatar" className="w-24 h-24 rounded-full object-cover border-4 border-primary/20" />
                ) : (
                  <div className="w-24 h-24 bg-primary/10 rounded-full flex items-center justify-center">
                    <User className="w-12 h-12 text-primary" />
                  </div>
                )}
                <button
                  onClick={() => fileRef.current?.click()}
                  className="absolute bottom-0 left-0 w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center shadow-md hover:bg-primary/90 transition"
                  disabled={uploading}
                >
                  <Camera className="w-4 h-4" />
                </button>
                <input ref={fileRef} type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
              </div>
              <h2 className="text-xl font-bold text-foreground mt-3">{profile?.display_name || user.email}</h2>
              <p className="text-sm text-muted-foreground mt-1">{user.email}</p>
              <div className="flex flex-wrap justify-center gap-2 mt-3">
                {roles.map((r, i) => (
                  <span key={i} className={`text-xs px-3 py-1 rounded-full font-medium ${roleColors[r.role] || "bg-muted text-muted-foreground"}`}>
                    {roleLabels[r.role] || r.role}
                  </span>
                ))}
              </div>
            </div>
            {profile?.specialty && <p className="text-sm text-muted-foreground text-center mb-2"><strong>التخصص:</strong> {profile.specialty}</p>}
            {profile?.bio && <p className="text-sm text-muted-foreground text-center">{profile.bio}</p>}
            <Button variant="outline" className="w-full mt-4 gap-2" onClick={() => { setEditing(!editing); }}>
              <Settings className="w-4 h-4" />
              {editing ? "إلغاء التعديل" : "تعديل الملف الشخصي"}
            </Button>
          </div>

          {/* Badges */}
          {badges.length > 0 && (
            <div className="bg-card rounded-2xl shadow-md border border-border p-5">
              <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2"><Award className="w-4 h-4 text-primary" /> الشارات</h3>
              <div className="flex flex-wrap gap-2">
                {badges.map((b, i) => (
                  <span key={i} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${b.color}`}>
                    {b.icon} {b.label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {editing ? (
            <div className="bg-card rounded-2xl shadow-md border border-border p-6">
              <h3 className="text-lg font-bold text-foreground mb-4">تعديل الملف الشخصي</h3>
              <div className="space-y-4">
                <div><Label>الاسم</Label><Input value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} dir="rtl" /></div>
                <div><Label>التخصص</Label><Input value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} dir="rtl" placeholder="مثال: هندسة برمجيات" /></div>
                <div>
                  <Label>نبذة عنك</Label>
                  <textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground min-h-[100px]" dir="rtl" placeholder="اكتب نبذة مختصرة عنك..." />
                </div>
                <Button onClick={handleSave} className="gap-2"><Save className="w-4 h-4" />حفظ التغييرات</Button>
              </div>
            </div>
          ) : (
            <>
              {/* Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-card rounded-xl shadow-md border border-border p-5 text-center">
                  <BookOpen className="w-8 h-8 text-primary mx-auto mb-2" />
                  <p className="text-2xl font-bold text-foreground">{stats.projects}</p>
                  <p className="text-sm text-muted-foreground">مشروعاتي</p>
                </div>
                <div className="bg-card rounded-xl shadow-md border border-border p-5 text-center">
                  <Lightbulb className="w-8 h-8 text-stat-yellow mx-auto mb-2" />
                  <p className="text-2xl font-bold text-foreground">{stats.votes}</p>
                  <p className="text-sm text-muted-foreground">تصويتاتي</p>
                </div>
                <div className="bg-card rounded-xl shadow-md border border-border p-5 text-center">
                  <Shield className="w-8 h-8 text-stat-green mx-auto mb-2" />
                  <p className="text-2xl font-bold text-foreground">{stats.comments}</p>
                  <p className="text-sm text-muted-foreground">تعليقاتي</p>
                </div>
              </div>

              {/* Certificates for completed projects */}
              {completedProjects.length > 0 && (
                <div className="bg-card rounded-2xl shadow-md border border-border p-6">
                  <h3 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">🎓 شهادات الإنجاز</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {completedProjects.map((p) => (
                      <div key={p.id} className="border-2 border-primary/20 rounded-xl p-4 bg-gradient-to-br from-primary/5 to-transparent">
                        <p className="font-bold text-foreground text-sm">{p.title}</p>
                        <p className="text-xs text-muted-foreground mt-1">مكتمل في {new Date(p.updated_at).toLocaleDateString("ar-SA")}</p>
                        <div className="mt-2 text-[10px] text-primary font-medium">🏅 شهادة إنجاز رقمية</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* My Projects */}
              <div className="bg-card rounded-2xl shadow-md border border-border p-6">
                <h3 className="text-lg font-bold text-foreground mb-4">مشروعاتي</h3>
                {myProjects.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <p>لا توجد مشروعات بعد</p>
                    <p className="text-sm mt-2">ابدأ بإضافة مشروعك الأول من صفحة المشروعات!</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {myProjects.map((p) => (
                      <Link key={p.id} to={`/project/${p.id}`} className="flex items-center justify-between p-3 rounded-xl border border-border hover:bg-accent/50 transition-all group">
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-foreground text-sm group-hover:text-primary transition-colors truncate">{p.title}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{new Date(p.created_at).toLocaleDateString("ar-SA")}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-[10px] px-2.5 py-1 rounded-full font-medium ${statusColors[p.status]}`}>{statusLabels[p.status]}</span>
                          <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      </div>
    </div>
  );
};

export default DashboardPage;
