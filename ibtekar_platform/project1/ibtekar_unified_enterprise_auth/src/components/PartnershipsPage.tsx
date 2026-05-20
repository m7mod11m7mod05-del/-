import { useState, useEffect } from "react";
import { Building2, Globe, Mail, Plus, ExternalLink } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isValidEmail, isValidUrl, normalizeEmail, sanitizeMultilineText, sanitizeText } from "@/lib/validation";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const typeLabels: Record<string, Record<string, string>> = {
  university: { ar: "جامعة", en: "University" },
  company: { ar: "شركة", en: "Company" },
  ngo: { ar: "منظمة غير ربحية", en: "NGO" },
  government: { ar: "جهة حكومية", en: "Government" },
  research: { ar: "مركز بحثي", en: "Research Center" },
};

const typeIcons: Record<string, string> = {
  university: "🎓", company: "🏢", ngo: "🤝", government: "🏛️", research: "🔬",
};

const PartnershipsPage = () => {
  const { user, roles } = useAuth();
  const { lang } = useI18n();
  const { toast } = useToast();
  const [partners, setPartners] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [filter, setFilter] = useState("all");
  const [form, setForm] = useState({ name: "", type: "university", website: "", description: "", contact_email: "", sector: "", economy: "" });

  const isAdmin = roles.some(r => r.role === "admin");

  useEffect(() => { fetchPartners(); }, []);

  const fetchPartners = async () => {
    const { data } = await mysql.from("partnerships").select("*").order("created_at", { ascending: false });
    setPartners(data || []);
    setLoading(false);
  };

  const addPartner = async () => {
    const name = sanitizeText(form.name, 120);
    const website = sanitizeText(form.website, 400);
    const contactEmail = normalizeEmail(form.contact_email);
    if (!user || !name) return;
    if (website && !isValidUrl(website)) {
      toast({ title: "خطأ", description: lang === "ar" ? "رابط الموقع غير صالح" : "Invalid website URL", variant: "destructive" });
      return;
    }
    if (contactEmail && !isValidEmail(contactEmail)) {
      toast({ title: "خطأ", description: lang === "ar" ? "البريد الإلكتروني غير صالح" : "Invalid email", variant: "destructive" });
      return;
    }
    const { error } = await mysql.from("partnerships").insert({
      name,
      type: sanitizeText(form.type, 40),
      website: website || null,
      description: sanitizeMultilineText(form.description, 1000) || null,
      contact_email: contactEmail || null,
      sector: sanitizeText(form.sector, 60) || null,
      economy: sanitizeText(form.economy, 60) || null,
      created_by: user.id,
    });
    if (error) { toast({ title: "خطأ", description: error.message, variant: "destructive" }); return; }
    toast({ title: "تم", description: lang === "ar" ? "تمت إضافة الشريك" : "Partner added" });
    setShowAdd(false);
    setForm({ name: "", type: "university", website: "", description: "", contact_email: "", sector: "", economy: "" });
    fetchPartners();
  };

  const filtered = filter === "all" ? partners : partners.filter((p: any) => p.type === filter);

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 bg-stat-green/10 text-stat-green px-4 py-2 rounded-full text-sm font-medium mb-4">
          <Building2 className="w-4 h-4" />
          {lang === "ar" ? "الشراكات المؤسسية" : "Institutional Partnerships"}
        </div>
        <h1 className="text-3xl font-bold text-foreground mb-2">{lang === "ar" ? "شبكة الشراكات" : "Partnership Network"}</h1>
        <p className="text-muted-foreground">{lang === "ar" ? "تعاون مع جامعات وشركات ومراكز بحثية رائدة" : "Collaborate with leading universities, companies, and research centers"}</p>
      </div>

      {/* Type filter */}
      <div className="flex flex-wrap justify-center gap-2 mb-6">
        <button onClick={() => setFilter("all")} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${filter === "all" ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground border border-border hover:bg-accent"}`}>
          {lang === "ar" ? "الكل" : "All"}
        </button>
        {Object.entries(typeLabels).map(([key, labels]) => (
          <button key={key} onClick={() => setFilter(key)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${filter === key ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground border border-border hover:bg-accent"}`}>
            {typeIcons[key]} {labels[lang]}
          </button>
        ))}
      </div>

      {isAdmin && (
        <div className="flex justify-center mb-6">
          <Dialog open={showAdd} onOpenChange={setShowAdd}>
            <DialogTrigger asChild>
              <Button className="gap-2"><Plus className="w-4 h-4" />{lang === "ar" ? "إضافة شريك" : "Add Partner"}</Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>{lang === "ar" ? "شريك جديد" : "New Partner"}</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <Input placeholder={lang === "ar" ? "اسم المؤسسة" : "Institution name"} value={form.name} onChange={e => setForm({...form, name: e.target.value})} />
                <select value={form.type} onChange={e => setForm({...form, type: e.target.value})} className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm">
                  {Object.entries(typeLabels).map(([key, labels]) => (
                    <option key={key} value={key}>{labels[lang]}</option>
                  ))}
                </select>
                <Input placeholder={lang === "ar" ? "الموقع الإلكتروني" : "Website"} value={form.website} onChange={e => setForm({...form, website: e.target.value})} />
                <Input placeholder={lang === "ar" ? "البريد الإلكتروني" : "Email"} value={form.contact_email} onChange={e => setForm({...form, contact_email: e.target.value})} />
                <textarea placeholder={lang === "ar" ? "وصف الشراكة" : "Description"} value={form.description} onChange={e => setForm({...form, description: e.target.value})} className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm min-h-[80px]" />
                <Button onClick={addPartner} className="w-full">{lang === "ar" ? "إضافة" : "Add"}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-muted-foreground">{lang === "ar" ? "جاري التحميل..." : "Loading..."}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Building2 className="w-16 h-16 mx-auto mb-4 opacity-30" />
          <p>{lang === "ar" ? "لا توجد شراكات مسجلة بعد" : "No partnerships registered yet"}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((p: any) => (
            <div key={p.id} className="bg-card rounded-2xl border border-border p-6 hover:shadow-lg transition-shadow">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-2xl shrink-0">
                  {typeIcons[p.type] || "🤝"}
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-foreground leading-tight">{p.name}</h3>
                  <span className="text-xs text-muted-foreground">{typeLabels[p.type]?.[lang]}</span>
                </div>
              </div>
              {p.description && <p className="text-sm text-muted-foreground mb-4 line-clamp-3">{p.description}</p>}
              <div className="flex items-center gap-3 text-xs">
                {p.website && (
                  <a href={p.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-primary hover:underline">
                    <Globe className="w-3.5 h-3.5" />{lang === "ar" ? "الموقع" : "Website"}
                  </a>
                )}
                {p.contact_email && (
                  <a href={`mailto:${p.contact_email}`} className="flex items-center gap-1 text-muted-foreground hover:text-primary">
                    <Mail className="w-3.5 h-3.5" />{lang === "ar" ? "تواصل" : "Contact"}
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PartnershipsPage;
