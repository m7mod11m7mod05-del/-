/**
 * Comprehensive Schema.org Markup for SEO
 * Provides Organization, WebSite, LocalBusiness, FAQ, Article, and more
 */

type SupportedLang = "ar" | "en" | "fr" | "hi" | "zh";

interface OrganizationSchemaConfig {
  name: string;
  alternateName?: string;
  description: string;
  url: string;
  logo: string;
  favicon?: string;
  sameAs?: string[];
  contactPoint?: {
    telephone?: string;
    email?: string;
    contactType?: string;
    availableLanguage?: string[];
    hoursAvailable?: string;
  };
  address?: {
    streetAddress?: string;
    addressLocality?: string;
    addressRegion?: string;
    postalCode?: string;
    addressCountry?: string;
  };
  foundingDate?: string;
  foundingLocation?: string;
  areaServed?: string | string[];
  knowsAbout?: string[];
  hasOfferCatalog?: string[];
  aggregateRating?: {
    ratingValue: number;
    reviewCount: number;
    bestRating?: number;
    worstRating?: number;
  };
}

interface WebSiteSchemaConfig {
  name: string;
  url: string;
  description: string;
  inLanguage: SupportedLang[];
  potentialAction?: {
    searchAction: {
      queryInput: string;
      target: string;
    };
  };
  publisher?: string;
  alternateName?: string;
  datatype?: string;
}

interface LocalBusinessSchemaConfig {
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
  aggregateRating?: {
    ratingValue: number;
    reviewCount: number;
  };
}

interface FAQSchemaConfig {
  name: string;
  description?: string;
  about?: {
    name: string;
    description: string;
  };
}

interface ArticleSchemaConfig {
  headline: string;
  description: string;
  url: string;
  image?: string;
  author?: {
    name: string;
    type?: string;
  };
  publisher?: {
    name: string;
    logo?: string;
  };
  datePublished?: string;
  dateModified?: string;
  inLanguage?: SupportedLang;
  articleSection?: string;
  articleBody?: string;
  keywords?: string[];
  wordCount?: number;
  timeRequired?: string;
  difficultyLevel?: string;
  mainEntityOfPage?: string;
}

interface VideoSchemaConfig {
  name: string;
  description: string;
  thumbnailUrl: string;
  uploadDate: string;
  duration?: string;
  contentUrl: string;
  embedUrl?: string;
  width?: number;
  height?: number;
  authorName?: string;
  publisherName?: string;
}

interface ServiceSchemaConfig {
  name: string;
  description: string;
  url: string;
  image?: string;
  provider?: {
    name: string;
    logo?: string;
  };
  areaServed?: string;
  hasOfferCatalog?: {
    name: string;
    itemListElement: Array<{
      name: string;
      description?: string;
      price?: string;
      priceCurrency?: string;
    }>;
  };
  serviceType?: string;
  audience?: string;
}

interface EventSchemaConfig {
  name: string;
  description: string;
  startDate: string;
  endDate: string;
  location?: {
    name: string;
    address: string;
  };
  organizer?: {
    name: string;
    url?: string;
  };
  offers?: {
    price: string;
    priceCurrency: string;
    availability: string;
    url: string;
  };
  image?: string;
  eventAttendanceMode?: string;
  eventStatus?: string;
}

// Organization Schema
export const createOrganizationSchema = (config: OrganizationSchemaConfig) => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${config.url}/#organization`,
  name: config.name,
  alternateName: config.alternateName,
  description: config.description,
  url: config.url,
  logo: {
    "@type": "ImageObject",
    url: config.logo,
    width: 200,
    height: 60,
  },
  ...(config.favicon && {
    image: {
      "@type": "ImageObject",
      url: config.favicon,
    },
  }),
  ...(config.sameAs?.length && { sameAs: config.sameAs }),
  ...(config.contactPoint && {
    contactPoint: {
      "@type": "ContactPoint",
      ...config.contactPoint,
    },
  }),
  ...(config.address && {
    address: {
      "@type": "PostalAddress",
      ...config.address,
    },
  }),
  ...(config.foundingDate && { foundingDate: config.foundingDate }),
  ...(config.foundingLocation && {
    foundingLocation: {
      "@type": "City",
      name: config.foundingLocation,
    },
  }),
  ...(config.areaServed && {
    areaServed: Array.isArray(config.areaServed)
      ? config.areaServed.map((area) => ({
          "@type": "Country",
          name: area,
        }))
      : config.areaServed,
  }),
  ...(config.knowsAbout?.length && { knowsAbout: config.knowsAbout }),
  ...(config.hasOfferCatalog?.length && { hasOfferCatalog: config.hasOfferCatalog }),
  ...(config.aggregateRating && {
    aggregateRating: {
      "@type": "AggregateRating",
      ...config.aggregateRating,
    },
  }),
});

