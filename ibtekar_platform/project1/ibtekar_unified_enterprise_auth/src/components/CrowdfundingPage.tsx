import { useState, useEffect } from "react";
import type { Database } from "@/integrations/mysql/types";
import { Coins, TrendingUp, Users, Plus, Heart, Target } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { isFutureDate, parsePositiveAmount, sanitizeMultilineText, sanitizeText } from "@/lib/validation";

const CrowdfundingPage = () => {
  const { user, profile } = useAuth();
  const { t, lang } = useI18n();
  const { toast } = useToast();
  type Campaign = Database["public"]["Tables"]["crowdfunding_campaigns"]["Row"];
  type Project = Pick<Database["public"]["Tables"]["projects"]["Row"], "id" | "title">;
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [pledgeDialog, setPledgeDialog] = useState<string | null>(null);
  const [pledgeAmount, setPledgeAmount] = useState("");
  const [pledgeMsg, setPledgeMsg] = useState("");
  const [form, setForm] = useState({ project_id: "", title: "", description: "", goal_amount: "", end_date: "" });

  useEffect(() => {
    fetchCampaigns();
    fetchProjects();
    const channel = mysql.channel("cf-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "crowdfunding_campaigns" }, () => fetchCampaigns())
      .on("postgres_changes", { event: "*", schema: "public", table: "crowdfunding_pledges" }, () => fetchCampaigns())
      .subscribe();
    return () => { mysql.removeChannel(channel); };
  }, []);

  const fetchCampaigns = async () => {
    const { data } = await mysql.from("crowdfunding_campaigns").select("*").order("created_at", { ascending: false });
    setCampaigns(data || []);
    setLoading(false);
  };

  const fetchProjects = async () => {
    if (!user) return;
    const { data } = await mysql.from("projects").select("id, title").eq("author_id", user.id);
    setProjects(data || []);
  };

  const createCampaign = async () => {
    if (!user || !form.title || !form.goal_amount || !form.end_date || !form.project_id) return;
    const title = sanitizeText(form.title, 160);
    const description = sanitizeMultilineText(form.description, 1000);
    const goalAmount = parsePositiveAmount(form.goal_amount, { min: 1, max: 10000000 });
    if (!title || !goalAmount || !isFutureDate(form.end_date)) {
      toast({ title: "خطأ", description: lang === "ar" ? "تحقق من عنوان الحملة والمبلغ والتاريخ" : "Check title, amount, and date", variant: "destructive" });
      return;
    }
    const { error } = await mysql.from("crowdfunding_campaigns").insert({
      project_id: form.project_id,
      creator_id: user.id,
      title,
      description: description || null,
      goal_amount: goalAmount,
      end_date: form.end_date,
    });
    if (error) { toast({ title: "خطأ", description: error.message, variant: "destructive" }); return; }
    toast({ title: "تم", description: lang === "ar" ? "تم إنشاء حملة التمويل" : "Campaign created" });
    setShowCreate(false);
    setForm({ project_id: "", title: "", description: "", goal_amount: "", end_date: "" });
  };

  const submitPledge = async () => {
    if (!user || !pledgeDialog || !pledgeAmount) return;
    const amount = parsePositiveAmount(pledgeAmount, { min: 1, max: 1000000 });
    if (!amount) {
      toast({ title: "خطأ", description: lang === "ar" ? "أدخل مبلغًا صالحًا" : "Enter a valid amount", variant: "destructive" });
      return;
    }
    const { error } = await mysql.from("crowdfunding_pledges").insert({
      campaign_id: pledgeDialog,
      backer_id: user.id,
      backer_name: profile?.display_name || user.email || null,
      amount,
      message: sanitizeMultilineText(pledgeMsg, 300) || null,
    });
    if (error) { toast({ title: "خطأ", description: error.message, variant: "destructive" }); return; }
    // Use a DB-level atomic increment instead of client-side read-modify-write
    // to prevent race conditions and double-pledge exploits.
    await mysql.rpc("increment_campaign_amount", {
      p_campaign_id: pledgeDialog,
      p_amount: amount,
    });
    toast({ title: "شكراً!", description: lang === "ar" ? "تم تسجيل دعمك بنجاح" : "Your pledge was recorded" });
    setPledgeDialog(null);
    setPledgeAmount("");
    setPledgeMsg("");
  };

  const getProgress = (c: any) => {
    const goal = parseFloat(c.goal_amount) || 1;
    return Math.min(100, Math.round((parseFloat(c.current_amount || 0) / goal) * 100));
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-medium mb-4">
          <Coins className="w-4 h-4" />
          {lang === "ar" ? "التمويل الجماعي" : "Crowdfunding"}
        </div>
        <h1 className="text-3xl font-bold text-foreground mb-2">{lang === "ar" ? "موّل المشاريع الواعدة" : "Fund Promising Projects"}</h1>
        <p className="text-muted-foreground">{lang === "ar" ? "ادعم الأفكار المبتكرة وحوّلها إلى واقع" : "Support innovative ideas and turn them into reality"}</p>
      </div>

      {user && (
        <div className="flex justify-center mb-8">
          <Dialog open={showCreate} onOpenChange={setShowCreate}>
            <DialogTrigger asChild>
              <Button className="gap-2"><Plus className="w-4 h-4" />{lang === "ar" ? "إنشاء حملة تمويل" : "Create Campaign"}</Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>{lang === "ar" ? "حملة تمويل جديدة" : "New Campaign"}</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <select value={form.project_id} onChange={e => setForm({...form, project_id: e.target.value})} className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm">
                  <option value="">{lang === "ar" ? "اختر المشروع" : "Select project"}</option>
                  {projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
                <Input placeholder={lang === "ar" ? "عنوان الحملة" : "Campaign title"} value={form.title} onChange={e => setForm({...form, title: e.target.value})} />
                <textarea placeholder={lang === "ar" ? "وصف الحملة" : "Description"} value={form.description} onChange={e => setForm({...form, description: e.target.value})} className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm min-h-[80px]" />
                <Input type="number" placeholder={lang === "ar" ? "المبلغ المستهدف ($)" : "Goal amount ($)"} value={form.goal_amount} onChange={e => setForm({...form, goal_amount: e.target.value})} />
                <Input type="date" value={form.end_date} onChange={e => setForm({...form, end_date: e.target.value})} />
                <Button onClick={createCampaign} className="w-full">{lang === "ar" ? "إنشاء الحملة" : "Create"}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-muted-foreground">{t("common.loading")}</div>
      ) : campaigns.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Coins className="w-16 h-16 mx-auto mb-4 opacity-30" />
          <p>{lang === "ar" ? "لا توجد حملات تمويل حالياً" : "No campaigns yet"}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {campaigns.map(c => {
            const progress = getProgress(c);
            const isExpired = new Date(c.end_date) < new Date();
            return (
              <div key={c.id} className="bg-card rounded-2xl border border-border overflow-hidden hover:shadow-lg transition-shadow">
                <div className="p-6">
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="font-bold text-foreground text-lg leading-tight">{c.title}</h3>
                    <span className={`text-xs px-2 py-1 rounded-full shrink-0 ${isExpired ? "bg-destructive/10 text-destructive" : c.status === "funded" ? "bg-stat-green/10 text-stat-green" : "bg-primary/10 text-primary"}`}>
                      {isExpired ? (lang === "ar" ? "منتهية" : "Ended") : c.status === "funded" ? (lang === "ar" ? "مموّلة" : "Funded") : (lang === "ar" ? "نشطة" : "Active")}
                    </span>
                  </div>
                  {c.description && <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{c.description}</p>}
                  
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground flex items-center gap-1"><Target className="w-3.5 h-3.5" />{lang === "ar" ? "الهدف" : "Goal"}</span>
                      <span className="font-bold text-foreground">${parseFloat(c.goal_amount).toLocaleString()}</span>
                    </div>
                    <Progress value={progress} className="h-3" />
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-primary font-bold">${parseFloat(c.current_amount || 0).toLocaleString()} ({progress}%)</span>
                      <span className="text-muted-foreground text-xs">{new Date(c.end_date).toLocaleDateString(lang === "ar" ? "ar-SA" : "en-US")}</span>
                    </div>
                  </div>

                  {user && !isExpired && (
                    <Dialog open={pledgeDialog === c.id} onOpenChange={open => setPledgeDialog(open ? c.id : null)}>
                      <DialogTrigger asChild>
                        <Button className="w-full mt-4 gap-2" variant="outline">
                          <Heart className="w-4 h-4" />{lang === "ar" ? "ادعم هذا المشروع" : "Back this project"}
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-sm">
                        <DialogHeader><DialogTitle>{lang === "ar" ? "دعم المشروع" : "Pledge"}</DialogTitle></DialogHeader>
                        <div className="space-y-3">
                          <Input type="number" placeholder={lang === "ar" ? "المبلغ ($)" : "Amount ($)"} value={pledgeAmount} onChange={e => setPledgeAmount(e.target.value)} />
                          <Input placeholder={lang === "ar" ? "رسالة (اختياري)" : "Message (optional)"} value={pledgeMsg} onChange={e => setPledgeMsg(e.target.value)} />
                          <Button onClick={submitPledge} className="w-full">{lang === "ar" ? "تأكيد الدعم" : "Confirm Pledge"}</Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CrowdfundingPage;
