import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { BookOpen, Sprout, Leaf, Stethoscope, FlaskConical, Factory, Zap, Building2, Smartphone, Share2, Link as LinkIcon, ArrowRight, CalendarDays, MapPin, UserRound, UserPlus, ExternalLink, Image as ImageIcon, Mail, Target, TrendingUp, AlertCircle, Award, Layers, WalletCards, Zap as ViralIcon, Copy } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useI18n, type Lang } from "@/contexts/I18nContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import ProjectSeoHead from "@/components/project/ProjectSeoHead";
import ProjectPublicCard from "@/components/project/ProjectPublicCard";
import ProjectShareButtons from "@/components/project/ProjectShareButtons";
import ProjectQrCode from "@/components/project/ProjectQrCode";
import ProjectVisitorJourney from "@/components/project/ProjectVisitorJourney";
import { ViralShareModal } from "@/components/viral-share/ViralShareModal";
import { ViralShareCard } from "@/components/viral-share/ViralShareCard";
import { buildProjectAlternateLinks, buildProjectOgImageUrl, buildProjectQrCodeUrl, buildProjectSharePath, buildProjectShareUrl, getProjectLocalizedTitle, projectMatchesShareSlug } from "@/lib/projectShare";
import { useToast } from "@/hooks/use-toast";
import { appendReferralParam, captureReferralVisit, fetchMyReferralCode, getReferralVisitorId } from "@/lib/referralLoop";
import { fetchProjectVisibilityScore, recordInvestorInterest, recordProjectPublicView, recordProjectShare, type ProjectVisibilityScore } from "@/lib/visibilityScore";

const sectorIcons: Record<string, any> = {
  education: BookOpen,
  agriculture: Sprout,
  environment: Leaf,
  medical: Stethoscope,
  science: FlaskConical,
  industry: Factory,
  energy: Zap,
  urban: Building2,
  applications: Smartphone,
};