// WebSite Schema
export const createWebSiteSchema = (config: WebSiteSchemaConfig) => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${config.url}/#website`,
  name: config.name,
  alternateName: config.alternateName,
  description: config.description,
  url: config.url,
  inLanguage: config.inLanguage.map((lang) => {
    const langMap: Record<SupportedLang, string> = {
      ar: "ar",
      en: "en",
      fr: "fr",
      hi: "hi",
      zh: "zh",
    };
    return langMap[lang];
  }),
  ...(config.potentialAction && {
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: config.potentialAction.searchAction.target,
        actionPlatform: [
          "http://schema.org/DesktopWebPlatform",
          "http://schema.org/MobileWebPlatform",
        ],
      },
      query-input: config.potentialAction.searchAction.queryInput,
    },
  }),
  ...(config.publisher && {
    publisher: {
      "@id": `${config.url}/#organization`,
    },
  }),
});

// WebPage Schema
export const createWebPageSchema = (
  title: string,
  description: string,
  url: string,
  lang: SupportedLang = "ar"
) => ({
  "@context": "https://schema.org",
  "@type": "WebPage",
  "@id": `${url}#webpage`,
  name: title,
  description: description,
  url: url,
  inLanguage: lang,
  isPartOf: {
    "@id": `${url}/#website`,
  },
  about: {
    "@type": "Thing",
    name: title,
    description: description,
  },
});

// LocalBusiness Schema
export const createLocalBusinessSchema = (config: LocalBusinessSchemaConfig) => ({
  "@context": "https://schema.org",
  "@type": ["LocalBusiness", "Organization"],
  "@id": `${config.url}/#localbusiness`,
  name: config.name,
  description: config.description,
  url: config.url,
  ...(config.image && { image: config.image }),
  telephone: config.telephone,
  email: config.email,
  address: {
    "@type": "PostalAddress",
    streetAddress: config.address.streetAddress,
    addressLocality: config.address.addressLocality,
    addressRegion: config.address.addressRegion,
    postalCode: config.address.postalCode,
    addressCountry: config.address.addressCountry,
  },
  ...(config.geo && {
    geo: {
      "@type": "GeoCoordinates",
      latitude: config.geo.latitude,
      longitude: config.geo.longitude,
    },
  }),
  openingHoursSpecification: config.openingHours?.map((hour) => ({
    "@type": "OpeningHoursSpecification",
    dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    opens: "09:00",
    closes: "18:00",
    description: hour,
  })),
  priceRange: config.priceRange,
  servesCuisine: config.servesCuisine,
  ...(config.aggregateRating && {
    aggregateRating: {
      "@type": "AggregateRating",
      ...config.aggregateRating,
    },
  }),
});

// FAQ Schema
export const createFAQSchema = (questions: Array<{ question: string; answer: string }>[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: questions.flat().map((qa, index) => ({
    "@type": "Question",
    name: qa.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: qa.answer,
    },
    about: {
      "@type": "Thing",
      name: `Q${index + 1}`,
    },
  })),
});

// Article Schema
export const createArticleSchema = (config: ArticleSchemaConfig) => ({
  "@context": "https://schema.org",
  "@type": ["Article", "TechArticle"],
  "@id": `${config.url}#article`,
  headline: config.headline,
  description: config.description,
  url: config.url,
  ...(config.image && { image: config.image }),
  author: {
    "@type": config.author?.type || "Organization",
    name: config.author?.name || "Ibtekar Platform",
  },
  publisher: {
    "@id": `${config.url}/#organization`,
  },
  datePublished: config.datePublished,
  dateModified: config.dateModified,
  inLanguage: config.inLanguage || "ar",
  articleSection: config.articleSection,
  articleBody: config.articleBody,
  keywords: config.keywords?.join(", "),
  wordCount: config.wordCount,
  timeRequired: config.timeRequired,
  difficultyLevel: config.difficultyLevel,
  mainEntityOfPage: {
    "@id": config.mainEntityOfPage || `${config.url}#webpage`,
  },
});

// Video Schema
export const createVideoSchema = (config: VideoSchemaConfig) => ({
  "@context": "https://schema.org",
  "@type": "Video",
  "@id": `${config.authorName || config.name}-video`,
  name: config.name,
  description: config.description,
  thumbnailUrl: config.thumbnailUrl,
  uploadDate: config.uploadDate,
  duration: config.duration,
  contentUrl: config.contentUrl,
  ...(config.embedUrl && {
    embedUrl: config.embedUrl,
    playerType: "HTML5",
  }),
  width: config.width,
  height: config.height,
  author: {
    "@type": "Organization",
    name: config.authorName || "Ibtekar Platform",
  },
  publisher: {
    "@id": `${config.url}/#organization`,
  },
});

