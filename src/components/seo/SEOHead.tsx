/**
 * SEO Head Component
 * Comprehensive SEO meta tags and structured data for all pages
 */

import { Helmet } from "react-helmet-async";
import { SupportedLang, defaultSEOConfig, type SEOConfig } from "./types";
import { SchemaMarkup, createOrganizationSchema, createWebSiteSchema, createBreadcrumbSchema } from "./SchemaMarkup";

interface SEOHeadProps {
  title?: string;
  description?: string;
  keywords?: string[];
  author?: string;
  robots?: string;
  canonical?: string;
  image?: string;
  type?: "website" | "article" | "video" | "product" | "profile";
  locale?: SupportedLang;
  alternateLangs?: { [key in SupportedLang]?: string };
  publishedTime?: string;
  modifiedTime?: string;
  section?: string;
  tags?: string[];
  config?: Partial<SEOConfig>;
  breadcrumbs?: Array<{ name: string; url: string }>;
  jsonLd?: Record<string, unknown>;
  noIndex?: boolean;
}

const localeMap: Record<SupportedLang, string> = {
  ar: "ar",
  en: "en",
  fr: "fr",
  hi: "hi",
  zh: "zh",
};

const fullLocaleMap: Record<SupportedLang, string> = {
  ar: "ar_AR",
  en: "en_US",
  fr: "fr_FR",
  hi: "hi_IN",
  zh: "zh_CN",
};

