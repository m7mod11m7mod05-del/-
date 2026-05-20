import { useState, useRef } from "react";
import { Plus, X, Upload, FileText, Image as ImageIcon, Link as LinkIcon, Send, Download, QrCode, ExternalLink, Languages, CheckCircle2 } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/contexts/I18nContext";
import { sanitizeMultilineText, sanitizeText } from "@/lib/validation";
import { buildProjectOgImageUrl, buildProjectQrCodeUrl, buildProjectShareUrl, slugifyProjectTitle } from "@/lib/projectShare";
import { appendReferralParam, fetchMyReferralCode, recordProjectReferralConversion } from "@/lib/referralLoop";
import { recordProjectShare } from "@/lib/visibilityScore";

const countryRegions: Record<string, { label_ar: string; label_en: string; regions: { value: string; label_ar: string; label_en: string }[] }> = {
  egypt: {
    label_ar: "مصر", label_en: "Egypt",
    regions: [
      { value: "القاهرة", label_ar: "القاهرة", label_en: "Cairo" },
      { value: "الإسكندرية", label_ar: "الإسكندرية", label_en: "Alexandria" },
      { value: "الجيزة", label_ar: "الجيزة", label_en: "Giza" },
      { value: "أسيوط", label_ar: "أسيوط", label_en: "Asyut" },
      { value: "الأقصر", label_ar: "الأقصر", label_en: "Luxor" },
      { value: "أسوان", label_ar: "أسوان", label_en: "Aswan" },
      { value: "المنصورة", label_ar: "المنصورة", label_en: "Mansoura" },
      { value: "طنطا", label_ar: "طنطا", label_en: "Tanta" },
      { value: "بورسعيد", label_ar: "بورسعيد", label_en: "Port Said" },
      { value: "السويس", label_ar: "السويس", label_en: "Suez" },
      { value: "المنيا", label_ar: "المنيا", label_en: "Minya" },
      { value: "سوهاج", label_ar: "سوهاج", label_en: "Sohag" },
      { value: "الفيوم", label_ar: "الفيوم", label_en: "Fayoum" },
      { value: "بني سويف", label_ar: "بني سويف", label_en: "Beni Suef" },
      { value: "شرم الشيخ", label_ar: "شرم الشيخ", label_en: "Sharm El-Sheikh" },
    ],
  },
  saudi: {
    label_ar: "السعودية", label_en: "Saudi Arabia",
    regions: [
      { value: "الرياض", label_ar: "الرياض", label_en: "Riyadh" },
      { value: "جدة", label_ar: "جدة", label_en: "Jeddah" },
      { value: "الدمام", label_ar: "الدمام", label_en: "Dammam" },
      { value: "مكة المكرمة", label_ar: "مكة المكرمة", label_en: "Makkah" },
      { value: "المدينة المنورة", label_ar: "المدينة المنورة", label_en: "Madinah" },
      { value: "أبها", label_ar: "أبها", label_en: "Abha" },
      { value: "تبوك", label_ar: "تبوك", label_en: "Tabuk" },
      { value: "حائل", label_ar: "حائل", label_en: "Hail" },
      { value: "القصيم", label_ar: "القصيم", label_en: "Qassim" },
    ],
  },
  uae: {
    label_ar: "الإمارات", label_en: "UAE",
    regions: [
      { value: "أبوظبي", label_ar: "أبوظبي", label_en: "Abu Dhabi" },
      { value: "دبي", label_ar: "دبي", label_en: "Dubai" },
      { value: "الشارقة", label_ar: "الشارقة", label_en: "Sharjah" },
      { value: "عجمان", label_ar: "عجمان", label_en: "Ajman" },
      { value: "رأس الخيمة", label_ar: "رأس الخيمة", label_en: "Ras Al Khaimah" },
      { value: "الفجيرة", label_ar: "الفجيرة", label_en: "Fujairah" },
    ],
  },
  jordan: {
    label_ar: "الأردن", label_en: "Jordan",
    regions: [
      { value: "عمان", label_ar: "عمان", label_en: "Amman" },
      { value: "إربد", label_ar: "إربد", label_en: "Irbid" },
      { value: "الزرقاء", label_ar: "الزرقاء", label_en: "Zarqa" },
      { value: "العقبة", label_ar: "العقبة", label_en: "Aqaba" },
      { value: "الكرك", label_ar: "الكرك", label_en: "Karak" },
    ],
  },
};