// Service Schema
export const createServiceSchema = (config: ServiceSchemaConfig) => ({
  "@context": "https://schema.org",
  "@type": "Service",
  "@id": `${config.url}#service`,
  name: config.name,
  description: config.description,
  url: config.url,
  ...(config.image && { image: config.image }),
  provider: {
    "@id": `${config.url}/#organization`,
  },
  areaServed: config.areaServed,
  ...(config.hasOfferCatalog && {
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: config.hasOfferCatalog.name,
      itemListElement: config.hasOfferCatalog.itemListElement.map((item) => ({
        "@type": "Offer",
        name: item.name,
        description: item.description,
        price: item.price,
        priceCurrency: item.priceCurrency,
      })),
    },
  }),
  serviceType: config.serviceType,
  audience: config.audience
    ? {
        "@type": "Audience",
        audienceType: config.audience,
      }
    : undefined,
});

// Event Schema
export const createEventSchema = (config: EventSchemaConfig) => ({
  "@context": "https://schema.org",
  "@type": "Event",
  "@id": `${config.url}#event`,
  name: config.name,
  description: config.description,
  startDate: config.startDate,
  endDate: config.endDate,
  ...(config.location && {
    location: {
      "@type": "Place",
      name: config.location.name,
      address: {
        "@type": "PostalAddress",
        streetAddress: config.location.address,
      },
    },
  }),
  ...(config.organizer && {
    organizer: {
      "@type": "Organization",
      name: config.organizer.name,
      url: config.organizer.url,
    },
  }),
  ...(config.offers && {
    offers: {
      "@type": "Offer",
      price: config.offers.price,
      priceCurrency: config.offers.priceCurrency,
      availability: config.offers.availability,
      url: config.offers.url,
    },
  }),
  ...(config.image && { image: config.image }),
  eventAttendanceMode: config.eventAttendanceMode || "https://schema.org/OfflineEventAttendanceMode",
  eventStatus: config.eventStatus || "https://schema.org/EventScheduled",
});

// Course Schema
export const createCourseSchema = (course: {
  name: string;
  description: string;
  provider: string;
  url: string;
  image?: string;
  coursePrerequisites?: string;
  educationalLevel?: string;
  inLanguage?: string;
  numberOfCredits?: number;
  hasCourseInstance?: {
    courseMode: string;
    courseWorkload: string;
    startDate: string;
    endDate: string;
    location: string;
  };
}) => ({
  "@context": "https://schema.org",
  "@type": "Course",
  name: course.name,
  description: course.description,
  provider: {
    "@type": "Organization",
    name: course.provider,
  },
  url: course.url,
  ...(course.image && { image: course.image }),
  ...(course.coursePrerequisites && { coursePrerequisites: course.coursePrerequisites }),
  ...(course.educationalLevel && { educationalLevel: course.educationalLevel }),
  ...(course.inLanguage && { inLanguage: course.inLanguage }),
  ...(course.numberOfCredits && { numberOfCredits: course.numberOfCredits }),
  ...(course.hasCourseInstance && {
    hasCourseInstance: {
      "@type": "CourseInstance",
      courseMode: course.hasCourseInstance.courseMode,
      courseWorkload: course.hasCourseInstance.courseWorkload,
      startDate: course.hasCourseInstance.startDate,
      endDate: course.hasCourseInstance.endDate,
      location: {
        "@type": "Place",
        name: course.hasCourseInstance.location,
      },
    },
  }),
});

// HowTo Schema
export const createHowToSchema = (howTo: {
  name: string;
  description: string;
  image?: string;
  totalTime?: string;
  estimatedCost?: {
    currency: string;
    value: string;
  };
  supplies?: string[];
  tools?: string[];
  steps: Array<{
    name: string;
    text: string;
    image?: string;
    url?: string;
  }>;
}) => ({
  "@context": "https://schema.org",
  "@type": "HowTo",
  name: howTo.name,
  description: howTo.description,
  ...(howTo.image && { image: howTo.image }),
  ...(howTo.totalTime && { totalTime: howTo.totalTime }),
  ...(howTo.estimatedCost && {
    estimatedCost: {
      "@type": "MonetaryAmount",
      currency: howTo.estimatedCost.currency,
      value: howTo.estimatedCost.value,
    },
  }),
  ...(howTo.supplies?.length && {
    supply: howTo.supplies.map((item) => ({
      "@type": "HowToSupply",
      name: item,
    })),
  }),
  ...(howTo.tools?.length && {
    tool: howTo.tools.map((item) => ({
      "@type": "HowToTool",
      name: item,
    })),
  }),
  step: howTo.steps.map((step, index) => ({
    "@type": "HowToStep",
    name: step.name,
    text: step.text,
    ...(step.image && { image: step.image }),
    ...(step.url && {
      url: step.url,
      mainEntityOfPage: `${step.url}#step-${index + 1}`,
    }),
  })),
});