const labels = {
  ar: {
    loading: "جاري تحميل المشروع...",
    notFound: "المشروع غير موجود أو لم يعد متاحًا للمشاركة العامة.",
    back: "استعراض كل المشروعات",
    publicPage: "صفحة عامة للمشروع",
    platformName: "ابتكار",
    ogImageAlt: "صورة بطاقة مشاركة المشروع",
    shareCardPreview: "بطاقة المشاركة",
    shareCardPreviewDescription: "هذه هي البيانات التي تظهر عادة عند مشاركة الرابط على WhatsApp أو LinkedIn أو Facebook.",
    downloadCard: "تحميل بطاقة المشروع",
    qrHint: "تحتوي البطاقة على QR Code يقود مباشرة إلى صفحة المشروع العامة.",
    directLink: "الرابط المباشر",
    share: "مشاركة",
    copy: "نسخ الرابط",
    copied: "تم نسخ رابط المشاركة العام",
    sector: "القطاع",
    economy: "نوع الاقتصاد",
    countryCity: "الدولة / المدينة",
    projectStage: "مرحلة المشروع",
    fundingType: "نوع التمويل المطلوب",
    status: "حالة المشروع",
    author: "صاحب المشروع",
    region: "المنطقة",
    created: "تاريخ النشر",
    unknown: "غير محدد",
    openOriginal: "فتح صفحة المشروع داخل المنصة",
    viralTitle: "شارك المشروع واجعله يصل للمهتمين",
    viralDescription: "هذا الرابط العام مناسب للإرسال إلى المستثمرين، الحاضنات، جهات التمويل، LinkedIn، Facebook، WhatsApp ومجموعات رواد الأعمال.",
    shareLinkedIn: "شارك على LinkedIn",
    shareFacebook: "شارك على Facebook",
    shareWhatsApp: "شارك على WhatsApp",
    getQrCode: "احصل على QR Code",
    ctaTitle: "لديك مشروع ابتكاري؟",
    ctaDescription: "أنشئ صفحتك العامة وشاركها مع شبكتك لتجذب شركاء، داعمين وزوارًا جددًا.",
    ctaButton: "أضف مشروعك الآن",
    platformHint: "كل مشاركة قد تجلب زوارًا جددًا، وبعضهم يتحول إلى مستخدمين ومشاريع جديدة.",
    shortDescription: "وصف مختصر",
    detailedDescription: "وصف تفصيلي",
    mediaTitle: "صور أو شعار المشروع",
    strengths: "نقاط القوة",
    problem: "المشكلة التي يحلها المشروع",
    targetAudience: "الجمهور المستهدف",
    revenueModel: "نموذج الربح",
    contactOwner: "تواصل مع صاحب المشروع",
    noPublicMedia: "لم يضف صاحب المشروع صورًا أو شعارًا بعد.",
    noDetails: "لم يتم توفير هذه البيانات بعد.",
    similarProjects: "مشاريع مشابهة",
    similarProjectsDescription: "روابط داخلية تساعد الزائر ومحركات البحث على اكتشاف مشاريع قريبة من نفس القطاع أو الدولة.",
    noSimilarProjects: "لا توجد مشاريع مشابهة متاحة حاليًا.",
    visibilityScore: "نقاط الظهور",
    realVisits: "زيارات حقيقية",
    signupConversions: "تسجيلات من الرابط",
    investorInterest: "مستثمرون مهتمون",
    referredProjects: "مشاريع من إحالة",
    activeProject: "مشروع نشط",
    mostShared: "الأكثر مشاركة",
    mostViewed: "الأكثر مشاهدة",
    viralBadge: "انفجاري",
  },
  en: {
    loading: "Loading project...",
    notFound: "This project was not found or is no longer publicly shareable.",
    back: "Browse all projects",
    publicPage: "Public project page",
    platformName: "Ibtekar",
    ogImageAlt: "Project sharing card image",
    shareCardPreview: "Sharing card",
    shareCardPreviewDescription: "These are the details that usually appear when the link is shared on WhatsApp, LinkedIn or Facebook.",
    downloadCard: "Download project card",
    qrHint: "The card includes a QR code that points directly to the project public page.",
    directLink: "Direct link",
    share: "Share",
    copy: "Copy link",
    copied: "Public share link copied",
    sector: "Sector",
    economy: "Economy type",
    countryCity: "Country / city",
    projectStage: "Project stage",
    fundingType: "Funding type needed",
    status: "Project status",
    author: "Project owner",
    region: "Region",
    created: "Published",
    unknown: "Not specified",
    openOriginal: "Open project inside the platform",
    viralTitle: "Share this project with the right audience",
    viralDescription: "This public link is ready for investors, incubators, funders, LinkedIn, Facebook, WhatsApp and entrepreneurship communities.",
    shareLinkedIn: "Share on LinkedIn",
    shareFacebook: "Share on Facebook",
    shareWhatsApp: "Share on WhatsApp",
    getQrCode: "Get QR Code",
    ctaTitle: "Have an innovation project?",
    ctaDescription: "Create your own public project page and share it with your network to attract partners, backers and new visitors.",
    ctaButton: "Add your project now",
    platformHint: "Every share can bring new visitors, and some of them become users and publish new projects.",
    shortDescription: "Short description",
    detailedDescription: "Detailed description",
    mediaTitle: "Project images or logo",
    strengths: "Strengths",
    problem: "Problem solved",
    targetAudience: "Target audience",
    revenueModel: "Revenue model",
    contactOwner: "Contact the project owner",
    noPublicMedia: "The project owner has not added public images or a logo yet.",
    noDetails: "This information has not been provided yet.",
    similarProjects: "Similar projects",
    similarProjectsDescription: "Internal links help visitors and search engines discover projects from the same sector or country.",
    noSimilarProjects: "No similar projects are available yet.",
    visibilityScore: "Visibility score",
    realVisits: "Real visits",
    signupConversions: "Link signups",
    investorInterest: "Interested investors",
    referredProjects: "Referred projects",
    activeProject: "Active project",
    mostShared: "Most shared",
    mostViewed: "Most viewed",
    viralBadge: "Viral",
  },
  fr: {
    loading: "Chargement du projet...",
    notFound: "Ce projet est introuvable ou n’est plus disponible publiquement.",
    back: "Parcourir tous les projets",
    publicPage: "Page publique du projet",
    platformName: "Ibtekar",
    ogImageAlt: "Image de la carte de partage du projet",
    shareCardPreview: "Carte de partage",
    shareCardPreviewDescription: "Ce sont les informations qui apparaissent généralement lorsque le lien est partagé sur WhatsApp, LinkedIn ou Facebook.",
    downloadCard: "Télécharger la carte du projet",
    qrHint: "La carte inclut un QR code qui mène directement à la page publique du projet.",
    directLink: "Lien direct",
    share: "Partager",
    copy: "Copier le lien",
    copied: "Lien public copié",
    sector: "Secteur",
    economy: "Type d’économie",
    countryCity: "Pays / ville",
    projectStage: "Phase du projet",
    fundingType: "Type de financement demandé",
    status: "Statut du projet",
    author: "Porteur du projet",
    region: "Région",
    created: "Publié le",
    unknown: "Non spécifié",
    openOriginal: "Ouvrir le projet dans la plateforme",
    viralTitle: "Partagez ce projet avec les bonnes personnes",
    viralDescription: "Ce lien public est prêt pour les investisseurs, incubateurs, financeurs, LinkedIn, Facebook, WhatsApp et communautés entrepreneuriales.",
    shareLinkedIn: "Partager sur LinkedIn",
    shareFacebook: "Partager sur Facebook",
    shareWhatsApp: "Partager sur WhatsApp",
    getQrCode: "Obtenir le QR Code",
    ctaTitle: "Vous avez un projet innovant ?",
    ctaDescription: "Créez votre page publique et partagez-la avec votre réseau pour attirer partenaires, soutiens et nouveaux visiteurs.",
    ctaButton: "Ajouter votre projet",
    platformHint: "Chaque partage peut attirer de nouveaux visiteurs, dont certains deviennent utilisateurs et publient de nouveaux projets.",
    shortDescription: "Description courte",
    detailedDescription: "Description détaillée",
    mediaTitle: "Images ou logo du projet",
    strengths: "Points forts",
    problem: "Problème résolu",
    targetAudience: "Public cible",
    revenueModel: "Modèle de revenus",
    contactOwner: "Contacter le porteur du projet",
    noPublicMedia: "Le porteur du projet n’a pas encore ajouté d’images publiques ou de logo.",
    noDetails: "Cette information n’a pas encore été fournie.",
    similarProjects: "Projets similaires",
    similarProjectsDescription: "Les liens internes aident les visiteurs et les moteurs de recherche à découvrir des projets du même secteur ou pays.",
    noSimilarProjects: "Aucun projet similaire n’est disponible pour le moment.",
    visibilityScore: "Score de visibilité",
    realVisits: "Visites réelles",
    signupConversions: "Inscriptions via le lien",
    investorInterest: "Investisseurs intéressés",
    referredProjects: "Projets par parrainage",
    activeProject: "Projet actif",
    mostShared: "Le plus partagé",
    mostViewed: "Le plus vu",
    viralBadge: "Viral",
  },
} satisfies Record<Lang, Record<string, string>>;

