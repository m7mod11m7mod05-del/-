import { useState, useCallback, useEffect } from "react";
import {
  Share2, Copy, Check, Twitter, Linkedin, Facebook,
  MessageCircle, Mail, Download, QrCode, Gift,
  TrendingUp, Users, Zap, Award, ChevronDown, ChevronUp,
  ExternalLink, Star, Eye, Heart, Bookmark
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

export type ViralShareLang = "ar" | "en" | "fr";

export interface ViralShareCardProps {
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
  shareUrl: string;
  lang?: ViralShareLang;
  referralCode?: string;
  onShare?: (platform: string) => void;
  onCopy?: () => void;
  onDownload?: () => void;
  className?: string;
}

const translations = {
  ar: {
    share: "مشاركة",
    copyLink: "نسخ الرابط",
    copied: "تم النسخ!",
    shareProject: "شارك المشروع",
    downloadCard: "تحميل البطاقة",
    getQRCode: "احصل على QR",
    viralBadge: "🔥 انفجاري",
    new: "جديد",
    trending: "رائج",
    hot: "ساخن",
    invites: " invitation",
    points: "نقطة",
    referralTitle: "ادعو أصدقاءك واحصل على مكافآت",
    referralDescription: "شارك رابطك الخاص وكل شخص يسجل عبر رابطك يمنحك نقاط إضافية",
    copySuccess: "تم نسخ الرابط بنجاح!",
    shareSuccess: "تمت المشاركة!",
    shares: "مشاركات",
    views: "مشاهدات",
    referrals: "إحالات",
    rewards: "مكافآت",
    shareTo: "شارك على",
    moreOptions: "المزيد",
    trackPerformance: "تتبع الأداء",
    yourCode: "رمزك الخاص",
    active: "نشط",
    expired: "منتهي",
  },
  en: {
    share: "Share",
    copyLink: "Copy Link",
    copied: "Copied!",
    shareProject: "Share Project",
    downloadCard: "Download Card",
    getQRCode: "Get QR Code",
    viralBadge: "Viral",
    new: "New",
    trending: "Trending",
    hot: "Hot",
    invites: " invites",
    points: "pts",
    referralTitle: "Invite friends & earn rewards",
    referralDescription: "Share your unique link and earn bonus points for every signup through your referral",
    copySuccess: "Link copied successfully!",
    shareSuccess: "Shared successfully!",
    shares: "shares",
    views: "views",
    referrals: "referrals",
    rewards: "rewards",
    shareTo: "Share to",
    moreOptions: "More",
    trackPerformance: "Track Performance",
    yourCode: "Your code",
    active: "Active",
    expired: "Expired",
  },
  fr: {
    share: "Partager",
    copyLink: "Copier le lien",
    copied: "Copié!",
    shareProject: "Partager le projet",
    downloadCard: "Télécharger la carte",
    getQRCode: "Obtenir le QR",
    viralBadge: "Viral",
    new: "Nouveau",
    trending: "Tendance",
    hot: "Chaud",
    invites: " invitations",
    points: "pts",
    referralTitle: "Invitez des amis et gagnez des récompenses",
    referralDescription: "Partagez votre lien unique et gagnez des points bonus pour chaque inscription",
    copySuccess: "Lien copié avec succès!",
    shareSuccess: "Partagé avec succès!",
    shares: "partages",
    views: "vues",
    referrals: "parrainages",
    rewards: "récompenses",
    shareTo: "Partager sur",
    moreOptions: "Plus",
    trackPerformance: "Suivre la performance",
    yourCode: "Votre code",
    active: "Actif",
    expired: "Expiré",
  },
};

export const getViralShareLabel = (lang: ViralShareLang, key: keyof typeof translations.ar): string => {
  return translations[lang][key] || translations.en[key];
};

// Viral Share Card Component
export const ViralShareCard = ({
  project,
  shareUrl,
  lang = "ar",
  referralCode,
  onShare,
  onCopy,
  onDownload,
  className,
}: ViralShareCardProps) => {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [showRewards, setShowRewards] = useState(false);
  const [stats, setStats] = useState({ shares: 0, views: 0, referrals: 0 });

  const t = translations[lang];

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast({ title: t.copySuccess });
      onCopy?.();
      onShare?.("copy");
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  }, [shareUrl, toast, t.copySuccess, onCopy, onShare]);

  const socialPlatforms = [
    {
      name: "WhatsApp",
      icon: MessageCircle,
      color: "bg-green-500 hover:bg-green-600",
      href: `https://wa.me/?text=${encodeURIComponent(`${project.title}\n\n${shareUrl}`)}`,
    },
    {
      name: "LinkedIn",
      icon: Linkedin,
      color: "bg-blue-600 hover:bg-blue-700",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`,
    },
    {
      name: "Twitter",
      icon: Twitter,
      color: "bg-black hover:bg-gray-800",
      href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(project.title)}&url=${encodeURIComponent(shareUrl)}`,
    },
    {
      name: "Facebook",
      icon: Facebook,
      color: "bg-blue-500 hover:bg-blue-600",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
    },
    {
      name: "Email",
      icon: Mail,
      color: "bg-gray-500 hover:bg-gray-600",
      href: `mailto:?subject=${encodeURIComponent(project.title)}&body=${encodeURIComponent(`${project.description || ""}\n\n${shareUrl}`)}`,
    },
  ];

  const handleSocialShare = (platform: string, href: string) => {
    window.open(href, "_blank", "width=600,height=400,noopener,noreferrer");
    onShare?.(platform);
  };

  return (
    <Card className={cn("overflow-hidden bg-gradient-to-br from-primary/5 via-background to-primary/10", className)}>
      {/* Header with gradient */}
      <div className="bg-gradient-to-r from-primary via-primary/80 to-primary/60 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="bg-white/20 text-white backdrop-blur-sm">
              <Zap className="w-3 h-3 mr-1" />
              {t.viralBadge}
            </Badge>
            {project.sector && (
              <Badge variant="outline" className="border-white/30 text-white">
                {project.sector}
              </Badge>
            )}
          </div>
          {referralCode && (
            <div className="text-xs text-white/80">
              <span className="opacity-60">{t.yourCode}:</span>
              <span className="mr-1 font-mono font-bold">{referralCode}</span>
            </div>
          )}
        </div>
      </div>

      <CardContent className="p-4">
        {/* Project Preview */}
        <div className="mb-4 flex items-start gap-3">
          {project.imageUrl && (
            <img
              src={project.imageUrl}
              alt={project.title}
              className="h-16 w-16 rounded-xl object-cover ring-2 ring-primary/10"
            />
          )}
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-foreground line-clamp-2">{project.title}</h3>
            {project.description && (
              <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{project.description}</p>
            )}
          </div>
        </div>

        {/* Quick Stats */}
        <div className="mb-4 grid grid-cols-3 gap-2">
          <div className="rounded-lg bg-muted/50 p-2 text-center">
            <div className="text-lg font-bold text-primary">{stats.shares}</div>
            <div className="text-xs text-muted-foreground">{t.shares}</div>
          </div>
          <div className="rounded-lg bg-muted/50 p-2 text-center">
            <div className="text-lg font-bold text-primary">{stats.views}</div>
            <div className="text-xs text-muted-foreground">{t.views}</div>
          </div>
          <div className="rounded-lg bg-muted/50 p-2 text-center">
            <div className="text-lg font-bold text-primary">{stats.referrals}</div>
            <div className="text-xs text-muted-foreground">{t.referrals}</div>
          </div>
        </div>

        {/* Primary Actions */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <Button onClick={handleCopy} variant="outline" className="gap-2">
            {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
            {copied ? t.copied : t.copyLink}
          </Button>
          <Button onClick={() => onDownload?.()} variant="outline" className="gap-2">
            <Download className="w-4 h-4" />
            {t.downloadCard}
          </Button>
        </div>

        {/* Social Share Buttons */}
        <div className="flex flex-wrap gap-2 mb-4">
          {socialPlatforms.map((platform) => (
            <Button
              key={platform.name}
              size="sm"
              onClick={() => handleSocialShare(platform.name.toLowerCase(), platform.href)}
              className={cn("text-white gap-1", platform.color)}
            >
              <platform.icon className="w-4 h-4" />
              <span className="hidden sm:inline">{platform.name}</span>
            </Button>
          ))}
        </div>

        {/* Rewards Section */}
        <div
          className="cursor-pointer rounded-xl border border-primary/20 bg-primary/5 p-3"
          onClick={() => setShowRewards(!showRewards)}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Gift className="w-5 h-5 text-primary" />
              <span className="font-medium text-foreground">{t.referralTitle}</span>
            </div>
            {showRewards ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>

          {showRewards && (
            <div className="mt-3 space-y-2">
              <p className="text-xs text-muted-foreground">{t.referralDescription}</p>
              {referralCode && (
                <div className="flex items-center gap-2 rounded-lg bg-muted p-2">
                  <span className="text-xs text-muted-foreground">{t.yourCode}:</span>
                  <code className="flex-1 font-mono text-sm font-bold text-primary">{referralCode}</code>
                  <Button size="sm" variant="ghost" onClick={handleCopy}>
                    <Copy className="w-3 h-3" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Track Performance Link */}
        <Button variant="ghost" className="mt-3 w-full gap-2 text-muted-foreground">
          <TrendingUp className="w-4 h-4" />
          {t.trackPerformance}
          <ExternalLink className="w-3 h-3 mr-auto" />
        </Button>
      </CardContent>
    </Card>
  );
};

export default ViralShareCard;