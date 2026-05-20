import { useState, useEffect, useCallback } from "react";
import {
  X, Share2, Copy, Check, Twitter, Linkedin, Facebook,
  MessageCircle, Mail, Download, QrCode, Gift, ExternalLink,
  TrendingUp, Users, Zap, Award, Star, Heart,
  ChevronRight, CopyCheck, Link2, ShareAndEarn
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { appendReferralParam } from "@/lib/referralLoop";

export type ViralShareLang = "ar" | "en" | "fr";

export interface ViralShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: {
    id: string | number;
    title: string;
    description?: string;
    imageUrl?: string;
    sector?: string;
    stage?: string;
    country?: string;
    authorName?: string;
  };
  canonicalUrl: string;
  lang?: ViralShareLang;
  referralCode?: string;
  onShare?: (platform: string) => void;
}

const translations = {
  ar: {
    title: "جعل المشروع انفجاري",
    description: "شارك مشروعك مع العالم وحقق انتشاراً واسعاً",
    shareNow: "شارك الآن",
    copyLink: "نسخ الرابط",
    copied: "تم النسخ!",
    download: "تحميل",
    scanQR: "مسح QR",
    shareTo: "مشاركة على",
    myReferrals: "إحالاتي",
    stats: "الإحصائيات",
    rewards: "المكافآت",
    earnPoints: "اكسب نقاط مع كل مشاركة",
    pointsPerShare: "نقطة لكل مشاركة",
    pointsPerSignup: "نقطة لكل تسجيل",
    pointsPerProject: "نقطة لكل مشروع جديد",
    totalPoints: "مجموع النقاط",
    totalShares: "مجموع المشاركات",
    totalReferrals: "مجموع الإحالات",
    yourReferralLink: "رابط الإحالة الخاص بك",
    shareMessage: "رسالة المشاركة",
    customize: "تخصيص",
    viralMode: "الوضع الانفجاري",
    track: "تتبع الأداء",
    shareCount: "عدد المشاركات",
    viewCount: "عدد المشاهدات",
    conversionRate: "معدل التحويل",
    topPerformers: "الأفضل أداء",
    recentActivity: "النشاط الأخير",
    levelUp: "ارتقِ لمستوى أعلى",
    nextReward: "المكافأة التالية",
    share: "مشاركة",
    views: "مشاهدات",
    referrals: "إحالات",
    points: "نقطة",
    active: "نشط",
    shareProject: "شارك المشروع",
    makeViral: "اجعله انفجاري!",
    step1: "اختر منصة",
    step2: "شارك الرابط",
    step3: "اكسب نقاط",
    howItWorks: "كيف يعمل؟",
  },
  en: {
    title: "Make Your Project Go Viral",
    description: "Share your project with the world and achieve massive reach",
    shareNow: "Share Now",
    copyLink: "Copy Link",
    copied: "Copied!",
    download: "Download",
    scanQR: "Scan QR",
    shareTo: "Share to",
    myReferrals: "My Referrals",
    stats: "Statistics",
    rewards: "Rewards",
    earnPoints: "Earn points with every share",
    pointsPerShare: "pts per share",
    pointsPerSignup: "pts per signup",
    pointsPerProject: "pts per project",
    totalPoints: "Total Points",
    totalShares: "Total Shares",
    totalReferrals: "Total Referrals",
    yourReferralLink: "Your referral link",
    shareMessage: "Share message",
    customize: "Customize",
    viralMode: "Viral Mode",
    track: "Track Performance",
    shareCount: "Share count",
    viewCount: "View count",
    conversionRate: "Conversion rate",
    topPerformers: "Top performers",
    recentActivity: "Recent activity",
    levelUp: "Level up",
    nextReward: "Next reward",
    share: "share",
    views: "views",
    referrals: "referrals",
    points: "pts",
    active: "Active",
    shareProject: "Share Project",
    makeViral: "Make it Viral!",
    step1: "Choose platform",
    step2: "Share link",
    step3: "Earn points",
    howItWorks: "How it works?",
  },
  fr: {
    title: "Rendre votre projet viral",
    description: "Partagez votre projet avec le monde et atteignez un large public",
    shareNow: "Partager",
    copyLink: "Copier le lien",
    copied: "Copié!",
    download: "Télécharger",
    scanQR: "Scanner QR",
    shareTo: "Partager sur",
    myReferrals: "Mes parrainages",
    stats: "Statistiques",
    rewards: "Récompenses",
    earnPoints: "Gagnez des points à chaque partage",
    pointsPerShare: "pts par partage",
    pointsPerSignup: "pts par inscription",
    pointsPerProject: "pts par projet",
    totalPoints: "Total des points",
    totalShares: "Total des partages",
    totalReferrals: "Total des parrainages",
    yourReferralLink: "Votre lien de parrainage",
    shareMessage: "Message de partage",
    customize: "Personnaliser",
    viralMode: "Mode Viral",
    track: "Suivre la performance",
    shareCount: "Nombre de partages",
    viewCount: "Nombre de vues",
    conversionRate: "Taux de conversion",
    topPerformers: "Meilleurs résultats",
    recentActivity: "Activité récente",
    levelUp: "Monter de niveau",
    nextReward: "Prochaine récompense",
    share: "partage",
    views: "vues",
    referrals: "parrainages",
    points: "pts",
    active: "Actif",
    shareProject: "Partager le projet",
    makeViral: "Le rendre viral!",
    step1: "Choisir plateforme",
    step2: "Partager le lien",
    step3: "Gagner des points",
    howItWorks: "Comment ça marche?",
  },
};

