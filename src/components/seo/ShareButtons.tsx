/**
 * Share Buttons Component
 * Social media sharing with tracking
 */

import { useState } from "react";
import {
  Twitter,
  Facebook,
  Linkedin,
  WhatsApp,
  Telegram,
  Reddit,
  Pinterest,
  LinkIcon,
  Share2,
  Copy
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ShareButtonsProps {
  url: string;
  title: string;
  description?: string;
  image?: string;
  showLabel?: boolean;
  variant?: "default" | "compact" | "icon-only" | "expanded";
  className?: string;
  onShare?: (platform: string) => void;
}

interface SharePlatform {
  name: string;
  icon: React.ReactNode;
  shareUrl: (url: string, title?: string, description?: string, image?: string) => string;
  color: string;
}

const platforms: SharePlatform[] = [
  {
    name: "Twitter",
    icon: <Twitter className="w-4 h-4" />,
    shareUrl: (url, title) => `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title || "")}`,
    color: "hover:bg-[#1DA1F2]/10 text-[#1DA1F2]",
  },
  {
    name: "Facebook",
    icon: <Facebook className="w-4 h-4" />,
    shareUrl: (url) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    color: "hover:bg-[#4267B2]/10 text-[#4267B2]",
  },
  {
    name: "LinkedIn",
    icon: <Linkedin className="w-4 h-4" />,
    shareUrl: (url) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
    color: "hover:bg-[#0077B5]/10 text-[#0077B5]",
  },
  {
    name: "WhatsApp",
    icon: <WhatsApp className="w-4 h-4" />,
    shareUrl: (url, title) => `https://api.whatsapp.com/send?text=${encodeURIComponent((title || "") + " " + url)}`,
    color: "hover:bg-[#25D366]/10 text-[#25D366]",
  },
  {
    name: "Telegram",
    icon: <Telegram className="w-4 h-4" />,
    shareUrl: (url, title) => `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title || "")}`,
    color: "hover:bg-[#0088cc]/10 text-[#0088cc]",
  },
  {
    name: "Reddit",
    icon: <Reddit className="w-4 h-4" />,
    shareUrl: (url, title) => `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title || "")}`,
    color: "hover:bg-[#FF4500]/10 text-[#FF4500]",
  },
  {
    name: "Pinterest",
    icon: <Pinterest className="w-4 h-4" />,
    shareUrl: (url, title, description, image) => {
      let shareUrl = `https://pinterest.com/pin/create/button/?url=${encodeURIComponent(url)}`;
      if (description) shareUrl += `&description=${encodeURIComponent(description)}`;
      if (image) shareUrl += `&media=${encodeURIComponent(image)}`;
      return shareUrl;
    },
    color: "hover:bg-[#E60023]/10 text-[#E60023]",
  },
];

const ShareButtons = ({
  url,
  title,
  description,
  image,
  showLabel = true,
  variant = "default",
  className,
  onShare,
}: ShareButtonsProps) => {
  const [copied, setCopied] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const handleShare = (platform: SharePlatform) => {
    const shareUrl = platform.shareUrl(url, title, description, image);
    window.open(shareUrl, "_blank", "width=600,height=400");

    // Track share event
    if (onShare) {
      onShare(platform.name.toLowerCase());
    }

    // Analytics tracking (example)
    if (typeof window !== "undefined" && (window as any).gtag) {
      (window as any).gtag("event", "share", {
        event_category: "engagement",
        event_label: platform.name,
        content_type: "blog_post",
        item_id: url,
      });
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy link");
    }
  };

  const visiblePlatforms = showAll ? platforms : platforms.slice(0, 4);
  const hiddenPlatforms = platforms.slice(4);

  if (variant === "icon-only") {
    return (
      <div className={cn("flex items-center gap-1", className)}>
        {visiblePlatforms.map((platform) => (
          <button
            key={platform.name}
            onClick={() => handleShare(platform)}
            className={cn(
              "p-2 rounded-full transition-colors",
              platform.color
            )}
            title={`مشاركة على ${platform.name}`}
          >
            {platform.icon}
          </button>
        ))}

        {hiddenPlatforms.length > 0 && !showAll && (
          <button
            onClick={() => setShowAll(true)}
            className="p-2 rounded-full hover:bg-muted"
            title="المزيد"
          >
            <Share2 className="w-4 h-4" />
          </button>
        )}

        <button
          onClick={handleCopyLink}
          className={cn(
            "p-2 rounded-full transition-colors",
            copied ? "text-green-600" : "hover:bg-muted"
          )}
          title={copied ? "تم النسخ!" : "نسخ الرابط"}
        >
          {copied ? <Copy className="w-4 h-4" /> : <LinkIcon className="w-4 h-4" />}
        </button>
      </div>
    );
  }

  if (variant === "expanded") {
    return (
      <div className={cn("flex flex-wrap gap-2", className)}>
        {platforms.map((platform) => (
          <button
            key={platform.name}
            onClick={() => handleShare(platform)}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-full border transition-colors",
              platform.color
            )}
          >
            {platform.icon}
            <span>{showLabel && platform.name}</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      {visiblePlatforms.map((platform) => (
        <button
          key={platform.name}
          onClick={() => handleShare(platform)}
          className={cn(
            "flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors",
            platform.color
          )}
        >
          {platform.icon}
          {showLabel && <span className="text-sm">{platform.name}</span>}
        </button>
      ))}

      {hiddenPlatforms.length > 0 && !showAll && (
        <button
          onClick={() => setShowAll(true)}
          className="flex items-center gap-2 px-3 py-2 rounded-lg border hover:bg-muted"
        >
          <Share2 className="w-4 h-4" />
          {showLabel && <span className="text-sm">المزيد</span>}
        </button>
      )}

      {showAll && hiddenPlatforms.map((platform) => (
        <button
          key={platform.name}
          onClick={() => handleShare(platform)}
          className={cn(
            "flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors",
            platform.color
          )}
        >
          {platform.icon}
          {showLabel && <span className="text-sm">{platform.name}</span>}
        </button>
      ))}

      <button
        onClick={handleCopyLink}
        className={cn(
          "flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors",
          copied ? "text-green-600 border-green-200 bg-green-50" : "hover:bg-muted"
        )}
      >
        {copied ? <Copy className="w-4 h-4" /> : <LinkIcon className="w-4 h-4" />}
        {showLabel && <span className="text-sm">{copied ? "تم النسخ!" : "نسخ"}</span>}
      </button>
    </div>
  );
};

export default ShareButtons;