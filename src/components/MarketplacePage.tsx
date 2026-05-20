import { useState, useEffect } from "react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { toast } from "@/hooks/use-toast";
import { ShoppingBag, Plus, Filter, Send, Tag, Wrench, Code, Palette, BarChart3, BookOpen, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { sanitizeMultilineText, sanitizeStringArray, sanitizeText } from "@/lib/validation";

const categoryOptions = [
  { value: "development", icon: Code, ar: "تطوير برمجي", en: "Development" },
  { value: "design", icon: Palette, ar: "تصميم", en: "Design" },
  { value: "research", icon: BookOpen, ar: "بحث علمي", en: "Research" },
  { value: "consulting", icon: BarChart3, ar: "استشارات", en: "Consulting" },
  { value: "technical", icon: Wrench, ar: "دعم تقني", en: "Technical Support" },
  { value: "other", icon: Tag, ar: "أخرى", en: "Other" },
];

const priceTypes = [
  { value: "free", ar: "مجاني", en: "Free" },
  { value: "paid", ar: "مدفوع", en: "Paid" },
  { value: "exchange", ar: "تبادل خدمات", en: "Service Exchange" },
];

const MarketplacePage = () => {
  const { user, profile } = useAuth();
  const { lang } = useI18n();
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCategory, setFilterCategory] = useState("");
  const [filterPrice, setFilterPrice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", category: "development", sector: "", skills: "", price_type: "free" });

  const fetchServices = async () => {
    setLoading(true);
    let q = mysql.from("marketplace_services").select("*").eq("is_available", true).order("created_at", { ascending: false });
    if (filterCategory) q = q.eq("category", filterCategory);
    if (filterPrice) q = q.eq("price_type", filterPrice);
    const { data } = await q;
    setServices(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchServices(); }, [filterCategory, filterPrice]);

  const handleCreate = async () => {
    const title = sanitizeText(form.title, 160);
    if (!user || !title) return;
    const { error } = await mysql.from("marketplace_services").insert({
      user_id: user.id, user_name: profile?.display_name || user.email,
      title,
      description: sanitizeMultilineText(form.description, 1200) || null,
      category: sanitizeText(form.category, 60),
      sector: sanitizeText(form.sector, 60) || null,
      skills: sanitizeStringArray(form.skills.split(","), 15, 40),
      price_type: sanitizeText(form.price_type, 20),
    });
    if (error) { toast({ title: "خطأ", description: error.message, variant: "destructive" }); return; }
    toast({ title: lang === "ar" ? "تم نشر الخدمة" : "Service published" }); setShowForm(false); fetchServices();
  };

  const handleRequest = async (serviceId: string) => {
    if (!user) { toast({ title: lang === "ar" ? "سجل دخول أولاً" : "Login required", variant: "destructive" }); return; }
    const { error } = await mysql.from("service_requests").insert({
      service_id: serviceId, requester_id: user.id, requester_name: profile?.display_name || user.email,
      message: sanitizeText(lang === "ar" ? "أرغب في الاستفادة من هذه الخدمة" : "I'd like to use this service", 120),
    });
    if (!error) toast({ title: lang === "ar" ? "تم إرسال الطلب ✓" : "Request sent ✓" });
  };

  const getCategoryInfo = (cat: string) => categoryOptions.find(c => c.value === cat) || categoryOptions[5];

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-foreground flex items-center justify-center gap-2">
          <ShoppingBag className="w-8 h-8 text-primary" />
          {lang === "ar" ? "سوق الخدمات والمهارات" : "Services Marketplace"}
        </h1>
        <p className="text-muted-foreground mt-2">{lang === "ar" ? "اعرض مهاراتك أو ابحث عن متعاونين لمشاريعك" : "Offer your skills or find collaborators for your projects"}</p>
      </div>

      {/* Filters & Add */}
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)} className="px-3 py-1.5 border border-border rounded-lg bg-background text-foreground text-sm">
            <option value="">{lang === "ar" ? "جميع الفئات" : "All Categories"}</option>
            {categoryOptions.map(c => <option key={c.value} value={c.value}>{c[lang]}</option>)}
          </select>
          <select value={filterPrice} onChange={e => setFilterPrice(e.target.value)} className="px-3 py-1.5 border border-border rounded-lg bg-background text-foreground text-sm">
            <option value="">{lang === "ar" ? "جميع الأنواع" : "All Types"}</option>
            {priceTypes.map(p => <option key={p.value} value={p.value}>{p[lang]}</option>)}
          </select>
        </div>
        {user && (
          <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm flex items-center gap-2">
            <Plus className="w-4 h-4" />{lang === "ar" ? "أضف خدمتك" : "Add Service"}
          </button>
        )}
      </div>

      {showForm && (
        <div className="bg-card rounded-xl border border-border p-5 mb-6 space-y-3">
          <h3 className="font-bold text-foreground">{lang === "ar" ? "إضافة خدمة جديدة" : "Add New Service"}</h3>
          <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder={lang === "ar" ? "عنوان الخدمة" : "Service title"} className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm" />
          <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder={lang === "ar" ? "وصف تفصيلي للخدمة" : "Detailed description"} className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm" rows={3} />
          <div className="grid grid-cols-2 gap-3">
            <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className="px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm">
              {categoryOptions.map(c => <option key={c.value} value={c.value}>{c[lang]}</option>)}
            </select>
            <select value={form.price_type} onChange={e => setForm({ ...form, price_type: e.target.value })} className="px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm">
              {priceTypes.map(p => <option key={p.value} value={p.value}>{p[lang]}</option>)}
            </select>
          </div>
          <input value={form.skills} onChange={e => setForm({ ...form, skills: e.target.value })} placeholder={lang === "ar" ? "المهارات (مفصولة بفواصل): React, Python, ..." : "Skills (comma separated)"} className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm" />
          <button onClick={handleCreate} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm">{lang === "ar" ? "نشر الخدمة" : "Publish"}</button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1,2,3].map(i => <div key={i} className="h-40 bg-card rounded-xl animate-pulse border border-border" />)}
        </div>
      ) : services.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">{lang === "ar" ? "لا توجد خدمات حالياً" : "No services available"}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {services.map((service: any) => {
            const cat = getCategoryInfo(service.category);
            const CatIcon = cat.icon;
            const priceLabel = priceTypes.find(p => p.value === service.price_type);
            return (
              <div key={service.id} className="bg-card rounded-xl border border-border p-5 hover:shadow-md transition flex flex-col">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                    <CatIcon className="w-5 h-5 text-primary" />
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${service.price_type === "free" ? "bg-stat-green/20 text-stat-green" : service.price_type === "exchange" ? "bg-stat-blue/20 text-stat-blue" : "bg-stat-yellow/20 text-stat-yellow"}`}>
                    {priceLabel?.[lang]}
                  </span>
                </div>
                <h3 className="font-bold text-foreground text-sm mb-1">{service.title}</h3>
                <Link to={`/profile/${service.user_id}`} className="text-xs text-primary hover:underline mb-2">{service.user_name}</Link>
                {service.description && <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{service.description}</p>}
                {service.skills?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-3">
                    {service.skills.slice(0, 4).map((s: string, i: number) => (
                      <span key={i} className="text-[10px] px-2 py-0.5 bg-muted rounded-full text-muted-foreground">{s}</span>
                    ))}
                  </div>
                )}
                <div className="mt-auto">
                  {service.user_id === user?.id ? (
                    <span className="text-xs text-muted-foreground">{lang === "ar" ? "خدمتك" : "Your service"}</span>
                  ) : (
                    <button onClick={() => handleRequest(service.id)} className="text-xs px-3 py-1.5 bg-primary text-primary-foreground rounded-lg flex items-center gap-1 w-full justify-center">
                      <Send className="w-3 h-3" />{lang === "ar" ? "طلب الخدمة" : "Request Service"}
                    </button>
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

export default MarketplacePage;
