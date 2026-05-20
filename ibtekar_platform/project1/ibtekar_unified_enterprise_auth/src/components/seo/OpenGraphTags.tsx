/**
 * Open Graph and Social Media Meta Tags Component
 * Handles all social media meta tags for better sharing
 */

import { SupportedLang } from "./types";

interface OpenGraphTagsProps {
  title: string;
  description: string;
  url: string;
  image?: string;
  type?: "website" | "article" | "video" | "product" | "profile";
  locale?: SupportedLang;
  alternateLocales?: SupportedLang[];
  siteName?: string;
  articlePublishedTime?: string;
  articleModifiedTime?: string;
  articleAuthor?: string;
  articleSection?: string;
  articleTags?: string[];
  videoDuration?: string;
  videoWidth?: number;
  videoHeight?: number;
  twitterCard?: "summary" | "summary_large_image" | "player" | "app";
  twitterSite?: string;
  twitterCreator?: string;
}

const localeMap: Record<SupportedLang, string> = {
  ar: "ar_AR",
  en: "en_US",
  fr: "fr_FR",
  hi: "hi_IN",
  zh: "zh_CN",
};

const OpenGraphTags = ({
  title,
  description,
  url,
  image,
  type = "website",
  locale = "ar",
  alternateLocales = [],
  siteName = "منصة الابتكار",
  articlePublishedTime,
  articleModifiedTime,
  articleAuthor,
  articleSection,
  articleTags,
  videoDuration,
  videoWidth,
  videoHeight,
  twitterCard = "summary_large_image",
  twitterSite,
  twitterCreator,
}: OpenGraphTagsProps) => {
  const currentLocale = localeMap[locale];
  const ogType = type;

  const alternateLocaleTags = alternateLocales.map((altLang) => (
    <meta key={`og:locale:alternate-${altLang}`} property="og:locale:alternate" content={localeMap[altLang]} />
  ));

  return (
    <>
      {/* Open Graph Tags */}
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta property="og:type" content={ogType} />
      <meta property="og:locale" content={currentLocale} />
      {alternateLocaleTags}
      <meta property="og:site_name" content={siteName} />

      {image && <meta property="og:image" content={image} />}
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={title} />
      <meta property="og:image:type" content="image/jpeg" />

      {/* Article specific Open Graph */}
      {type === "article" && articlePublishedTime && (
        <meta property="article:published_time" content={articlePublishedTime} />
      )}
      {type === "article" && articleModifiedTime && (
        <meta property="article:modified_time" content={articleModifiedTime} />
      )}
      {type === "article" && articleAuthor && (
        <meta property="article:author" content={articleAuthor} />
      )}
      {type === "article" && articleSection && (
        <meta property="article:section" content={articleSection} />
      )}
      {type === "article" && articleTags?.map((tag, index) => (
        <meta key={`article:tag-${index}`} property="article:tag" content={tag} />
      ))}

      {/* Video specific Open Graph */}
      {(type === "video" || ogType === "video.movie") && (
        <>
          {videoDuration && <meta property="video:duration" content={videoDuration} />}
          {videoWidth && <meta property="video:width" content={String(videoWidth)} />}
          {videoHeight && <meta property="video:height" content={String(videoHeight)} />}
          <meta property="video:tag" content={siteName} />
        </>
      )}

      {/* Twitter Card Tags */}
      <meta name="twitter:card" content={twitterCard} />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      {image && <meta name="twitter:image" content={image} />}
      <meta name="twitter:image:alt" content={title} />
      <meta name="twitter:url" content={url} />
      {twitterSite && <meta name="twitter:site" content={twitterSite} />}
      {twitterCreator && <meta name="twitter:creator" content={twitterCreator} />}

      {/* Video Twitter Player Card */}
      {twitterCard === "player" && videoWidth && videoHeight && (
        <>
          <meta name="twitter:player" content={url} />
          <meta name="twitter:player:width" content={String(videoWidth)} />
          <meta name="twitter:player:height" content={String(videoHeight)} />
        </>
      )}

      {/* LinkedIn */}
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={image || ""} />
      <meta property="og:url" content={url} />
      <meta property="og:type" content={ogType} />

      {/* Facebook */}
      <meta property="fb:app_id" content="YOUR_FACEBOOK_APP_ID" />
      <meta property="og:type" content={ogType} />

      {/* Pinterest */}
      <meta name="pinterest-rich-pin" content="true" />
    </>
  );
};

export default OpenGraphTags;