// CollectionPage Schema
export const createCollectionPageSchema = (
  name: string,
  description: string,
  url: string,
  items: Array<{ name: string; url: string; description?: string; image?: string }>
) => ({
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: name,
  description: description,
  url: url,
  hasPart: {
    "@type": "ItemList",
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: item.url,
      name: item.name,
      ...(item.description && { description: item.description }),
      ...(item.image && { image: item.image }),
    })),
  },
});

// BreadcrumbList Schema
export const createBreadcrumbSchema = (
  items: Array<{ name: string; url: string }>,
  baseUrl: string
) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item.name,
    item: item.url.startsWith("http") ? item.url : `${baseUrl}${item.url}`,
  })),
});

// Complete Graph Schema Generator
export const createCompleteSchemaGraph = (config: {
  organization: OrganizationSchemaConfig;
  website: WebSiteSchemaConfig;
  localBusiness?: LocalBusinessSchemaConfig;
}) => ({
  "@context": "https://schema.org",
  "@graph": [
    createOrganizationSchema(config.organization),
    createWebSiteSchema(config.website),
    ...(config.localBusiness ? [createLocalBusinessSchema(config.localBusiness)] : []),
  ],
});

// Export all schemas as React component
import { ReactNode } from "react";

interface SchemaMarkupProps {
  children: ReactNode;
  type?: "application/ld+json";
}

export const SchemaMarkup = ({
  children,
  type = "application/ld+json",
}: SchemaMarkupProps) => (
  <script type={type} dangerouslySetInnerHTML={{ __html: JSON.stringify(children) }} />
);

// Pre-built FAQ Questions for Ibtekar Platform
export const platformFAQSchema = createFAQSchema([
  [
    {
      question: "ما هي منصة الابتكار؟",
      answer: "منصة الابتكار هي منصة عربية متكاملة لرواد الأعمال والمبتكرين تتيح لهم عرض مشاريعهم والبحث عن شركاء ومستثمرين.",
    },
    {
      question: "كيف يمكنني التسجيل في المنصة؟",
      answer: "يمكنك التسجيل من خلال الضغط على زر التسجيل في الصفحة الرئيسية وإدخال بياناتك الأساسية.",
    },
    {
      question: "هل المنصة مجانية؟",
      answer: "نعم، التسجيل والاستخدام الأساسي مجاني. نقدم أيضاً باقات مدفوعة لميزات إضافية.",
    },
    {
      question: "كيف يمكنني عرض مشروعي؟",
      answer: "بعد التسجيل، يمكنك إنشاء صفحة مشروع جديدة وإضافة جميع التفاصيل والصور والفيديوهات.",
    },
    {
      question: "هل يمكنني البحث عن مستثمرين؟",
      answer: "نعم، المنصة تتيح لك البحث عن مستثمرين ومètres ومؤسسات دعم.",
    },
    {
      question: "كيف يعمل نظام الإحالات؟",
      answer: "يمكنك دعوة أصدقائك للانضمام للمنصة عبر رابط الإحالة الخاص بك، وكلما سجل مستخدم جديد تحصل على مكافآت.",
    },
    {
      question: "هل المنصة تدعم لغات متعددة؟",
      answer: "نعم، المنصة تدعم العربية والإنجليزية والفرنسية والهندية والصينية.",
    },
    {
      question: "كيف أتواصل مع أصحاب المشاريع؟",
      answer: "يمكنك استخدام نظام الرسائل الخاص بالمنصة أو التواصل عبر معلومات الاتصال المتاحة.",
    },
  ],
]);

// Export default schemas
export default {
  createOrganizationSchema,
  createWebSiteSchema,
  createWebPageSchema,
  createLocalBusinessSchema,
  createFAQSchema,
  createArticleSchema,
  createVideoSchema,
  createServiceSchema,
  createEventSchema,
  createCourseSchema,
  createHowToSchema,
  createCollectionPageSchema,
  createBreadcrumbSchema,
  createCompleteSchemaGraph,
  SchemaMarkup,
  platformFAQSchema,
};