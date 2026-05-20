/**
 * SEO Types and Interfaces
 * Type definitions for SEO components
 */

export type SupportedLang = "ar" | "en" | "fr" | "hi" | "zh";

export type SupportedLocale = "ar" | "en" | "fr";

export interface MetaTagsConfig {
  title: string;
  description: string;
  keywords?: string[];
  author?: string;
  robots?: string;
  viewport?: string;
  themeColor?: string;
  canonical?: string;
  alternateLangs?: {
    [key in SupportedLang]?: string;
  };
}

export interface SEOConfig {
  defaultTitle: string;
  defaultDescription: string;
  baseUrl: string;
  siteName: string;
  locale: SupportedLang;
  alternateLangs: SupportedLang[];
  twitterHandle?: string;
  facebookAppId?: string;
  ogImage?: string;
  ogImageWidth?: number;
  ogImageHeight?: number;
  companyName?: string;
  companyLogo?: string;
  companyDescription?: string;
  companyUrl?: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: {
    streetAddress?: string;
    addressLocality?: string;
    addressRegion?: string;
    postalCode?: string;
    addressCountry?: string;
  };
  geo?: {
    latitude: number;
    longitude: number;
  };
  openingHours?: string[];
  priceRange?: string;
  sameAs?: string[];
  foundingDate?: string;
  foundingLocation?: string;
  areaServed?: string[];
  knowsAbout?: string[];
}

export interface ArticleSEOConfig {
  title: string;
  description: string;
  url: string;
  image?: string;
  author?: {
    name: string;
    url?: string;
  };
  publisher?: {
    name: string;
    logo?: string;
  };
  publishedTime?: string;
  modifiedTime?: string;
  section?: string;
  tags?: string[];
  readingTime?: string;
  difficultyLevel?: string;
}

export interface ProductSEOConfig {
  name: string;
  description: string;
  image?: string;
  price?: string;
  priceCurrency?: string;
  availability?: "InStock" | "OutOfStock" | "PreOrder" | "LimitedAvailability";
  brand?: string;
  category?: string;
  sku?: string;
  mpn?: string;
  gtin?: string;
  reviews?: {
    ratingValue: number;
    reviewCount: number;
    bestRating?: number;
    worstRating?: number;
  };
  offers?: Array<{
    name: string;
    price: string;
    priceCurrency: string;
    availability?: string;
    url?: string;
  }>;
}

export interface VideoSEOConfig {
  name: string;
  description: string;
  thumbnailUrl: string;
  uploadDate: string;
  duration?: string;
  contentUrl?: string;
  embedUrl?: string;
  width?: number;
  height?: number;
  authorName?: string;
  publisherName?: string;
}

export interface FAQItem {
  question: string;
  answer: string;
}

export interface LocalBusinessConfig {
  name: string;
  description: string;
  url: string;
  image?: string;
  telephone?: string;
  email?: string;
  address: {
    streetAddress: string;
    addressLocality: string;
    addressRegion?: string;
    postalCode?: string;
    addressCountry: string;
  };
  geo?: {
    latitude: number;
    longitude: number;
  };
  openingHours?: string[];
  priceRange?: string;
  servesCuisine?: string[];
}

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export interface SocialLinks {
  facebook?: string;
  twitter?: string;
  linkedin?: string;
  instagram?: string;
  youtube?: string;
  tiktok?: string;
  snapchat?: string;
  discord?: string;
}

export interface StructuredDataConfig {
  type: "Organization" | "WebSite" | "LocalBusiness" | "FAQPage" | "Article" | "Video" | "Product" | "Service" | "Event" | "Course";
  data: Record<string, unknown>;
}

export interface SEOReportConfig {
  includeOrganization: boolean;
  includeWebSite: boolean;
  includeWebPage: boolean;
  includeBreadcrumb: boolean;
  includeFAQ: boolean;
  includeArticle: boolean;
  includeVideo: boolean;
  includeLocalBusiness: boolean;
  includeProduct: boolean;
  includeService: boolean;
  includeEvent: boolean;
  includeCourse: boolean;
}

export const defaultSEOConfig: SEOConfig = {
  defaultTitle: "منصة الابتكار - منصة ريادة الأعمال والابتكار",
  defaultDescription: "منصة الابتكار هي منصة عربية متكاملة لرواد الأعمال والمبتكرين. شارك مشروعك، تواصل مع مستثمرين و mentors، واحصل على الدعم اللازم لنجاح مشروعك.",
  baseUrl: "https://ibtekar.com",
  siteName: "منصة الابتكار",
  locale: "ar",
  alternateLangs: ["en", "fr", "hi", "zh"],
  twitterHandle: "@ibtekarplatform",
  ogImage: "/og-image.jpg",
  ogImageWidth: 1200,
  ogImageHeight: 630,
  companyName: "منصة الابتكار",
  companyLogo: "/logo.png",
  companyDescription: "منصة عربية متكاملة لرواد الأعمال والمبتكرين",
  companyUrl: "https://ibtekar.com",
  contactEmail: "contact@ibtekar.com",
  contactPhone: "+966XXXXXXXXX",
  address: {
    streetAddress: "",
    addressLocality: "",
    addressRegion: "",
    postalCode: "",
    addressCountry: "SA",
  },
  geo: {
    latitude: 24.7136,
    longitude: 46.6753,
  },
  openingHours: ["Monday-Friday 09:00-18:00"],
  priceRange: "$$",
  sameAs: [],
  foundingDate: "2024",
  areaServed: ["Saudi Arabia", "Arab World", "Global"],
  knowsAbout: [
    "Entrepreneurship",
    "Startup Development",
    "Innovation",
    "Investment",
    "Mentorship",
    "Business Planning",
    "Venture Capital",
    "Angel Investors",
  ],
};

export const socialPlatforms = {
  facebook: {
    name: "Facebook",
    icon: "facebook",
    baseUrl: "https://facebook.com/",
    shareUrl: (url: string) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
  },
  twitter: {
    name: "Twitter",
    icon: "twitter",
    baseUrl: "https://twitter.com/",
    shareUrl: (url: string, text?: string) => `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text || "")}`,
  },
  linkedin: {
    name: "LinkedIn",
    icon: "linkedin",
    baseUrl: "https://linkedin.com/",
    shareUrl: (url: string) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
  },
  whatsapp: {
    name: "WhatsApp",
    icon: "whatsapp",
    baseUrl: "https://wa.me/",
    shareUrl: (url: string, text?: string) => `https://api.whatsapp.com/send?text=${encodeURIComponent((text || "") + " " + url)}`,
  },
  telegram: {
    name: "Telegram",
    icon: "telegram",
    baseUrl: "https://t.me/",
    shareUrl: (url: string, text?: string) => `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text || "")}`,
  },
  reddit: {
    name: "Reddit",
    icon: "reddit",
    baseUrl: "https://reddit.com/",
    shareUrl: (url: string, title?: string) => `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title || "")}`,
  },
  pinterest: {
    name: "Pinterest",
    icon: "pinterest",
    baseUrl: "https://pinterest.com/",
    shareUrl: (url: string, description?: string, image?: string) => {
      let shareUrl = `https://pinterest.com/pin/create/button/?url=${encodeURIComponent(url)}`;
      if (description) shareUrl += `&description=${encodeURIComponent(description)}`;
      if (image) shareUrl += `&media=${encodeURIComponent(image)}`;
      return shareUrl;
    },
  },
};