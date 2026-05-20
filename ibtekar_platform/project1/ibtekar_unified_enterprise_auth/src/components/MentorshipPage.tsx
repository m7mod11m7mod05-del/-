import { useState, useEffect } from "react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { toast } from "@/hooks/use-toast";
import { GraduationCap, Users, Star, Send, Check, X, Filter, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { sanitizeMultilineText, sanitizeText } from "@/lib/validation";


const sectorLabels: Record<string, Record<string, string>> = {
  education: { ar: "التعليم", en: "Education" }, agriculture: { ar: "الزراعة", en: "Agriculture" },
  environment: { ar: "البيئة", en: "Environment" }, medical: { ar: "الطب", en: "Medicine" },
  science: { ar: "العلوم", en: "Science" }, industry: { ar: "الصناعة", en: "Industry" },
  energy: { ar: "الطاقة", en: "Energy" }, urban: { ar: "التطوير العمراني", en: "Urban Dev" },
};

const MentorshipPage = () => {
  const { user, profile } = useAuth();
  const { lang } = useI18n();
  const [offers, setOffers] = useState<any[]>([]);
  const [myRequests, setMyRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterSector, setFilterSector] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ sector: "education", expertise: "", description: "", max_mentees: 5 });
  const [tab, setTab] = useState<"browse" | "my">("browse");

  const fetchData = async () => {
    setLoading(true);
    let q = mysql.from("mentorship_offers").select("*").eq("is_active", true).order("created_at", { ascending: false });
    if (filterSector) q = q.eq("sector", filterSector);
    const { data: offersData } = await q;
    setOffers(offersData || []);

    if (user) {
      const { data: reqData } = await mysql.from("mentorship_requests").select("*, mentorship_offers(*)").eq("mentee_id", user.id);
      setMyRequests(reqData || []);
    }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [filterSector, user]);

  const handleCreateOffer = async () => {
    const expertise = sanitizeText(form.expertise, 120);
    if (!user || !expertise) return;
    const { error } = await mysql.from("mentorship_offers").insert({
      mentor_id: user.id, mentor_name: profile?.display_name || user.email || null,
      sector: sanitizeText(form.sector, 60), expertise, description: sanitizeMultilineText(form.description, 1000) || null, max_mentees: form.max_mentees,
    });
    if (error) { toast({ title: "خطأ", description: error.message, variant: "destructive" }); return; }
    toast({ title: lang === "ar" ? "تم إنشاء عرض الإرشاد" : "Mentorship offer created" }); setShowForm(false); fetchData();
  };

  const handleRequest = async (offerId: string) => {
    if (!user) { toast({ title: lang === "ar" ? "سجل دخول أولاً" : "Login required", variant: "destructive" }); return; }
    const { error } = await mysql.from("mentorship_requests").insert({
      offer_id: offerId, mentee_id: user.id, mentee_name: profile?.display_name || user.email || null,
      message: sanitizeText(lang === "ar" ? "أرغب في الانضمام لبرنامج الإرشاد" : "I'd like to join the mentorship program", 160),
    });
    if (error) {
      if (error.code === "23505") toast({ title: lang === "ar" ? "طلبت مسبقاً" : "Already requested" });
      else toast({ title: "خطأ", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: lang === "ar" ? "تم إرسال الطلب ✓" : "Request sent ✓" }); fetchData();
  };

  const requestedOfferIds = new Set(myRequests.map((r: { offer_id: string }) => r.offer_id));

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-foreground flex items-center justify-center gap-2">
          <GraduationCap className="w-8 h-8 text-primary" />
          {lang === "ar" ? "نظام الإرشاد والتوجيه" : "Mentorship System"}
        </h1>
        <p className="text-muted-foreground mt-2">{lang === "ar" ? "تواصل مع خبراء القطاع واحصل على توجيه مهني متخصص" : "Connect with sector experts and get specialized mentoring"}</p>
      </div>

      {/* Tabs */}
      <div className="flex justify-center gap-2 mb-6">
        <button onClick={() => setTab("browse")} className={`px-4 py-2 rounded-lg text-sm font-medium transition ${tab === "browse" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
          {lang === "ar" ? "استعراض المرشدين" : "Browse Mentors"}
        </button>
        <button onClick={() => setTab("my")} className={`px-4 py-2 rounded-lg text-sm font-medium transition ${tab === "my" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
          {lang === "ar" ? "طلباتي" : "My Requests"}
        </button>
      </div>

      {tab === "browse" && (
        <>
          <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-muted-foreground" />
              <select value={filterSector} onChange={e => setFilterSector(e.target.value)} className="px-3 py-1.5 border border-border rounded-lg bg-background text-foreground text-sm">
                <option value="">{lang === "ar" ? "جميع القطاعات" : "All Sectors"}</option>
                {Object.entries(sectorLabels).map(([v, l]) => <option key={v} value={v}>{l[lang]}</option>)}
              </select>
            </div>
            {user && (
              <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm flex items-center gap-2">
                <Plus className="w-4 h-4" />{lang === "ar" ? "اعرض خبرتك كمرشد" : "Offer to Mentor"}
              </button>
            )}
          </div>

          {showForm && (
            <div className="bg-card rounded-xl border border-border p-5 mb-6 space-y-3">
              <h3 className="font-bold text-foreground">{lang === "ar" ? "إنشاء عرض إرشاد" : "Create Mentorship Offer"}</h3>
              <select value={form.sector} onChange={e => setForm({ ...form, sector: e.target.value })} className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm">
                {Object.entries(sectorLabels).map(([v, l]) => <option key={v} value={v}>{l[lang]}</option>)}
              </select>
              <input value={form.expertise} onChange={e => setForm({ ...form, expertise: e.target.value })} placeholder={lang === "ar" ? "مجال الخبرة (مثال: تعلم آلي، زراعة ذكية)" : "Area of expertise"} className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm" />
              <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder={lang === "ar" ? "وصف تجربتك وما تقدمه" : "Describe your experience"} className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm" rows={3} />
              <button onClick={handleCreateOffer} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm">{lang === "ar" ? "نشر العرض" : "Publish"}</button>
            </div>
          )}

          {loading ? (
            <div className="space-y-3">{[1, 2, 3].map(i => <div key={i} className="h-28 bg-card rounded-xl animate-pulse border border-border" />)}</div>
          ) : offers.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">{lang === "ar" ? "لا يوجد مرشدون حالياً" : "No mentors available"}</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {offers.map((offer: any) => (
                <div key={offer.id} className="bg-card rounded-xl border border-border p-5 hover:shadow-md transition">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <Link to={`/profile/${offer.mentor_id}`} className="font-bold text-foreground hover:text-primary transition">{offer.mentor_name}</Link>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary ml-2">{sectorLabels[offer.sector]?.[lang] || offer.sector}</span>
                    </div>
                    <GraduationCap className="w-5 h-5 text-primary" />
                  </div>
                  <p className="text-sm font-medium text-stat-blue mb-1">{offer.expertise}</p>
                  {offer.description && <p className="text-sm text-muted-foreground line-clamp-2">{offer.description}</p>}
                  <div className="flex items-center justify-between mt-3">
                    <span className="text-xs text-muted-foreground flex items-center gap-1"><Users className="w-3 h-3" />{lang === "ar" ? `حتى ${offer.max_mentees} متدرب` : `Up to ${offer.max_mentees} mentees`}</span>
                    {offer.mentor_id === user?.id ? (
                      <span className="text-xs text-muted-foreground">{lang === "ar" ? "عرضك" : "Your offer"}</span>
                    ) : requestedOfferIds.has(offer.id) ? (
                      <span className="text-xs text-stat-green flex items-center gap-1"><Check className="w-3 h-3" />{lang === "ar" ? "تم الطلب" : "Requested"}</span>
                    ) : (
                      <button onClick={() => handleRequest(offer.id)} className="text-xs px-3 py-1.5 bg-primary text-primary-foreground rounded-lg flex items-center gap-1">
                        <Send className="w-3 h-3" />{lang === "ar" ? "طلب إرشاد" : "Request"}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === "my" && (
        <div className="space-y-3">
          {myRequests.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">{lang === "ar" ? "لا توجد طلبات" : "No requests"}</div>
          ) : myRequests.map((req: any) => (
            <div key={req.id} className="bg-card rounded-xl border border-border p-4 flex items-center justify-between">
              <div>
                <p className="font-medium text-foreground text-sm">{(req as { mentorship_offers?: { mentor_name?: string | null } }).mentorship_offers?.mentor_name}</p>
                <p className="text-xs text-muted-foreground">{(req as { mentorship_offers?: { expertise?: string } }).mentorship_offers?.expertise}</p>
              </div>
              <span className={`text-xs px-2 py-1 rounded-full ${req.status === "accepted" ? "bg-stat-green/20 text-stat-green" : req.status === "rejected" ? "bg-destructive/20 text-destructive" : "bg-stat-yellow/20 text-stat-yellow"}`}>
                {req.status === "accepted" ? (lang === "ar" ? "مقبول" : "Accepted") : req.status === "rejected" ? (lang === "ar" ? "مرفوض" : "Rejected") : (lang === "ar" ? "قيد المراجعة" : "Pending")}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MentorshipPage;