const AddProjectDialog = ({ onProjectAdded, defaultEconomy, defaultSector }: { onProjectAdded?: () => void; defaultEconomy?: string; defaultSector?: string }) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t, lang } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [publishedProject, setPublishedProject] = useState<any>(null);
  const [myReferralCode, setMyReferralCode] = useState("");

  const ensureMyReferralCode = async () => {
    const code = await fetchMyReferralCode();
    if (code) setMyReferralCode(code);
    return code;
  };

  const emptyLocalizedSeoFields = {
    title_ar: "",
    title_en: "",
    title_fr: "",
    description_ar: "",
    description_en: "",
    description_fr: "",
    meta_title_ar: "",
    meta_title_en: "",
    meta_title_fr: "",
    meta_description_ar: "",
    meta_description_en: "",
    meta_description_fr: "",
  };

  const [form, setForm] = useState({
    title: "",
    description: "",
    ...emptyLocalizedSeoFields,
    economy: defaultEconomy || "",
    sector: defaultSector || "",
    status: "idea",
    country: "egypt",
    region: "",
  });

  const economyOptions = [
    { value: "community", label: t("economy.community") },
    { value: "collaborative", label: t("economy.collaborative") },
    { value: "knowledge", label: t("economy.knowledge") },
    { value: "sustainable", label: t("economy.sustainable") },
    { value: "digital", label: t("economy.digital") },
  ];

  const sectorOptions = [
    { value: "education", label: t("sector.education") },
    { value: "agriculture", label: t("sector.agriculture") },
    { value: "environment", label: t("sector.environment") },
    { value: "medical", label: t("sector.medical") },
    { value: "science", label: t("sector.science") },
    { value: "industry", label: t("sector.industry") },
    { value: "energy", label: t("sector.energy") },
    { value: "urban", label: t("sector.urban") },
    { value: "applications", label: t("sector.applications") },
  ];

  const currentRegions = countryRegions[form.country]?.regions || [];

  const ALLOWED_FILE_TYPES = [
    "application/pdf",
    "image/png", "image/jpeg", "image/gif", "image/webp",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "text/plain", "text/csv",
    "application/zip",
  ];
  const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15 MB

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const incoming = Array.from(e.target.files);
      const valid: File[] = [];
      for (const file of incoming) {
        if (!ALLOWED_FILE_TYPES.includes(file.type)) {
          toast({ title: "نوع ملف غير مدعوم", description: `${file.name}: نوع الملف غير مسموح به`, variant: "destructive" });
          continue;
        }
        if (file.size > MAX_FILE_SIZE) {
          toast({ title: "ملف كبير جداً", description: `${file.name}: الحد الأقصى 15 ميجابايت`, variant: "destructive" });
          continue;
        }
        valid.push(file);
      }
      setFiles((prev) => [...prev, ...valid].slice(0, 5));
    }
  };

  const removeFile = (idx: number) => setFiles((prev) => prev.filter((_, i) => i !== idx));

  const uploadFiles = async (userId: string): Promise<string[]> => {
    const urls: string[] = [];
    for (const file of files) {
      const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
      const safeName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const path = `${userId}/${safeName}`;
      const { error: uploadError } = await mysql.storage.from("project-files").upload(path, file);
      if (uploadError) {
        console.warn("File upload failed:", uploadError.message);
      } else {
        const { data } = mysql.storage.from("project-files").getPublicUrl(path);
        urls.push(data.publicUrl);
      }
    }
    return urls;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) { navigate("/auth"); return; }
    const titleAr = sanitizeText(form.title_ar || (lang === "ar" ? form.title : ""), 200);
    const titleEn = sanitizeText(form.title_en || (lang === "en" ? form.title : ""), 200);
    const titleFr = sanitizeText(form.title_fr || (lang === "fr" ? form.title : ""), 200);
    const descriptionAr = sanitizeMultilineText(form.description_ar || (lang === "ar" ? form.description : ""), 2000);
    const descriptionEn = sanitizeMultilineText(form.description_en || (lang === "en" ? form.description : ""), 2000);
    const descriptionFr = sanitizeMultilineText(form.description_fr || (lang === "fr" ? form.description : ""), 2000);
    const title = sanitizeText(form.title || titleAr || titleEn || titleFr, 200);
    const description = sanitizeMultilineText(form.description || descriptionAr || descriptionEn || descriptionFr, 2000);
    const metaTitleAr = sanitizeText(form.meta_title_ar || titleAr || title, 255);
    const metaTitleEn = sanitizeText(form.meta_title_en || titleEn, 255);
    const metaTitleFr = sanitizeText(form.meta_title_fr || titleFr, 255);
    const metaDescriptionAr = sanitizeMultilineText(form.meta_description_ar || descriptionAr || description, 320);
    const metaDescriptionEn = sanitizeMultilineText(form.meta_description_en || descriptionEn, 320);
    const metaDescriptionFr = sanitizeMultilineText(form.meta_description_fr || descriptionFr, 320);

    if (!title || !form.economy || !form.sector) {
      toast({ title: t("form.error"), description: t("form.required"), variant: "destructive" });
      return;
    }
    setLoading(true);

    let attachments: string[] = [];
    if (files.length > 0) attachments = await uploadFiles(user.id);

    const { data: insertedProjects, error } = await mysql.from("projects").insert({
      title,
      description: description || null,
      title_ar: titleAr || title,
      title_en: titleEn || null,
      title_fr: titleFr || null,
      description_ar: descriptionAr || description || null,
      description_en: descriptionEn || null,
      description_fr: descriptionFr || null,
      slug_ar: slugifyProjectTitle(titleAr || title),
      slug_en: titleEn ? slugifyProjectTitle(titleEn) : null,
      slug_fr: titleFr ? slugifyProjectTitle(titleFr) : null,
      meta_title_ar: metaTitleAr || null,
      meta_title_en: metaTitleEn || null,
      meta_title_fr: metaTitleFr || null,
      meta_description_ar: metaDescriptionAr || null,
      meta_description_en: metaDescriptionEn || null,
      meta_description_fr: metaDescriptionFr || null,
      economy: form.economy,
      sector: form.sector,
      status: form.status,
      country: form.country,
      region: form.region || null,
      author_id: user.id,
      author_name: profile?.display_name || user.email || "مجهول",
      attachments,
    });
    setLoading(false);
    if (error) {
      toast({ title: t("form.error"), description: t("form.error"), variant: "destructive" });
    } else {
      const createdProject = Array.isArray(insertedProjects) ? insertedProjects[0] : insertedProjects;
      if (createdProject?.id) void recordProjectReferralConversion(String(createdProject.id));
      void ensureMyReferralCode();
      setPublishedProject(createdProject);
      toast({
        title: lang === "ar" ? "تم نشر مشروعك بنجاح" : "Your project has been published",
        description: lang === "ar" ? "شارك رابط مشروعك مع المستثمرين لزيادة فرص ظهوره." : "Share your project link with investors to increase visibility.",
      });
      setForm({ title: "", description: "", ...emptyLocalizedSeoFields, economy: defaultEconomy || "", sector: defaultSector || "", status: "idea", country: "egypt", region: "" });
      setFiles([]);
      onProjectAdded?.();
    }
  };

  const closeDialog = () => {
    setOpen(false);
    setPublishedProject(null);
  };

  const isImage = (f: File) => f.type.startsWith("image/");
  const inputClass = "w-full px-4 py-2.5 border border-border rounded-lg bg-background text-foreground focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition";

  return (
    <>
      <button
        onClick={() => { setPublishedProject(null); if (user) setOpen(true); else navigate("/auth"); }}
        className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors font-medium shadow-sm"
      >
        <Plus className="w-5 h-5" />
        {t("projects.add")}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-card rounded-2xl shadow-2xl border border-border w-full max-w-lg max-h-[90vh] overflow-y-auto animate-[fadeSlideUp_0.3s_ease-out]">
            <div className="flex items-center justify-between p-6 border-b border-border">
              <h2 className="text-xl font-bold text-foreground">{t("form.newProject")}</h2>
              <button onClick={closeDialog} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            {publishedProject ? (
              <PublishedProjectSharePanel
                project={publishedProject}
                lang={lang as "ar" | "en" | "fr"}
                referralCode={myReferralCode}
                onClose={closeDialog}
                onAddAnother={() => setPublishedProject(null)}
              />
            ) : (
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">{t("form.projectTitle")} *</label>
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={200} className={inputClass} placeholder={t("form.enterTitle")} />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">{t("form.description")}</label>
                <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={2000} rows={3} className={`${inputClass} resize-none`} placeholder={t("form.enterDesc")} />
              </div>

              <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{lang === "ar" ? "بيانات SEO متعددة اللغات" : "Multilingual SEO data"}</h3>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {lang === "ar"
                      ? "تُحفظ هذه القيم داخل بيانات المشروع حتى تكون روابط المشاركة ووسوم الميتا جاهزة لكل لغة، وليس مجرد ترجمة Runtime."
                      : "These values are saved with the project so share URLs and meta tags are ready per language, not only translated at runtime."}
                  </p>
                </div>
                <div className="grid gap-3 md:grid-cols-3">
                  <LocalizedSeoColumn
                    label="AR"
                    title={form.title_ar}
                    description={form.description_ar}
                    metaTitle={form.meta_title_ar}
                    metaDescription={form.meta_description_ar}
                    onChange={(patch) => setForm({ ...form, ...patch })}
                    keys={{ title: "title_ar", description: "description_ar", metaTitle: "meta_title_ar", metaDescription: "meta_description_ar" }}
                    inputClass={inputClass}
                  />
                  <LocalizedSeoColumn
                    label="EN"
                    title={form.title_en}
                    description={form.description_en}
                    metaTitle={form.meta_title_en}
                    metaDescription={form.meta_description_en}
                    onChange={(patch) => setForm({ ...form, ...patch })}
                    keys={{ title: "title_en", description: "description_en", metaTitle: "meta_title_en", metaDescription: "meta_description_en" }}
                    inputClass={inputClass}
                  />
                  <LocalizedSeoColumn
                    label="FR"
                    title={form.title_fr}
                    description={form.description_fr}
                    metaTitle={form.meta_title_fr}
                    metaDescription={form.meta_description_fr}
                    onChange={(patch) => setForm({ ...form, ...patch })}
                    keys={{ title: "title_fr", description: "description_fr", metaTitle: "meta_title_fr", metaDescription: "meta_description_fr" }}
                    inputClass={inputClass}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">{t("form.economyType")} *</label>
                  <select value={form.economy} onChange={(e) => setForm({ ...form, economy: e.target.value })} className={inputClass}>
                    <option value="">{t("form.choose")}</option>
                    {economyOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">{t("form.sector")} *</label>
                  <select value={form.sector} onChange={(e) => setForm({ ...form, sector: e.target.value })} className={inputClass}>
                    <option value="">{t("form.choose")}</option>
                    {sectorOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">{t("form.country")}</label>
                  <select value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value, region: "" })} className={inputClass}>
                    {Object.entries(countryRegions).map(([key, c]) => (
                      <option key={key} value={key}>{lang === "ar" ? c.label_ar : c.label_en}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">{t("form.region")}</label>
                  <select value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} className={inputClass}>
                    <option value="">{t("form.chooseRegion")}</option>
                    {currentRegions.map((r) => (
                      <option key={r.value} value={r.value}>{lang === "ar" ? r.label_ar : r.label_en}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">{t("form.status")}</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputClass}>
                  <option value="idea">{t("status.idea")}</option>
                  <option value="planning">{t("status.planning")}</option>
                  <option value="development">{t("status.development")}</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">{t("form.attachments")}</label>
                <input type="file" ref={fileInputRef} onChange={handleFiles} multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" className="hidden" />
                <button type="button" onClick={() => fileInputRef.current?.click()} disabled={files.length >= 5} className="w-full border-2 border-dashed border-border rounded-lg py-4 flex flex-col items-center gap-2 text-muted-foreground hover:border-primary hover:text-primary transition-colors disabled:opacity-40">
                  <Upload className="w-6 h-6" />
                  <span className="text-sm">{t("form.uploadHint")}</span>
                </button>
                {files.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {files.map((f, i) => (
                      <div key={i} className="flex items-center gap-3 p-2 bg-muted/50 rounded-lg">
                        {isImage(f) ? <ImageIcon className="w-4 h-4 text-primary shrink-0" /> : <FileText className="w-4 h-4 text-muted-foreground shrink-0" />}
                        <span className="text-sm text-foreground truncate flex-1">{f.name}</span>
                        <span className="text-[10px] text-muted-foreground">{(f.size / 1024).toFixed(0)} KB</span>
                        <button type="button" onClick={() => removeFile(i)} className="p-1 hover:bg-destructive/10 rounded text-destructive"><X className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button type="submit" disabled={loading} className="w-full py-3 bg-primary text-primary-foreground rounded-lg font-bold hover:bg-primary/90 transition-colors disabled:opacity-50">
                {loading ? t("form.adding") : t("form.addProject")}
              </button>
            </form>
            )}
          </div>
        </div>
      )}
    </>
  );
};


const PublishedProjectSharePanel = ({
  project,
  lang,
  referralCode,
  onClose,
  onAddAnother,
}: {
  project: any;
  lang: "ar" | "en" | "fr";
  referralCode?: string;
  onClose: () => void;
  onAddAnother: () => void;
}) => {
  const shareUrl = appendReferralParam(buildProjectShareUrl(project, lang), referralCode);
  const localizedShareUrls = {
    ar: appendReferralParam(buildProjectShareUrl(project, "ar"), referralCode),
    en: appendReferralParam(buildProjectShareUrl(project, "en"), referralCode),
    fr: appendReferralParam(buildProjectShareUrl(project, "fr"), referralCode),
  };
  const ogImageUrl = buildProjectOgImageUrl(project, lang);
  const qrCodeUrl = buildProjectQrCodeUrl(project, lang);
  const downloadCardUrl = `${ogImageUrl}${ogImageUrl.includes("?") ? "&" : "?"}download=1`;
  const downloadQrCodeUrl = `${qrCodeUrl}${qrCodeUrl.includes("?") ? "&" : "?"}download=1`;
  const title = project[`title_${lang}`] || project.title || project.title_ar || project.title_en || project.title_fr || "Project";
  const description = project[`meta_description_${lang}`] || project[`description_${lang}`] || project.description || "";
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedTitle = encodeURIComponent(title);
  const shareLinks = [
    { label: lang === "ar" ? "شارك على WhatsApp" : "Share on WhatsApp", platform: "whatsapp", href: `https://wa.me/?text=${encodedTitle}%20${encodedUrl}` },
    { label: lang === "ar" ? "شارك على LinkedIn" : "Share on LinkedIn", platform: "linkedin", href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}` },
    { label: lang === "ar" ? "شارك على Facebook" : "Share on Facebook", platform: "facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}` },
  ];

  const copyShareUrl = async () => {
    await navigator.clipboard.writeText(shareUrl);
    if (project?.id) void recordProjectShare({ projectId: String(project.id), platform: "owner_copy_link" });
  };

  const recordOwnerShare = (platform: string) => {
    if (project?.id) void recordProjectShare({ projectId: String(project.id), platform: `owner_${platform}` });
  };

  return (
    <div className="p-6 space-y-5">
      <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">✓</div>
        <h3 className="text-xl font-bold text-foreground">{lang === "ar" ? "تم نشر مشروعك بنجاح" : "Your project has been published"}</h3>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {lang === "ar" ? "شارك رابط مشروعك مع المستثمرين لزيادة فرص ظهوره." : "Share your project link with investors to increase its visibility."}
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-background">
        <img src={ogImageUrl} alt={title} className="h-48 w-full object-cover bg-muted" />
        <div className="p-4">
          <div className="mb-1 text-xs font-bold uppercase tracking-wide text-primary">{lang === "ar" ? "بطاقة جاهزة للمشاركة" : "Ready-to-share card"}</div>
          <h4 className="line-clamp-2 font-bold text-foreground">{title}</h4>
          {description && <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">{description}</p>}
          <p className="mt-3 truncate rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground" title={shareUrl}>{shareUrl}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-muted/20 p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
          <Languages className="h-4 w-4 text-primary" />
          {lang === "ar" ? "روابط المشروع بثلاث لغات" : "Project links in three languages"}
        </div>
        <div className="space-y-2">
          {Object.entries(localizedShareUrls).map(([code, url]) => (
            <div key={code} className="flex items-center gap-2 rounded-xl bg-background px-3 py-2 text-xs">
              <span className="w-8 shrink-0 font-bold uppercase text-primary">{code}</span>
              <span className="truncate text-muted-foreground" title={url}>{url}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
        <div className="mb-3 text-sm font-bold text-foreground">{lang === "ar" ? "رحلة الانتشار تبدأ الآن" : "The growth journey starts now"}</div>
        <div className="grid gap-2 text-xs leading-5 text-muted-foreground">
          {(lang === "ar"
            ? ["تم توليد الصفحة العامة", "تم توليد روابط اللغات", "تم توليد صورة المشاركة و QR Code", "كل مشاركة ترفع الظهور وتزيد فرص الوصول للمستثمرين"]
            : ["Public page generated", "Language links generated", "Sharing image and QR Code generated", "Every share increases visibility and investor reach"]
          ).map((step) => (
            <div key={step} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>{step}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {shareLinks.map((item) => (
          <a key={item.href} href={item.href} target="_blank" rel="noreferrer" onClick={() => recordOwnerShare(item.platform)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-muted">
            <Send className="h-4 w-4" />
            {item.label}
          </a>
        ))}
        <button type="button" onClick={copyShareUrl} className="inline-flex items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-muted">
          <LinkIcon className="h-4 w-4" />
          {lang === "ar" ? "انسخ الرابط" : "Copy link"}
        </button>
        <a href={downloadCardUrl} download target="_blank" rel="noreferrer" onClick={() => recordOwnerShare("download_card")} className="inline-flex items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-muted">
          <Download className="h-4 w-4" />
          {lang === "ar" ? "حمّل بطاقة المشروع" : "Download project card"}
        </a>
        <a href={downloadQrCodeUrl} download target="_blank" rel="noreferrer" onClick={() => recordOwnerShare("download_qr")} className="inline-flex items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-muted">
          <QrCode className="h-4 w-4" />
          {lang === "ar" ? "احصل على QR Code" : "Get QR Code"}
        </a>
        <a href={shareUrl} target="_blank" rel="noreferrer" onClick={() => recordOwnerShare("open_public_page")} className="inline-flex items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-muted">
          <ExternalLink className="h-4 w-4" />
          {lang === "ar" ? "افتح صفحة المشروع" : "Open project page"}
        </a>
      </div>

      <div className="flex gap-3">
        <button type="button" onClick={onAddAnother} className="flex-1 rounded-lg border border-border px-4 py-2.5 text-sm font-bold text-foreground hover:bg-muted">
          {lang === "ar" ? "أضف مشروعًا آخر" : "Add another project"}
        </button>
        <button type="button" onClick={onClose} className="flex-1 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90">
          {lang === "ar" ? "تم" : "Done"}
        </button>
      </div>
    </div>
  );
};

const LocalizedSeoColumn = ({
  label,
  title,
  description,
  metaTitle,
  metaDescription,
  onChange,
  keys,
  inputClass,
}: {
  label: string;
  title: string;
  description: string;
  metaTitle: string;
  metaDescription: string;
  onChange: (patch: Record<string, string>) => void;
  keys: { title: string; description: string; metaTitle: string; metaDescription: string };
  inputClass: string;
}) => (
  <div className="space-y-2">
    <div className="text-xs font-bold text-primary">{label}</div>
    <input
      value={title}
      onChange={(e) => onChange({ [keys.title]: e.target.value })}
      maxLength={200}
      className={inputClass}
      placeholder={`${label} title`}
    />
    <textarea
      value={description}
      onChange={(e) => onChange({ [keys.description]: e.target.value })}
      maxLength={2000}
      rows={2}
      className={`${inputClass} resize-none`}
      placeholder={`${label} description`}
    />
    <input
      value={metaTitle}
      onChange={(e) => onChange({ [keys.metaTitle]: e.target.value })}
      maxLength={255}
      className={inputClass}
      placeholder={`${label} meta title`}
    />
    <textarea
      value={metaDescription}
      onChange={(e) => onChange({ [keys.metaDescription]: e.target.value })}
      maxLength={320}
      rows={2}
      className={`${inputClass} resize-none`}
      placeholder={`${label} meta description`}
    />
  </div>
);

export default AddProjectDialog;