const socialPlatforms = [
  {
    name: "WhatsApp",
    icon: MessageCircle,
    color: "bg-green-500 hover:bg-green-600 text-white",
    bgHover: "hover:bg-green-50",
    canTrack: true,
  },
  {
    name: "LinkedIn",
    icon: Linkedin,
    color: "bg-blue-600 hover:bg-blue-700 text-white",
    bgHover: "hover:bg-blue-50",
    canTrack: true,
  },
  {
    name: "Twitter",
    icon: Twitter,
    color: "bg-black hover:bg-gray-800 text-white",
    bgHover: "hover:bg-gray-50",
    canTrack: true,
  },
  {
    name: "Facebook",
    icon: Facebook,
    color: "bg-blue-500 hover:bg-blue-600 text-white",
    bgHover: "hover:bg-blue-50",
    canTrack: true,
  },
  {
    name: "Email",
    icon: Mail,
    color: "bg-gray-500 hover:bg-gray-600 text-white",
    bgHover: "hover:bg-gray-50",
    canTrack: true,
  },
];

export const ViralShareModal = ({
  isOpen,
  onClose,
  project,
  canonicalUrl,
  lang = "ar",
  referralCode,
  onShare,
}: ViralShareModalProps) => {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState("share");
  const [shareStats, setShareStats] = useState({
    shares: 0,
    views: 0,
    referrals: 0,
    points: 0,
  });
  const [shareUrl, setShareUrl] = useState(canonicalUrl);
  const [shareMessage, setShareMessage] = useState(
    lang === "ar"
      ? `🚀 اكتشف هذا المشروع الابتكاري: ${project.title}`
      : lang === "fr"
      ? `🚀 Découvrez ce projet innovant: ${project.title}`
      : `🚀 Check out this innovative project: ${project.title}`
  );

  const t = translations[lang];

  useEffect(() => {
    if (referralCode) {
      const urlWithRef = appendReferralParam(canonicalUrl, referralCode, {
        source: "viral_share_modal",
        medium: "share",
        campaign: `project_${project.id}`,
      });
      setShareUrl(urlWithRef);
    }
  }, [referralCode, canonicalUrl, project.id]);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast({ title: t.copied });
      onShare?.("copy");
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  }, [shareUrl, toast, t.copied, onShare]);

  const handleSocialShare = (platform: string) => {
    const encodedUrl = encodeURIComponent(shareUrl);
    const encodedTitle = encodeURIComponent(project.title);
    const encodedMessage = encodeURIComponent(shareMessage);

    const shareLinks: Record<string, string> = {
      WhatsApp: `https://wa.me/?text=${encodedMessage}%20${encodedUrl}`,
      LinkedIn: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      Twitter: `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`,
      Facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      Email: `mailto:?subject=${encodedTitle}&body=${encodedMessage}%0A%0A${encodedUrl}`,
    };

    const href = shareLinks[platform];
    if (href) {
      window.open(href, "_blank", "width=600,height=400,noopener,noreferrer");
      setShareStats(prev => ({ ...prev, shares: prev.shares + 1 }));
      onShare?.(platform.toLowerCase());
    }
  };

  const handleDownloadCard = () => {
    onShare?.("download_card");
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="space-y-3 pb-4 border-b">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="w-6 h-6 text-primary" />
              <DialogTitle className="text-xl font-bold">{t.title}</DialogTitle>
            </div>
            <Badge variant="secondary" className="bg-primary/10 text-primary">
              {t.viralMode}
            </Badge>
          </div>
          <DialogDescription>{t.description}</DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="share" className="gap-2">
              <Share2 className="w-4 h-4" />
              {t.shareNow}
            </TabsTrigger>
            <TabsTrigger value="stats" className="gap-2">
              <TrendingUp className="w-4 h-4" />
              {t.stats}
            </TabsTrigger>
            <TabsTrigger value="rewards" className="gap-2">
              <Gift className="w-4 h-4" />
              {t.rewards}
            </TabsTrigger>
          </TabsList>

          {/* Share Tab */}
          <TabsContent value="share" className="space-y-4 mt-4">
            {/* How it works */}
            <Card className="bg-gradient-to-r from-primary/5 to-transparent border-primary/20">
              <CardContent className="p-4">
                <h4 className="font-semibold mb-3 flex items-center gap-2">
                  <Star className="w-4 h-4 text-primary" />
                  {t.howItWorks}
                </h4>
                <div className="grid grid-cols-3 gap-3">
                  <div className="text-center">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                      <span className="font-bold text-primary">1</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{t.step1}</p>
                  </div>
                  <div className="text-center">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                      <span className="font-bold text-primary">2</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{t.step2}</p>
                  </div>
                  <div className="text-center">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                      <span className="font-bold text-primary">3</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{t.step3}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Share Message */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">{t.shareMessage}</label>
              <textarea
                value={shareMessage}
                onChange={(e) => setShareMessage(e.target.value)}
                className="w-full min-h-[80px] rounded-lg border border-input bg-background px-3 py-2 text-sm"
                placeholder={t.shareMessage}
              />
            </div>

            {/* Social Platforms */}
            <div className="space-y-3">
              <label className="text-sm font-medium text-foreground">{t.shareTo}</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {socialPlatforms.map((platform) => (
                  <Button
                    key={platform.name}
                    onClick={() => handleSocialShare(platform.name)}
                    className={cn("gap-2 justify-start", platform.color)}
                  >
                    <platform.icon className="w-5 h-5" />
                    {platform.name}
                  </Button>
                ))}
              </div>
            </div>

            {/* Copy Link */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">{t.yourReferralLink}</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={shareUrl}
                    readOnly
                    className="w-full h-10 pl-10 pr-4 rounded-lg border border-input bg-muted text-sm font-mono truncate"
                  />
                </div>
                <Button onClick={handleCopy} variant="outline" className="gap-2 shrink-0">
                  {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                  {copied ? t.copied : t.copyLink}
                </Button>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-2 gap-3">
              <Button onClick={handleDownloadCard} variant="outline" className="gap-2">
                <Download className="w-4 h-4" />
                {t.download}
              </Button>
              <Button variant="outline" className="gap-2" onClick={() => onShare?.("qr_scan")}>
                <QrCode className="w-4 h-4" />
                {t.scanQR}
              </Button>
            </div>
          </TabsContent>

          {/* Stats Tab */}
          <TabsContent value="stats" className="space-y-4 mt-4">
            {/* Overall Stats */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-primary" />
                  {t.track}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <StatCard
                    icon={<Share2 className="w-4 h-4" />}
                    label={t.shares}
                    value={shareStats.shares}
                    color="text-blue-500"
                    bgColor="bg-blue-500/10"
                  />
                  <StatCard
                    icon={<Eye className="w-4 h-4" />}
                    label={t.views}
                    value={shareStats.views}
                    color="text-green-500"
                    bgColor="bg-green-500/10"
                  />
                  <StatCard
                    icon={<Users className="w-4 h-4" />}
                    label={t.referrals}
                    value={shareStats.referrals}
                    color="text-purple-500"
                    bgColor="bg-purple-500/10"
                  />
                  <StatCard
                    icon={<Award className="w-4 h-4" />}
                    label={t.points}
                    value={shareStats.points}
                    color="text-amber-500"
                    bgColor="bg-amber-500/10"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Conversion Rate */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">{t.conversionRate}</span>
                  <span className="text-2xl font-bold text-primary">
                    {shareStats.shares > 0 ? Math.round((shareStats.referrals / shareStats.shares) * 100) : 0}%
                  </span>
                </div>
                <Progress
                  value={shareStats.shares > 0 ? (shareStats.referrals / shareStats.shares) * 100 : 0}
                  className="h-2"
                />
              </CardContent>
            </Card>
          </TabsContent>

          {/* Rewards Tab */}
          <TabsContent value="rewards" className="space-y-4 mt-4">
            {/* Rewards Info */}
            <Card className="bg-gradient-to-r from-amber-500/10 to-orange-500/10 border-amber-500/20">
              <CardContent className="p-4">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-full bg-amber-500/20 flex items-center justify-center">
                    <Gift className="w-6 h-6 text-amber-500" />
                  </div>
                  <div>
                    <h4 className="font-semibold">{t.earnPoints}</h4>
                    <p className="text-sm text-muted-foreground">{t.nextReward}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <RewardItem
                    icon={<Share2 className="w-4 h-4" />}
                    text={`${t.pointsPerShare}`}
                    points={1}
                    lang={lang}
                  />
                  <RewardItem
                    icon={<Users className="w-4 h-4" />}
                    text={`${t.pointsPerSignup}`}
                    points={10}
                    lang={lang}
                  />
                  <RewardItem
                    icon={<Star className="w-4 h-4" />}
                    text={`${t.pointsPerProject}`}
                    points={25}
                    lang={lang}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Level Progress */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">{t.levelUp}</span>
                  <Badge variant="outline">{t.active}</Badge>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                    <Award className="w-6 h-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium">Level 3</span>
                      <span className="text-xs text-muted-foreground">750 / 1500</span>
                    </div>
                    <Progress value={50} className="h-2" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};

// Helper Components
const StatCard = ({ icon, label, value, color, bgColor }: {
  icon: React.ReactNode;
  label: string;
  value: number;
  color: string;
  bgColor: string;
}) => (
  <div className={cn("rounded-lg p-3 text-center", bgColor)}>
    <div className={cn("flex justify-center mb-1", color)}>{icon}</div>
    <div className="text-2xl font-bold">{value}</div>
    <div className="text-xs text-muted-foreground">{label}</div>
  </div>
);

const RewardItem = ({ icon, text, points, lang }: {
  icon: React.ReactNode;
  text: string;
  points: number;
  lang: ViralShareLang;
}) => (
  <div className="flex items-center justify-between py-2 border-b border-border last:border-0">
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground">{icon}</span>
      <span className="text-sm">{text}</span>
    </div>
    <Badge variant="secondary" className="bg-primary/10 text-primary">
      +{points} {lang === "ar" ? "نقطة" : lang === "fr" ? "pts" : "pts"}
    </Badge>
  </div>
);

// Import icons needed
const Eye = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
  </svg>
);

const Link2 = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
  </svg>
);

export default ViralShareModal;