const inferLangFromPath = (pathname: string): Lang => {
  if (pathname.startsWith("/en/")) return "en";
  if (pathname.startsWith("/fr/")) return "fr";
  return "ar";
};

const truncate = (value: string, maxLength = 155) => {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 1).trim()}…`;
};

const pickFirstString = (project: Record<string, any>, keys: string[]) => {
  for (const key of keys) {
    const value = project[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return "";
};

const normalizeList = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value
      .flatMap((item) => (typeof item === "string" ? item.split(/[\n,]+/) : []))
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(/[\n,]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
};

const getImageUrls = (project: Record<string, any>) => {
  const explicitImages = [project.logo_url, project.logo, project.image_url, project.cover_image, project.cover_url, project.thumbnail_url];
  const attachmentImages = Array.isArray(project.attachments)
    ? project.attachments.filter((url: unknown): url is string => typeof url === "string" && /\.(png|jpe?g|gif|webp|svg)(\?|#|$)/i.test(url))
    : [];

  return [...explicitImages, ...attachmentImages]
    .filter((url): url is string => typeof url === "string" && url.trim().length > 0)
    .map((url) => url.trim());
};

const toAbsoluteUrl = (value: string, origin: string) => {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("//")) return `${window.location.protocol}${value}`;
  return `${origin}${value.startsWith("/") ? value : `/${value}`}`;
};

const getProjectOpenGraphImageUrl = (project: Record<string, any>, routeLang: Lang) => {
  const explicitOgImage = pickFirstString(project, [
    `og_image_url_${routeLang}`,
    `og_image_${routeLang}`,
    "og_image_url",
    "og_image",
  ]);

  if (explicitOgImage) {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return toAbsoluteUrl(explicitOgImage, origin);
  }

  return buildProjectOgImageUrl(project, routeLang);
};

const getMailtoHref = (project: Record<string, any>, subject: string) => {
  const email = pickFirstString(project, ["author_email", "contact_email", "email", "owner_email"]);
  if (email) return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
  return "/contact";
};

const setMetaContent = (selector: string, attribute: "name" | "property", key: string, content: string) => {
  let element = document.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.content = content;
};

const setLinkHref = (selector: string, rel: string, href: string, extraAttributes: Record<string, string> = {}) => {
  let element = document.querySelector<HTMLLinkElement>(selector);
  if (!element) {
    element = document.createElement("link");
    element.rel = rel;
    Object.entries(extraAttributes).forEach(([key, value]) => element?.setAttribute(key, value));
    document.head.appendChild(element);
  }
  element.href = href;
  Object.entries(extraAttributes).forEach(([key, value]) => element?.setAttribute(key, value));
};


const localizedFieldKeys = (base: string, lang: Lang) => {
  const fallbackOrder: Record<Lang, Lang[]> = {
    ar: ["ar", "en", "fr"],
    en: ["en", "ar", "fr"],
    fr: ["fr", "en", "ar"],
  };

  return fallbackOrder[lang].map((code) => `${base}_${code}`);
};

const pickLocalizedProjectString = (project: Record<string, any>, base: string, lang: Lang, fallbackKeys: string[] = []) =>
  pickFirstString(project, [...localizedFieldKeys(base, lang), base, ...fallbackKeys]);

const getLocalizedProjectDescription = (project: Record<string, any>, lang: Lang) =>
  pickLocalizedProjectString(project, "description", lang, ["short_description", "summary"]);

const getLocalizedProjectMeta = (project: Record<string, any>, base: "meta_title" | "meta_description", lang: Lang) =>
  pickLocalizedProjectString(project, base, lang);

const PublicProjectSharePage = () => {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const { lang, setLang, t } = useI18n();
  const { toast } = useToast();
  const routeLang = useMemo(() => inferLangFromPath(location.pathname), [location.pathname]);
  const text = labels[routeLang];

  const [project, setProject] = useState<any>(null);
  const [allProjects, setAllProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [myReferralCode, setMyReferralCode] = useState("");
  const [visibilityScore, setVisibilityScore] = useState<ProjectVisibilityScore | null>(null);
  const [showViralModal, setShowViralModal] = useState(false);

  useEffect(() => {
    if (lang !== routeLang) setLang(routeLang);
  }, [lang, routeLang, setLang]);

  const fetchProject = useCallback(async () => {
    if (!slug) return;
    setLoading(true);

    const decodedSlug = decodeURIComponent(slug);
    const directIdResult = await mysql.from("projects").select("*").eq("id", decodedSlug).maybeSingle();
    const { data } = await mysql.from("projects").select("*").order("created_at", { ascending: false }).limit(250);
    const projectList = data || [];
    setAllProjects(projectList);

    if (directIdResult.data) {
      setProject(directIdResult.data);
      setLoading(false);
      return;
    }

    const matchedProject = projectList.find((item: any) => projectMatchesShareSlug(item, decodedSlug));
    setProject(matchedProject || null);
    setLoading(false);
  }, [slug]);

  useEffect(() => {
    void fetchProject();
  }, [fetchProject]);

  useEffect(() => {
    if (!project?.id) return;
    void captureReferralVisit({ projectId: String(project.id), source: "project_share" });
    const hasReferral = typeof window !== "undefined" && (new URLSearchParams(window.location.search).has("ref") || Boolean(localStorage.getItem("ibtekar_referral_code")));
    if (!hasReferral) {
      void recordProjectPublicView({ projectId: String(project.id), visitorId: getReferralVisitorId(), source: "public_project" });
    }
  }, [project?.id]);

  useEffect(() => {
    void fetchMyReferralCode().then((code) => { if (code) setMyReferralCode(code); });
  }, []);

  useEffect(() => {
    if (!project?.id) return;
    void fetchProjectVisibilityScore(String(project.id)).then(setVisibilityScore);
  }, [project?.id]);

  const canonicalShareUrl = project ? buildProjectShareUrl(project, routeLang) : "";
  const shareUrl = myReferralCode ? appendReferralParam(canonicalShareUrl, myReferralCode) : canonicalShareUrl;
  const localizedShareUrls = project ? buildProjectAlternateLinks(project) : null;
  const SectorIcon = project ? sectorIcons[project.sector] || BookOpen : BookOpen;
  const projectTitle = project ? getProjectLocalizedTitle(project, routeLang) : "";
  const projectDescription = project ? getLocalizedProjectDescription(project, routeLang) : "";
  const seoTitle = project
    ? getLocalizedProjectMeta(project, "meta_title", routeLang) || `${projectTitle} | ${text.publicPage} | Ibtekar`
    : text.publicPage;
  const seoDescription = project
    ? getLocalizedProjectMeta(project, "meta_description", routeLang) || truncate(projectDescription || text.viralDescription)
    : text.viralDescription;
  const seoImageUrl = project ? getProjectOpenGraphImageUrl(project, routeLang) : "";
  const similarProjects = useMemo(() => {
    if (!project) return [];
    return allProjects
      .filter((item) => item.id !== project.id)
      .map((item) => {
        const sameSector = item.sector && item.sector === project.sector ? 2 : 0;
        const sameCountry = item.country && item.country === project.country ? 1 : 0;
        return { project: item, score: sameSector + sameCountry };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((item) => item.project);
  }, [allProjects, project]);

  useEffect(() => {
    if (!project || !shareUrl || !localizedShareUrls || typeof document === "undefined") return;

    const previousTitle = document.title;
    const previousDescription = document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content || "";
    const pageTitle = seoTitle;
    const previousHtmlLang = document.documentElement.lang;

    document.title = pageTitle;
    document.documentElement.lang = routeLang;
    setMetaContent('meta[name="description"]', "name", "description", seoDescription);
    setMetaContent('meta[property="og:title"]', "property", "og:title", pageTitle);
    setMetaContent('meta[property="og:description"]', "property", "og:description", seoDescription);
    setMetaContent('meta[property="og:type"]', "property", "og:type", "website");
    setMetaContent('meta[property="og:url"]', "property", "og:url", canonicalShareUrl);
    setMetaContent('meta[property="og:site_name"]', "property", "og:site_name", text.platformName);
    setMetaContent('meta[property="og:locale"]', "property", "og:locale", routeLang === "ar" ? "ar_EG" : routeLang === "fr" ? "fr_FR" : "en_US");
    setMetaContent('meta[name="twitter:card"]', "name", "twitter:card", "summary_large_image");
    setMetaContent('meta[name="twitter:title"]', "name", "twitter:title", pageTitle);
    setMetaContent('meta[name="twitter:description"]', "name", "twitter:description", seoDescription);
    setMetaContent('meta[name="twitter:url"]', "name", "twitter:url", canonicalShareUrl);

    if (seoImageUrl) {
      setMetaContent('meta[property="og:image"]', "property", "og:image", seoImageUrl);
      setMetaContent('meta[property="og:image:secure_url"]', "property", "og:image:secure_url", seoImageUrl);
      setMetaContent('meta[property="og:image:width"]', "property", "og:image:width", "1200");
      setMetaContent('meta[property="og:image:height"]', "property", "og:image:height", "630");
      setMetaContent('meta[property="og:image:alt"]', "property", "og:image:alt", `${pageTitle} - ${text.ogImageAlt}`);
      setMetaContent('meta[name="twitter:image"]', "name", "twitter:image", seoImageUrl);
      setMetaContent('meta[name="twitter:image:alt"]', "name", "twitter:image:alt", `${pageTitle} - ${text.ogImageAlt}`);
    }

    setLinkHref('link[rel="canonical"]', "canonical", canonicalShareUrl);
    setLinkHref('link[rel="alternate"][hreflang="ar"]', "alternate", localizedShareUrls.ar, { hreflang: "ar" });
    setLinkHref('link[rel="alternate"][hreflang="en"]', "alternate", localizedShareUrls.en, { hreflang: "en" });
    setLinkHref('link[rel="alternate"][hreflang="fr"]', "alternate", localizedShareUrls.fr, { hreflang: "fr" });
    setLinkHref('link[rel="alternate"][hreflang="x-default"]', "alternate", localizedShareUrls["x-default"], { hreflang: "x-default" });

    const localeAlternates = routeLang === "ar" ? ["en_US", "fr_FR"] : routeLang === "en" ? ["ar_EG", "fr_FR"] : ["ar_EG", "en_US"];
    document.querySelectorAll('meta[property="og:locale:alternate"][data-project-share-seo="true"]').forEach((node) => node.remove());
    localeAlternates.forEach((locale) => {
      const element = document.createElement("meta");
      element.setAttribute("property", "og:locale:alternate");
      element.setAttribute("data-project-share-seo", "true");
      element.content = locale;
      document.head.appendChild(element);
    });

    return () => {
      document.title = previousTitle;
      document.documentElement.lang = previousHtmlLang;
      if (previousDescription) {
        setMetaContent('meta[name="description"]', "name", "description", previousDescription);
      }
    };
  }, [localizedShareUrls, project, routeLang, seoDescription, seoImageUrl, seoTitle, shareUrl, canonicalShareUrl, text.ogImageAlt, text.platformName]);

  const copyLink = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    toast({ title: text.copied });
    if (project?.id) void recordProjectShare({ projectId: String(project.id), platform: "copy_link" });
  };

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedTitle = encodeURIComponent(projectTitle || text.publicPage);
  const socialShareLinks = shareUrl
    ? [
        { label: text.shareLinkedIn, platform: "linkedin", href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}` },
        { label: text.shareFacebook, platform: "facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}` },
        { label: text.shareWhatsApp, platform: "whatsapp", href: `https://wa.me/?text=${encodedTitle}%20${encodedUrl}` },
      ]
    : [];

  const shortDescription = projectDescription ? truncate(projectDescription, 220) : text.noDetails;
  const detailedDescription = project
    ? pickLocalizedProjectString(project, "detailed_description", routeLang, ["long_description", "full_description", "details", "description"]) || text.noDetails
    : text.noDetails;
  const countryCity = project
    ? [project.country ? t(`country.${project.country}`) : "", project.city || project.region || ""].filter(Boolean).join(" / ") || text.unknown
    : text.unknown;
  const projectStage = project
    ? pickFirstString(project, ["stage", "project_stage", "phase", "development_stage"]) || (project.status ? t(`status.${project.status}`) : text.unknown)
    : text.unknown;
  const fundingType = project
    ? pickFirstString(project, ["funding_type", "required_funding_type", "funding_need", "investment_type", "finance_type"]) || text.unknown
    : text.unknown;
  const imageUrls = project ? getImageUrls(project) : [];
  const strengths = project ? normalizeList(project.strengths || project.advantages || project.competitive_advantages || project.value_proposition) : [];
  const problemSolved = project ? pickLocalizedProjectString(project, "problem", routeLang, ["problem_statement", "solves", "solution_problem"]) || text.noDetails : text.noDetails;
  const targetAudience = project ? pickLocalizedProjectString(project, "target_audience", routeLang, ["audience", "customers", "beneficiaries", "market_segment"]) || text.noDetails : text.noDetails;
  const revenueModel = project ? pickLocalizedProjectString(project, "revenue_model", routeLang, ["business_model", "monetization_model", "profit_model"]) || text.noDetails : text.noDetails;
  const contactHref = project ? getMailtoHref(project, `${text.contactOwner}: ${projectTitle}`) : "/contact";
  const downloadCardUrl = seoImageUrl ? `${seoImageUrl}${seoImageUrl.includes("?") ? "&" : "?"}download=1` : "";
  const qrCodeUrl = project ? buildProjectQrCodeUrl(project, routeLang) : "";
  const downloadQrCodeUrl = qrCodeUrl ? `${qrCodeUrl}${qrCodeUrl.includes("?") ? "&" : "?"}download=1` : "";
  const visibilityBadges = visibilityScore ? [
    visibilityScore.badges?.active_project ? text.activeProject : "",
    visibilityScore.badges?.most_shared ? text.mostShared : "",
    visibilityScore.badges?.most_viewed ? text.mostViewed : "",
  ].filter(Boolean) : [];

  const handleContactOwner = () => {
    if (!project?.id) return;
    void recordInvestorInterest({ projectId: String(project.id), visitorId: getReferralVisitorId() }).then((result) => {
      const nextScore = result?.data?.score;
      if (nextScore) setVisibilityScore(nextScore);
    });
  };

  const handleShareAction = (platform: string) => {
    if (!project?.id) return;
    void recordProjectShare({ projectId: String(project.id), platform });
  };

  if (loading) {
    return <div className="flex justify-center py-20 text-muted-foreground">{text.loading}</div>;
  }

  if (!project) {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <p className="text-lg text-muted-foreground mb-6">{text.notFound}</p>
        <Link to="/projects" className="text-primary hover:underline">{text.back}</Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <ProjectSeoHead
        title={projectTitle}
        description={seoDescription}
        author={project.author_name}
        dateCreated={project.created_at}
        dateModified={project.updated_at}
        url={canonicalShareUrl}
        image={seoImageUrl}
        sector={project.sector ? t(`sector.${project.sector}`) : undefined}
        country={project.country ? t(`country.${project.country}`) : undefined}
        city={project.city || project.region}
        stage={projectStage}
        fundingType={fundingType}
        status={project.status}
        projectType={pickFirstString(project, ["schema_type", "structured_data_type", "project_schema_type", "project_type", "type"])}
        project={project}
        lang={routeLang}
        alternateUrls={localizedShareUrls || undefined}
        breadcrumbs={[
          { name: text.back, url: `${window.location.origin}${routeLang === "ar" ? "" : `/${routeLang}`}/projects` },
          { name: projectTitle, url: shareUrl },
        ]}
        relatedProjects={similarProjects.map((item) => ({
          name: getProjectLocalizedTitle(item, routeLang),
          url: buildProjectShareUrl(item, routeLang),
          description: getLocalizedProjectDescription(item, routeLang),
        }))}
      />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link to="/projects" className="inline-flex items-center gap-2 text-primary hover:underline text-sm">
          <ArrowRight className="w-4 h-4" />
          {text.back}
        </Link>
        <span className="inline-flex w-fit items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
          {text.publicPage}
        </span>
      </div>

      <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-md">
        <div className="bg-gradient-to-br from-primary/15 via-background to-background p-8 md:p-10">
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-background/80 px-3 py-1.5 text-sm text-muted-foreground border border-border">
              <SectorIcon className="h-4 w-4 text-primary" />
              {project.sector ? t(`sector.${project.sector}`) : text.unknown}
            </span>
            {project.status && (
              <span className="rounded-full bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary">
                {t(`status.${project.status}`)}
              </span>
            )}
            {visibilityBadges.map((badge) => (
              <span key={badge} className="rounded-full bg-amber-500/10 px-3 py-1.5 text-sm font-medium text-amber-700 dark:text-amber-300">
                {badge}
              </span>
            ))}
          </div>

          <h1 className="max-w-4xl text-3xl font-bold leading-tight text-foreground md:text-5xl">
            {projectTitle}
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-8 text-muted-foreground md:text-lg">
            {projectDescription || text.noDetails}
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild className="gap-2">
              <a href={contactHref} onClick={handleContactOwner}>
                <Mail className="h-4 w-4" />
                {text.contactOwner}
              </a>
            </Button>
            <Button variant="outline" onClick={copyLink} className="gap-2">
              <Share2 className="h-4 w-4" />
              {text.share}
            </Button>
            <Button variant="outline" onClick={() => setShowViralModal(true)} className="gap-2">
              <ViralIcon className="h-4 w-4" />
              {text.viralBadge || "انفجاري"}
            </Button>
          </div>
        </div>

        <div className="grid gap-4 border-t border-border p-6 md:grid-cols-2 lg:grid-cols-3">
          <InfoItem label={text.author} value={project.author_name || text.unknown} icon={<UserRound className="h-4 w-4" />} />
          <InfoItem label={text.sector} value={project.sector ? t(`sector.${project.sector}`) : text.unknown} icon={<SectorIcon className="h-4 w-4" />} />
          <InfoItem label={text.countryCity} value={countryCity} icon={<MapPin className="h-4 w-4" />} />
          <InfoItem label={text.projectStage} value={projectStage} icon={<Layers className="h-4 w-4" />} />
          <InfoItem label={text.fundingType} value={fundingType} icon={<WalletCards className="h-4 w-4" />} />
          <InfoItem label={text.status} value={project.status ? t(`status.${project.status}`) : text.unknown} />
          <InfoItem label={text.economy} value={project.economy ? t(`economy.${project.economy}`) : text.unknown} />
          <InfoItem label={text.created} value={project.created_at ? new Date(project.created_at).toLocaleDateString(routeLang === "ar" ? "ar-EG" : routeLang) : text.unknown} icon={<CalendarDays className="h-4 w-4" />} />
        </div>
      </section>

      {visibilityScore && visibilityScore.total_score > 0 && (
        <section className="mt-6 rounded-3xl border border-primary/20 bg-primary/5 p-6 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-foreground">{text.visibilityScore}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{visibilityBadges.join(" • ") || text.activeProject}</p>
            </div>
            <div className="text-3xl font-bold text-primary">{visibilityScore.total_score}</div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <InfoItem label={text.realVisits} value={`${visibilityScore.visit_count} / +${visibilityScore.visit_points}`} />
            <InfoItem label={text.signupConversions} value={`${visibilityScore.signup_count} / +${visibilityScore.signup_points}`} />
            <InfoItem label={text.investorInterest} value={`${visibilityScore.investor_interest_count} / +${visibilityScore.investor_interest_points}`} />
            <InfoItem label={text.referredProjects} value={`${visibilityScore.referred_project_count} / +${visibilityScore.referred_project_points}`} />
          </div>
        </section>
      )}

      <section className="mt-6 grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="space-y-6">
          <DetailCard title={text.shortDescription} icon={<BookOpen className="h-5 w-5" />}>
            <p className="leading-8 text-muted-foreground">{shortDescription}</p>
          </DetailCard>

          <DetailCard title={text.detailedDescription} icon={<Layers className="h-5 w-5" />}>
            <p className="whitespace-pre-line leading-8 text-muted-foreground">{detailedDescription}</p>
          </DetailCard>

          <div className="grid gap-6 md:grid-cols-2">
            <DetailCard title={text.problem} icon={<AlertCircle className="h-5 w-5" />}>
              <p className="leading-7 text-muted-foreground">{problemSolved}</p>
            </DetailCard>
            <DetailCard title={text.targetAudience} icon={<Target className="h-5 w-5" />}>
              <p className="leading-7 text-muted-foreground">{targetAudience}</p>
            </DetailCard>
          </div>

          <DetailCard title={text.revenueModel} icon={<TrendingUp className="h-5 w-5" />}>
            <p className="leading-7 text-muted-foreground">{revenueModel}</p>
          </DetailCard>
        </div>

        <div className="space-y-6">
          <DetailCard title={text.mediaTitle} icon={<ImageIcon className="h-5 w-5" />}>
            {imageUrls.length > 0 ? (
              <div className="grid gap-3">
                {imageUrls.slice(0, 4).map((url, index) => (
                  <a key={url} href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl border border-border bg-muted/40">
                    <img src={url} alt={`${projectTitle} ${index + 1}`} className="h-44 w-full object-cover transition-transform hover:scale-[1.02]" />
                  </a>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
                <ImageIcon className="mx-auto mb-3 h-8 w-8 opacity-50" />
                {text.noPublicMedia}
              </div>
            )}
          </DetailCard>

          <DetailCard title={text.strengths} icon={<Award className="h-5 w-5" />}>
            {strengths.length > 0 ? (
              <ul className="space-y-2">
                {strengths.map((item) => (
                  <li key={item} className="rounded-xl bg-primary/5 px-3 py-2 text-sm leading-6 text-foreground">{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{text.noDetails}</p>
            )}
          </DetailCard>

          <div className="rounded-3xl border border-primary/20 bg-primary/5 p-6">
            <h2 className="text-lg font-semibold text-foreground">{text.contactOwner}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{project.author_name || text.unknown}</p>
            <Button asChild className="mt-4 w-full gap-2">
              <a href={contactHref} onClick={handleContactOwner}>
                <Mail className="h-4 w-4" />
                {text.contactOwner}
              </a>
            </Button>
          </div>
        </div>
      </section>

      <section className="mt-6 grid gap-4 rounded-3xl border border-border bg-card p-6 shadow-sm lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="text-xl font-semibold text-foreground">{text.viralTitle}</h2>
          <p className="mt-3 leading-7 text-muted-foreground">{text.viralDescription}</p>
          <p className="mt-3 text-sm text-primary">{text.platformHint}</p>
        </div>
        <div className="flex flex-col gap-3">
          <ProjectPublicCard
            imageUrl={seoImageUrl}
            imageAlt={`${projectTitle} ${text.ogImageAlt}`}
            platformName={text.platformName}
            title={seoTitle}
            description={seoDescription}
            directLinkLabel={text.directLink}
            directLink={shareUrl}
          />
          <ProjectShareButtons
            links={socialShareLinks}
            downloadCardUrl={downloadCardUrl}
            downloadCardLabel={text.downloadCard}
            cardFilename={`${decodeURIComponent(slug || "project")}-share-card.svg`}
            onShare={handleShareAction}
          />
          <ProjectQrCode
            qrCodeUrl={qrCodeUrl}
            downloadQrCodeUrl={downloadQrCodeUrl}
            downloadLabel={text.getQrCode}
            hint={text.qrHint}
            filename={`${decodeURIComponent(slug || "project")}-qr-code.svg`}
          />
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-5">
          <h2 className="text-xl font-semibold text-foreground">{text.similarProjects}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{text.similarProjectsDescription}</p>
        </div>
        {similarProjects.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {similarProjects.map((item) => (
              <Link
                key={item.id}
                to={buildProjectSharePath(item, routeLang)}
                className="rounded-2xl border border-border bg-background p-4 transition hover:border-primary/50 hover:bg-primary/5"
              >
                <div className="mb-2 text-sm text-primary">{item.sector ? t(`sector.${item.sector}`) : text.publicPage}</div>
                <h3 className="line-clamp-2 font-semibold text-foreground">{getProjectLocalizedTitle(item, routeLang)}</h3>
                <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">{getLocalizedProjectDescription(item, routeLang) || text.noDetails}</p>
              </Link>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-muted/30 p-5 text-sm text-muted-foreground">{text.noSimilarProjects}</p>
        )}
      </section>

      <ProjectVisitorJourney
        projectId={String(project.id)}
        lang={routeLang}
        contactHref={contactHref}
        projectTitle={projectTitle}
        onLeadSubmitted={() => {
          void fetchProjectVisibilityScore(String(project.id)).then((score) => {
            if (score) setVisibilityScore(score);
          });
        }}
      />

      <section className="mt-6 rounded-3xl border border-primary/20 bg-primary/5 p-6 text-center">
        <h2 className="text-2xl font-bold text-foreground">{text.ctaTitle}</h2>
        <p className="mx-auto mt-3 max-w-2xl leading-7 text-muted-foreground">{text.ctaDescription}</p>
        <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild className="gap-2">
            <Link to="/projects?source=public_project_cta" onClick={() => handleShareAction("cta_add_project") }>
              <UserPlus className="h-4 w-4" />
              {text.ctaButton}
            </Link>
          </Button>
          <Button asChild variant="outline" className="gap-2">
            <Link to={routeLang === "fr" ? "/fr/projets-tendance" : routeLang === "en" ? "/en/trending-projects" : "/trending-projects"} onClick={() => handleShareAction("cta_browse_trending") }>
              <TrendingUp className="h-4 w-4" />
              {text.similarProjects}
            </Link>
          </Button>
          <Button asChild variant="ghost" className="gap-2">
            <Link to={`/project/${project.id}`}>
              <ExternalLink className="h-4 w-4" />
              {text.openOriginal}
            </Link>
          </Button>
        </div>
      </section>

      {/* Viral Share Card */}
      <ViralShareCard
        project={{
          id: project.id,
          title: projectTitle,
          description: projectDescription,
          imageUrl: seoImageUrl,
          sector: project.sector,
          stage: projectStage,
          country: project.country,
          authorName: project.author_name,
        }}
        shareUrl={shareUrl}
        lang={routeLang}
        referralCode={myReferralCode}
        onShare={handleShareAction}
      />
    </div>

    {/* Viral Share Modal */}
    <ViralShareModal
      isOpen={showViralModal}
      onClose={() => setShowViralModal(false)}
      project={{
        id: project.id,
        title: projectTitle,
        description: projectDescription,
        imageUrl: seoImageUrl,
        sector: project.sector,
        stage: projectStage,
        country: project.country,
        authorName: project.author_name,
      }}
      canonicalUrl={canonicalShareUrl}
      lang={routeLang}
      referralCode={myReferralCode}
      onShare={handleShareAction}
    />
  );
};

const DetailCard = ({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) => (
  <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
    <div className="mb-4 flex items-center gap-2 text-lg font-semibold text-foreground">
      <span className="text-primary">{icon}</span>
      <h2>{title}</h2>
    </div>
    {children}
  </section>
);

const InfoItem = ({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) => (
  <div className="rounded-2xl border border-border bg-background p-4">
    <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
      {icon}
      <span>{label}</span>
    </div>
    <div className="font-medium text-foreground">{value}</div>
  </div>
);

export default PublicProjectSharePage;