const SEOHead = ({
  title,
  description,
  keywords,
  author,
  robots = "index, follow",
  canonical,
  image,
  type = "website",
  locale = "ar",
  alternateLangs = {},
  publishedTime,
  modifiedTime,
  section,
  tags,
  config,
  breadcrumbs,
  jsonLd,
  noIndex = false,
}: SEOHeadProps) => {
  const seoConfig = { ...defaultSEOConfig, ...config };

  const pageTitle = title
    ? `${title} | ${seoConfig.siteName}`
    : seoConfig.defaultTitle;

  const pageDescription = description || seoConfig.defaultDescription;
  const pageImage = image || seoConfig.ogImage || "";
  const pageUrl = canonical || seoConfig.baseUrl;
  const pageLocale = fullLocaleMap[locale];

  const robotsContent = noIndex ? "noindex, nofollow" : robots;

  // Generate alternate hreflang links
  const alternateLinks = Object.entries(alternateLangs).map(([lang, url]) => ({
    lang: localeMap[lang as SupportedLang],
    url: url as string,
  }));

  // Organization Schema
  const organizationSchema = createOrganizationSchema({
    name: seoConfig.companyName || seoConfig.siteName,
    description: seoConfig.companyDescription || seoConfig.defaultDescription,
    url: seoConfig.companyUrl || seoConfig.baseUrl,
    logo: seoConfig.companyLogo || `${seoConfig.baseUrl}/logo.png`,
    sameAs: seoConfig.sameAs,
    contactPoint: {
      email: seoConfig.contactEmail,
      telephone: seoConfig.contactPhone,
      contactType: "customer service",
      availableLanguage: ["Arabic", "English", "French"],
    },
    address: seoConfig.address,
    foundingDate: seoConfig.foundingDate,
    foundingLocation: seoConfig.foundingLocation,
    areaServed: seoConfig.areaServed,
    knowsAbout: seoConfig.knowsAbout,
  });

  // WebSite Schema
  const websiteSchema = createWebSiteSchema({
    name: seoConfig.siteName,
    url: seoConfig.baseUrl,
    description: seoConfig.defaultDescription,
    inLanguage: [seoConfig.locale, ...seoConfig.alternateLangs],
    publisher: seoConfig.companyName,
    potentialAction: {
      searchAction: {
        queryInput: "search_term_string",
        target: `${seoConfig.baseUrl}/search?q={search_term_string}`,
      },
    },
  });

  // Breadcrumb Schema
  const breadcrumbSchema = breadcrumbs
    ? createBreadcrumbSchema(breadcrumbs, seoConfig.baseUrl)
    : null;

  // Combine all schemas
  const allSchemas = [
    organizationSchema,
    websiteSchema,
    ...(breadcrumbSchema ? [breadcrumbSchema] : []),
    ...(jsonLd ? [jsonLd] : []),
  ];

  return (
    <Helmet>
      {/* Basic Meta Tags */}
      <title>{pageTitle}</title>
      <meta name="description" content={pageDescription} />
      {keywords && keywords.length > 0 && (
        <meta name="keywords" content={keywords.join(", ")} />
      )}
      {author && <meta name="author" content={author} />}
      <meta name="robots" content={robotsContent} />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <meta name="theme-color" content={seoConfig.themeColor || "#ffffff"} />

      {/* Canonical URL */}
      <link rel="canonical" href={pageUrl} />

      {/* Alternate Language Links */}
      {alternateLinks.map(({ lang, url }) => (
        <link key={lang} rel="alternate" hreflang={lang} href={url} />
      ))}
      <link rel="alternate" hreflang="x-default" href={seoConfig.baseUrl} />

      {/* Open Graph Tags */}
      <meta property="og:title" content={pageTitle} />
      <meta property="og:description" content={pageDescription} />
      <meta property="og:url" content={pageUrl} />
      <meta property="og:type" content={type} />
      <meta property="og:locale" content={pageLocale} />
      <meta property="og:site_name" content={seoConfig.siteName} />

      {/* Alternate og:locale */}
      {seoConfig.alternateLangs.map((altLang) => (
        <meta key={`og:locale:alternate-${altLang}`} property="og:locale:alternate" content={fullLocaleMap[altLang]} />
      ))}

      {/* Open Graph Image */}
      {pageImage && (
        <>
          <meta property="og:image" content={pageImage} />
          <meta property="og:image:width" content={String(seoConfig.ogImageWidth || 1200)} />
          <meta property="og:image:height" content={String(seoConfig.ogImageHeight || 630)} />
          <meta property="og:image:alt" content={pageTitle} />
          <meta property="og:image:type" content="image/jpeg" />
        </>
      )}

      {/* Article specific Open Graph */}
      {type === "article" && publishedTime && (
        <meta property="article:published_time" content={publishedTime} />
      )}
      {type === "article" && modifiedTime && (
        <meta property="article:modified_time" content={modifiedTime} />
      )}
      {type === "article" && section && (
        <meta property="article:section" content={section} />
      )}
      {type === "article" && tags && tags.map((tag, index) => (
        <meta key={`article:tag-${index}`} property="article:tag" content={tag} />
      ))}

      {/* Twitter Card */}
      <meta name="twitter:card" content={pageImage ? "summary_large_image" : "summary"} />
      <meta name="twitter:title" content={pageTitle} />
      <meta name="twitter:description" content={pageDescription} />
      {pageImage && <meta name="twitter:image" content={pageImage} />}
      <meta name="twitter:image:alt" content={pageTitle} />
      {seoConfig.twitterHandle && (
        <meta name="twitter:site" content={seoConfig.twitterHandle} />
      )}

      {/* Facebook */}
      {seoConfig.facebookAppId && (
        <meta property="fb:app_id" content={seoConfig.facebookAppId} />
      )}

      {/* Pinterest */}
      <meta name="pinterest-rich-pin" content="true" />

      {/* Geo Tags */}
      {seoConfig.geo && (
        <>
          <meta name="geo.region" content={seoConfig.address?.addressCountry || "SA"} />
          <meta name="geo.placename" content={seoConfig.address?.addressLocality || "Riyadh"} />
          <meta name="geo.position" content={`${seoConfig.geo.latitude};${seoConfig.geo.longitude}`} />
          <meta name="ICBM" content={`${seoConfig.geo.latitude}, ${seoConfig.geo.longitude}`} />
        </>
      )}

      {/* DNS Prefetch for performance */}
      <link rel="dns-prefetch" href="//fonts.googleapis.com" />
      <link rel="dns-prefetch" href="//fonts.gstatic.com" />
      <link rel="dns-prefetch" href="//www.google-analytics.com" />

      {/* Preconnect to external resources */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />

      {/* Schema.org Structured Data */}
      <SchemaMarkup>{allSchemas.length > 1 ? { "@context": "https://schema.org", "@graph": allSchemas } : allSchemas[0]}</SchemaMarkup>
    </Helmet>
  );
};

export default SEOHead;